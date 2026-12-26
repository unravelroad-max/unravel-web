<?php
/* Everything api/lead.php does between reading a request and answering it: the rate limit, the
   CSV fallback, the choice between database and CSV, the reference, the WhatsApp message.

   A name or a phone number is written to three places only: the database, the CSV file in
   private_leads/ (ur_lead_csv_file()) and the notification email. Log lines here carry a place and an error class, never a message,
   because an error message can quote the value that caused it. */
declare(strict_types=1);

require_once __DIR__ . '/formtoken.php';
require_once __DIR__ . '/validate.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/mail.php';
try {
    if (is_file(__DIR__ . '/site.php')) {
        require_once __DIR__ . '/site.php'; // for UR_WA_NUMBER; the endpoint must survive without it
    }
} catch (Throwable $e) {
}

const UR_RATE_MAX    = 5;    // sends per IP address ...
const UR_RATE_WINDOW = 600;  // ... in 10 minutes
const UR_RATE_FLOOD  = 10;   // seconds in which the same form from the same address is a double tap, not a new lead

const UR_CSV_COLUMNS = [
    'lead_ref', 'event', 'saved_at', 'created_at', 'type', 'source', 'package_slug', 'name', 'whatsapp',
    'travel_month', 'date_from', 'date_to', 'pax', 'hub', 'budget_band', 'stay_category', 'traveller_type',
    'destination_idea', 'note', 'consent_at', 'consent_version', 'utm_source', 'utm_medium', 'utm_campaign',
    'referrer', 'landing_path', 'ip_hash',
];

function ur_lead_log(string $where, Throwable $e): void
{
    error_log(sprintf('ur-lead: %s failed: %s code=%s at %s:%d', $where, get_class($e), (string) $e->getCode(), basename($e->getFile()), $e->getLine()));
}

function ur_lead_dir(): string
{
    $dir = ur_root() . '/private_leads';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    return $dir;
}

/** slug => title from private_data/packages.json (or its last good copy), or null when neither reads. */
function ur_lead_catalog(): ?array
{
    foreach (['packages.json', 'packages.cache.json'] as $name) {
        $list = json_decode((string) @file_get_contents(ur_root() . '/private_data/' . $name), true);
        $out  = [];
        foreach (is_array($list) ? ($list['packages'] ?? $list) : [] as $p) {
            if (is_array($p) && is_string($p['slug'] ?? null) && $p['slug'] !== '') {
                $out[$p['slug']] = (string) ($p['title'] ?? $p['slug']);
            }
        }
        if ($out) {
            return $out;
        }
    }
    return null;
}

/** sha256(ip + secret): the raw address is never stored. */
function ur_lead_ip_hash(array $cfg, array $server): string
{
    $header = (string) $cfg['client_ip_header'];
    $ip = $header !== '' && !empty($server[$header]) ? trim(explode(',', (string) $server[$header])[0]) : (string) ($server['REMOTE_ADDR'] ?? '');
    return hash('sha256', $ip . ur_secret());
}

/** A wa.me link to the business with a prefilled message. */
function ur_lead_wa_url(string $text): string
{
    return 'https://wa.me/' . (defined('UR_WA_NUMBER') ? UR_WA_NUMBER : '919509155179') . '?text=' . rawurlencode($text);
}

/**
 * The message of PRD 6.1:
 * "Hi Unraveled Road, I'm {name}. Quote request {lead_ref}: {package} · {month} · {pax} pax · from {hub} · {budget_band}."
 * A part with no answer is left out. $ref may be '' when nothing could be saved.
 */
function ur_lead_wa_text(array $lead, array $extra, string $ref, string $trip): string
{
    $when = $lead['date_from']
        ? date('j M Y', strtotime($lead['date_from'])) . ($lead['date_to'] ? ' to ' . date('j M Y', strtotime($lead['date_to'])) : '')
        : ($lead['travel_month'] ? date('M Y', strtotime($lead['travel_month'] . '-01')) : '');
    if ($lead['type'] === 'waitlist') {
        $what  = 'Waitlist';
        $parts = [$trip, $extra['preferred_month'] ?? '', $extra['party'] ?? ''];
    } else {
        $what  = $lead['type'] === 'custom' ? 'Custom trip request' : 'Quote request';
        $parts = [
            $lead['type'] === 'custom' ? ($lead['destination_idea'] ?: ($trip ?: 'a custom trip')) : $trip,
            $when,
            $lead['pax'] ? $lead['pax'] . ' pax' : '',
            ['jaipur' => 'from Jaipur', 'delhi' => 'from Delhi', 'self' => 'reaching on my own'][$lead['hub'] ?? ''] ?? '',
            $lead['budget_band'] ? UR_LEAD_BUDGETS[$lead['budget_band']] : '',
        ];
    }
    return "Hi Unraveled Road, I'm " . $lead['name'] . '. ' . $what . ($ref !== '' ? ' ' . $ref : '') . ': '
        . implode(' · ', array_filter($parts, fn($p) => (string) $p !== '')) . '.';
}

/**
 * Count this send and say what to do with it.
 *
 * @param string $key a fingerprint of the form's answers
 * @return array ['limited' => true] | ['replay' => ref] | []
 *   replay: this exact form was saved from this address under 10 seconds ago (a double tap):
 *   answer with the same reference and save nothing. A different form in that time is let
 *   through (two people on one connection): the 5-in-10-minutes rule is what stops a flood.
 */
function ur_lead_rate(string $ipHash, string $key, int $now): array
{
    return ur_lead_rate_file(function (array &$all) use ($ipHash, $key, $now): array {
        $mine = $all[$ipHash] ?? ['hits' => []];
        if (count($mine['hits']) >= UR_RATE_MAX) {
            return ['limited' => true];
        }
        $mine['hits'][] = $now;
        $all[$ipHash] = $mine;
        if ($now - ($mine['ok_at'] ?? 0) < UR_RATE_FLOOD && hash_equals((string) ($mine['ok_key'] ?? ''), $key)) {
            return ['replay' => (string) $mine['ok_ref']];
        }
        return [];
    }, $now);
}

/** Remember that this address just had a lead saved, for the flood guard. */
function ur_lead_rate_saved(string $ipHash, string $key, string $ref, int $now): void
{
    ur_lead_rate_file(function (array &$all) use ($ipHash, $key, $ref, $now): array {
        $all[$ipHash] = ['ok_at' => $now, 'ok_key' => $key, 'ok_ref' => $ref] + ($all[$ipHash] ?? []) + ['hits' => []];
        return [];
    }, $now);
}

/**
 * Run $fn on private_leads/ratelimit.json under a lock. The file holds IP hashes and times only.
 * If the file cannot be used, or holds something else, nobody is limited: a broken limiter must not cost a lead.
 */
function ur_lead_rate_file(callable $fn, int $now): array
{
    $fh = @fopen(ur_lead_dir() . '/ratelimit.json', 'c+');
    if (!$fh || !flock($fh, LOCK_EX)) {
        return [];
    }
    $all = json_decode((string) stream_get_contents($fh), true);
    $all = is_array($all) ? $all : [];
    try {
        foreach ($all as $ip => $row) { // forget what is older than the window
            $row['hits'] = array_values(array_filter($row['hits'] ?? [], fn($t) => $t > $now - UR_RATE_WINDOW));
            if (!$row['hits'] && $now - ($row['ok_at'] ?? 0) >= UR_RATE_FLOOD) {
                unset($all[$ip]);
            } else {
                $all[$ip] = $row;
            }
        }
        $out = $fn($all);
    } catch (Throwable $e) { // valid JSON, but not what we wrote (hand-edited, half-written): start again
        $all = [];
        $out = $fn($all);
    }
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($all));
    flock($fh, LOCK_UN);
    fclose($fh);
    return $out;
}

/** Spreadsheets run a cell that starts with = + - @ as a formula: put an apostrophe in front (TRD section 6). */
function ur_lead_csv_cell(mixed $value): string
{
    $value = (string) $value;
    return $value !== '' && strpbrk($value[0], "=+-@\t\r") !== false ? "'" . $value : $value;
}

/**
 * The CSV file in use: private_leads/leads.csv, or leads-v2.csv when a leads.csv with other
 * columns is already there (the Coming Soon page's). That older file is never written to.
 */
function ur_lead_csv_file(): string
{
    $file = ur_lead_dir() . '/leads.csv';
    $fh   = @fopen($file, 'r');
    $head = $fh ? fgetcsv($fh, null, ',', '"', '') : false;
    if ($fh) {
        fclose($fh);
    }
    return is_array($head) && $head !== [null] && $head !== UR_CSV_COLUMNS ? ur_lead_dir() . '/leads-v2.csv' : $file;
}

/**
 * Append one lead to the CSV file. The file is only ever added to: when the same WhatsApp number
 * and trip come again within 24 hours, a second row is written with the first row's reference and
 * event "updated". The latest row for a reference is the current one. As in the database, a
 * request with no trip is always a new lead, and a honeypot hit ($spam) is a row of its own with
 * event "spam" that no later lead is merged into.
 *
 * @return array{ref: string, updated: bool}
 * @throws RuntimeException when the file cannot be written
 */
function ur_lead_save_csv(array $lead, string $at, bool $spam = false): array
{
    $file = ur_lead_csv_file();
    $new  = !is_file($file);
    $fh   = @fopen($file, 'c+');
    if (!$fh || !flock($fh, LOCK_EX)) {
        throw new RuntimeException('csv open');
    }
    if ($new) {
        @chmod($file, 0600);
    }
    $col    = array_flip(UR_CSV_COLUMNS);
    $phone  = ur_lead_csv_cell($lead['whatsapp']);
    $slug   = ur_lead_csv_cell($lead['package_slug']);
    $cutoff = date('Y-m-d H:i:s', strtotime($at) - 86400);
    $refs   = [];
    $old    = null;
    while (($row = fgetcsv($fh, null, ',', '"', '')) !== false) {
        if (count($row) < count($col) || !str_starts_with((string) $row[0], 'UR-')) {
            continue; // the header, or a row from an older file with other columns
        }
        $refs[$row[0]] = true;
        if (!$spam && $slug !== '' && $row[$col['event']] !== 'spam'
            && $row[$col['whatsapp']] === $phone && $row[$col['package_slug']] === $slug && $row[$col['created_at']] >= $cutoff) {
            $old = $row;
        }
    }
    if ($old) {
        $ref = $old[0];
    } else {
        do {
            $ref = ur_lead_file_ref($at);
        } while (isset($refs[$ref]));
    }
    $record = ['lead_ref' => $ref, 'event' => $spam ? 'spam' : ($old ? 'updated' : 'created'), 'saved_at' => $at,
               'created_at' => $old ? $old[$col['created_at']] : $at] + $lead;
    $line = [];
    foreach (UR_CSV_COLUMNS as $name) {
        $line[] = ur_lead_csv_cell($record[$name] ?? '');
    }
    fseek($fh, 0, SEEK_END);
    $ok = (ftell($fh) > 0 || fputcsv($fh, UR_CSV_COLUMNS, ',', '"', '') !== false)
        && fputcsv($fh, $line, ',', '"', '') !== false
        && fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    if (!$ok) {
        throw new RuntimeException('csv write');
    }
    return ['ref' => $ref, 'updated' => (bool) $old];
}

/**
 * A reference for a lead with no database id: UR-{YYMM}-C{4 random characters}, for example
 * UR-2701-CK7Q2. The C marks it as a CSV lead, and it can never equal a database reference,
 * whose last part is digits only.
 */
function ur_lead_file_ref(string $at): string
{
    $abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0, O, 1 or I: it may be read out over the phone
    $ref = 'UR-' . date('ym', strtotime($at)) . '-C';
    for ($i = 0; $i < 4; $i++) {
        $ref .= $abc[random_int(0, 31)];
    }
    return $ref;
}

/**
 * Save the lead: the database first, the CSV file if that fails or is not set up.
 *
 * @param bool $spam a honeypot hit: saved with status 'spam' (database) or event "spam" (CSV)
 * @return array{ref: string, updated: bool, store: ?string} store is 'db', 'csv' or null (nothing worked)
 */
function ur_lead_store(array $cfg, array $lead, string $at, bool $spam = false): array
{
    try {
        $pdo = ur_db($cfg);
        if ($pdo) {
            return ur_db_save_lead($pdo, $lead, $at, $spam) + ['store' => 'db'];
        }
    } catch (Throwable $e) {
        ur_lead_log('database', $e);
    }
    try {
        return ur_lead_save_csv($lead, $at, $spam) + ['store' => 'csv'];
    } catch (Throwable $e) {
        ur_lead_log('csv', $e);
    }
    return ['ref' => ur_lead_file_ref($at), 'updated' => false, 'store' => null];
}

/**
 * Keep a form whose hidden field was filled. A script did that, or a browser's autofill did it
 * for a real person, so nothing is thrown away: a form that passes every check is saved where
 * any lead is, marked spam. One that does not is written to the CSV as it came, cleaned and cut
 * (the database's columns would refuse it). No email is sent for either.
 */
function ur_lead_store_spam(array $cfg, array $in, string $ipHash, int $now): void
{
    $at      = date('Y-m-d H:i:s', $now);
    $checked = ur_lead_validate($in, ur_lead_catalog(), $now);
    $lead    = $checked['lead'] + [
        'consent_at' => isset($checked['errors']['consent']) ? '' : $at, 'consent_version' => (string) $cfg['consent_version'], 'ip_hash' => $ipHash,
    ];
    if (!$checked['errors']) {
        ur_lead_store($cfg, $lead, $at, true);
        return;
    }
    $lead['whatsapp'] ??= ur_lead_text($in, 'whatsapp');
    ur_lead_save_csv(array_map(fn($v) => is_string($v) ? mb_substr($v, 0, 500) : $v, $lead), $at, true);
}

/** Is $url on this site? Its host must be the Host this request came to, or one of 'allowed_hosts'. */
function ur_lead_own_url(array $cfg, array $server, string $url): bool
{
    $p = parse_url($url);
    if (!is_array($p) || empty($p['host'])) {
        return false;
    }
    $own  = strtolower((string) ($server['HTTP_HOST'] ?? ''));
    $host = strtolower($p['host']);
    return $own !== '' && ($host === $own || $host . ':' . ($p['port'] ?? '') === $own)
        || in_array($host, array_map('strtolower', (array) $cfg['allowed_hosts']), true);
}

/** TRD section 9: the form must have been sent from our own pages. Origin decides; Referer only when Origin is absent. */
function ur_lead_same_origin(array $cfg, array $server): bool
{
    $origin = (string) ($server['HTTP_ORIGIN'] ?? '');
    return $origin !== '' && $origin !== 'null'
        ? ur_lead_own_url($cfg, $server, $origin)
        : ur_lead_own_url($cfg, $server, (string) ($server['HTTP_REFERER'] ?? ''));
}

/**
 * Where a visitor with no JavaScript is sent after a failed send: the page they came from, as a
 * path on this site (never another host), with ?form=err added. Falls back to the home page.
 */
function ur_lead_back_path(array $cfg, array $server): string
{
    $referer = (string) ($server['HTTP_REFERER'] ?? '');
    $p       = parse_url($referer) ?: [];
    $path    = (string) ($p['path'] ?? '');
    $query   = [];
    if (ur_lead_own_url($cfg, $server, $referer) && preg_match('#^/(?!/)[A-Za-z0-9/_.~%-]*$#', $path)) {
        parse_str((string) ($p['query'] ?? ''), $query);
    } else {
        $path = '/';
    }
    unset($query['form'], $query['ref']);
    return $path . '?' . http_build_query($query + ['form' => 'err']);
}

/** What the visitor sent, for putting back into the form: known fields only, as plain strings. */
function ur_lead_old(array $in): array
{
    $out = [];
    foreach ([
        'type', 'package_slug', 'name', 'whatsapp', 'travel_month', 'date_from', 'date_to', 'pax', 'hub',
        'budget_band', 'stay_category', 'note', 'consent', 'preferred_month', 'party', 'destination_idea', 'vibe',
        'utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'landing_path',
    ] as $field) {
        $v = $in[$field] ?? '';
        if ($field === 'vibe' && is_array($v)) {
            $v = implode(',', array_filter(array_slice($v, 0, 8), 'is_scalar'));
        }
        if (is_scalar($v) && (string) $v !== '') {
            $out[$field] = mb_substr(mb_scrub((string) $v, 'UTF-8'), 0, 600);
        }
    }
    return $out;
}
