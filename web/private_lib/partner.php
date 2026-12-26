<?php
/* The owner (partner) side: sign-up checks, the dashboard shell, and the one ownership check.

   Rules every page under /partner/ keeps:
   - vendor_id comes from ur_auth_owner(), never from the request.
   - A room, a price or a sold-out row is loaded through ur_partner_own() and nothing else.
   - Owners write only: rooms while 'proposed', price proposals, sold-out dates, their WhatsApp
     number and their password. Never a status, a traveller's price or anything about a stay.
   - Nothing here reads vendors.notes, red_flags, pipeline, google_rating, audited_at or the table
     stay_private, and nothing logs a name, an email, a phone number or an address. */
declare(strict_types=1);

require_once __DIR__ . '/render.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/stays.php';
require_once __DIR__ . '/validate.php';

const UR_PARTNER_RESET_MINUTES = 30;
const UR_PARTNER_MONTHS_AHEAD  = 18;  // how far ahead a price or a sold-out date may start
const UR_PARTNER_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
    'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
    'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
    'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
    'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

/** True for a 15-character GST number whose shape and check character are both right. */
function ur_partner_gstin_ok(string $g): bool
{
    // state code, PAN (5 letters, 4 digits, 1 letter), entity number, "Z", check character
    if (!preg_match('/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/', $g)) {
        return false;
    }
    $chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    $sum   = 0;
    for ($i = 0; $i < 14; $i++) {
        $p    = strpos($chars, $g[$i]) * ($i % 2 ? 2 : 1);
        $sum += intdiv($p, 36) + $p % 36;
    }
    return $g[14] === $chars[(36 - $sum % 36) % 36];
}

/** A password an owner may set: 10 characters or more. bcrypt reads the first 72 bytes only, so that is the top. */
function ur_partner_password_ok(mixed $p): bool
{
    return is_string($p) && mb_strlen($p) >= 10 && strlen($p) <= 72;
}

/** 'Y-m-d' of the last day a price or a sold-out date may start, seen from $today. */
function ur_partner_last_day(string $today): string
{
    return date('Y-m-d', strtotime($today . ' +' . UR_PARTNER_MONTHS_AHEAD . ' months'));
}

/** A whole number typed in a form, or null: digits only, within $min..$max. */
function ur_partner_int(array $in, string $key, int $min, int $max): ?int
{
    $v = ur_lead_text($in, $key);
    return ctype_digit($v) && strlen($v) <= 9 && (int) $v >= $min && (int) $v <= $max ? (int) $v : null;
}

/**
 * The sign-up form, checked. Returns [errors (field => what to do), row].
 * row: the vendors columns that come from the form, plus 'email' (lower case) and 'password' (as typed).
 */
function ur_partner_signup_check(array $in): array
{
    $e = [];
    $t = fn(string $k): string => preg_replace('/\s+/u', ' ', ur_lead_text($in, $k));
    $between = fn(string $v, int $min, int $max): bool => mb_strlen($v) >= $min && mb_strlen($v) <= $max;

    $owner = str_replace('’', "'", $t('owner_name'));
    // The same rule as a traveller's name in validate.php, which has no function of its own for it.
    if (!$between($owner, 2, 60) || !preg_match('/^[\p{L}\p{M}][\p{L}\p{M}\p{Nd}\p{Cf} .,\'&()-]*$/u', $owner)) {
        $e['owner_name'] = "Enter your name in 2 to 60 characters: letters, numbers, spaces and . , ' - & ( )";
    }
    $property = $t('property_name');
    if (!$between($property, 2, 120)) {
        $e['property_name'] = 'Enter the name of your property, in 2 to 120 characters';
    }
    $kind = $t('kind');
    if (!isset(UR_STAY_KINDS[$kind])) {
        $e['kind'] = 'Choose what kind of stay it is';
    }
    $whatsapp = ur_lead_phone($t('whatsapp'));
    if ($whatsapp === null) {
        $e['whatsapp'] = 'Enter a 10-digit Indian mobile number';
    }
    $email = strtolower($t('email'));
    if (strlen($email) > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false
        || !preg_match('/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/', $email)) { // no quoted names: they can smuggle a second address
        $e['email'] = 'Enter an email address, like name@example.com';
    }
    if (!ur_partner_password_ok($in['password'] ?? null)) {
        $e['password'] = 'Use a password of 10 to 72 characters';
    }
    $address = $t('address_line');
    if (!$between($address, 5, 200)) {
        $e['address_line'] = 'Enter the address, in 5 to 200 characters';
    }
    $town = $t('town');
    if (!$between($town, 2, 60)) {
        $e['town'] = 'Enter the town or city';
    }
    $district = $t('district');
    if (!$between($district, 2, 60)) {
        $e['district'] = 'Enter the district';
    }
    $state = $t('state');
    if (!in_array($state, UR_PARTNER_STATES, true)) {
        $e['state'] = 'Choose a state or union territory';
    }
    $pin = $t('pincode');
    if (!preg_match('/^[1-9]\d{5}$/', $pin)) {
        $e['pincode'] = 'Enter the 6-digit PIN code';
    }
    $rooms = ur_partner_int($in, 'rooms_count', 1, 255); // the column holds up to 255
    if ($rooms === null) {
        $e['rooms_count'] = 'Enter how many rooms or beds you have, from 1 to 255';
    }
    $gstin = strtoupper(str_replace(' ', '', $t('gstin')));
    if ($gstin !== '' && !ur_partner_gstin_ok($gstin)) {
        $e['gstin'] = 'This GST number is not valid. Check all 15 characters, or leave it empty.';
    }
    $reg = $t('reg_number');
    if (mb_strlen($reg) > 40) {
        $e['reg_number'] = 'Keep the registration number to 40 characters or fewer';
    }
    if (!in_array($in['terms'] ?? null, ['1', 'on'], true)) {
        $e['terms'] = 'Tick the box to accept the partner terms and the privacy policy';
    }

    return [$e, [
        'name' => $property, 'kind' => $kind, 'region' => $state, 'town' => $town, 'contact_name' => $owner,
        'whatsapp' => $whatsapp, 'email' => $email, 'gstin' => $gstin === '' ? null : $gstin, 'rooms_count' => $rooms,
        'address_line' => $address, 'district' => $district, 'state' => $state, 'pincode' => $pin,
        'reg_number' => $reg === '' ? null : $reg, 'password' => $in['password'] ?? '',
    ]];
}

/**
 * Create the owner's account from a checked sign-up row. Returns the raw email-confirmation token,
 * or null when that email already has a login (nothing is written then).
 */
function ur_partner_signup_save(PDO $pdo, array $row, string $hash, string $now): ?string
{
    [$raw, $stored] = ur_auth_token();
    $pdo->beginTransaction();
    try {
        $q = $pdo->prepare('SELECT 1 FROM vendor_users WHERE email = ?');
        $q->execute([$row['email']]);
        if ($q->fetch()) {
            $pdo->rollBack();
            return null;
        }
        $pdo->prepare(
            "INSERT INTO vendors (name, kind, region, town, contact_name, whatsapp, email, gstin, rooms_count, pipeline,
                    address_line, district, state, pincode, reg_number, account_status, terms_version, terms_accepted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'found', ?, ?, ?, ?, ?, 'pending', ?, ?)"
        )->execute([
            $row['name'], $row['kind'], $row['region'], $row['town'], $row['contact_name'], $row['whatsapp'], $row['email'],
            $row['gstin'], $row['rooms_count'], $row['address_line'], $row['district'], $row['state'], $row['pincode'],
            $row['reg_number'], UR_STAY_TERMS_VERSION, $now,
        ]);
        $pdo->prepare('INSERT INTO vendor_users (vendor_id, email, password_hash, verify_token_hash, created_at) VALUES (?, ?, ?, ?, ?)')
            ->execute([(int) $pdo->lastInsertId(), $row['email'], $hash, $stored, $now]);
        $pdo->commit();
        return $raw;
    } catch (PDOException $e) {
        $pdo->rollBack();
        if ($e->getCode() === '23000') { // two sign-ups with one email at the same moment: the second already has an account
            return null;
        }
        throw $e;
    }
}

/**
 * The address of this site for links in emails. Always the real one: the Host header is whatever the
 * sender of a request says it is, and a reset link must never point where a stranger chose.
 * Only PHP's own local server (preview and tests) uses the address it was reached at.
 */
function ur_partner_origin(): string
{
    $host = (string) ($_SERVER['HTTP_HOST'] ?? '');
    return PHP_SAPI === 'cli-server' && preg_match('/^[A-Za-z0-9.-]+(:\d+)?$/', $host) ? 'http://' . $host : UR_ORIGIN;
}

/**
 * Send the visitor to $path now and let the request go on without them, where the server can do
 * that. Emails are sent after this, so how long the answer takes does not say whether an email
 * went out (and so whether an address is registered).
 */
function ur_partner_answer(string $path): void
{
    header('Location: ' . $path, true, 303);
    session_write_close();
    foreach (['fastcgi_finish_request', 'litespeed_finish_request'] as $fn) {
        if (function_exists($fn)) {
            $fn();
            return;
        }
    }
}

/** Log a failure with nothing personal in it: the class, the code and the place. */
function ur_partner_log(Throwable $e): void
{
    error_log(sprintf('ur-partner: %s code=%s at %s:%d', get_class($e), (string) $e->getCode(), basename($e->getFile()), $e->getLine()));
}

/* ------------------------------------------------------------------ what an owner may read */

/**
 * THE ownership check. A room, or the room that holds a price ('rate') or a sold-out row ('block'),
 * only when it belongs to this owner. Every page that takes an id from the request goes through here.
 * Returns the room (room_id, stay_id, code, name, unit, max_guests, units_total, bathroom, women_only,
 * room_status) and, for a rate, rate_status and auto_live_at; or null.
 */
function ur_partner_own(PDO $pdo, int $vendorId, string $what, int $id): ?array
{
    [$join, $extra, $key] = [
        'room'  => ['', '', 'r.id'],
        'rate'  => [' JOIN stay_rates x ON x.room_id = r.id', ', x.id AS rate_id, x.status AS rate_status, x.auto_live_at', 'x.id'],
        'block' => [' JOIN stay_blocks x ON x.room_id = r.id', ', x.id AS block_id', 'x.id'],
    ][$what];
    $q = $pdo->prepare(
        "SELECT r.id AS room_id, r.stay_id, s.code, r.name, r.unit, r.max_guests, r.units_total, r.bathroom, r.women_only,
                r.status AS room_status$extra
           FROM stay_rooms r JOIN stays s ON s.id = r.stay_id$join
          WHERE s.vendor_id = ? AND $key = ?"
    );
    $q->execute([$vendorId, $id]);
    return $q->fetch() ?: null;
}

/** The owner's stays, oldest first: id, code, kind, public_title, area_label, status, verified_on. */
function ur_partner_stays(PDO $pdo, int $vendorId): array
{
    $q = $pdo->prepare('SELECT id, code, kind, public_title, area_label, status, verified_on FROM stays WHERE vendor_id = ? ORDER BY id');
    $q->execute([$vendorId]);
    return $q->fetchAll();
}

/** The rooms of one of the owner's stays. */
function ur_partner_rooms(PDO $pdo, int $vendorId, int $stayId): array
{
    $q = $pdo->prepare(
        'SELECT r.id, r.name, r.public_name, r.unit, r.max_guests, r.units_total, r.bathroom, r.women_only, r.status
           FROM stay_rooms r JOIN stays s ON s.id = r.stay_id WHERE s.vendor_id = ? AND s.id = ? ORDER BY r.id'
    );
    $q->execute([$vendorId, $stayId]);
    return $q->fetchAll();
}

/**
 * Every price of one of the owner's stays, newest first, each with 'room' (the owner's name for it),
 * 'state' (waiting | live | declined | replaced) and 'until' (the day a live price stops because a
 * newer one starts, or null). A price is live when approved, or still pending once auto_live_at has
 * passed: the same rule as ur_stay_live_rates().
 */
function ur_partner_rates(PDO $pdo, int $vendorId, int $stayId, string $now): array
{
    $q = $pdo->prepare(
        'SELECT x.id, x.room_id, r.name AS room, x.valid_from, x.regular_paise, x.net_paise, x.sell_paise,
                x.weekend_regular_paise, x.weekend_net_paise, x.weekend_sell_paise, x.status, x.auto_live_at
           FROM stay_rates x JOIN stay_rooms r ON r.id = x.room_id JOIN stays s ON s.id = r.stay_id
          WHERE s.vendor_id = ? AND s.id = ? ORDER BY x.room_id, x.valid_from, x.id'
    );
    $q->execute([$vendorId, $stayId]);
    $rows  = $q->fetchAll();
    $first = ur_stay_first_night(substr($now, 0, 10));
    $live  = []; // room_id => indexes of its live rows, oldest start first
    foreach ($rows as $i => $r) {
        $rows[$i]['until'] = null;
        $rows[$i]['state'] = $r['status'] === 'declined' ? 'declined'
            : ($r['status'] === 'pending' && $r['auto_live_at'] > $now ? 'waiting' : 'live');
        if ($rows[$i]['state'] === 'live') {
            $live[$r['room_id']][] = $i;
        }
    }
    foreach ($live as $list) {
        foreach ($list as $n => $i) {
            $next = $rows[$list[$n + 1] ?? -1] ?? null; // the live price that starts next
            if ($next && $next['valid_from'] <= max($first, $rows[$i]['valid_from'])) {
                $rows[$i]['state'] = 'replaced'; // no night that can still be booked uses it
            } elseif ($next) {
                $rows[$i]['until'] = date('Y-m-d', strtotime($next['valid_from'] . ' -1 day'));
            }
        }
    }
    usort($rows, fn($a, $b) => [$b['valid_from'], $b['id']] <=> [$a['valid_from'], $a['id']]);
    return $rows;
}

/** "1 Feb 2027" */
function ur_partner_day(string $ymd): string
{
    return date('j M Y', strtotime($ymd));
}

/** "Sat 26 Dec 2026, 10:15 AM" (India time) */
function ur_partner_when(string $at): string
{
    return date('D j M Y, g:i A', strtotime($at));
}

/* ------------------------------------------------------------------ the dashboard shell */

/**
 * Start a page under /partner/. $opt: title, p (the page name, '' for home), owner (from ur_auth_owner(), or null),
 * stay_q ('' or '?stay=7', kept on the menu links when the owner has several stays).
 * The public site's header, quote sheet and bottom bar are left out on purpose: this is not a page for travellers.
 */
function ur_partner_page_start(array $opt): void
{
    $owner = $opt['owner'] ?? null;
    $p     = (string) ($opt['p'] ?? '');
    $q     = (string) ($opt['stay_q'] ?? '');
    ur_page([ // every key the shared partials read
        'title' => $opt['title'] . ' | Partners | ' . UR_NAME, 'description' => 'The partner area of ' . UR_NAME . ', for stay owners.',
        'family' => 'person', 'path' => '/partner/' . ($p === '' ? '' : $p . '/'), 'css' => ['partner'], 'js' => [],
        'package' => '', 'form_type' => 'custom', 'wa_text' => 'Hi Unraveled Road, I own a stay and have a question about the partner area.',
        'jsonld' => [], 'noindex' => true, 'bar' => false, 'intro' => false, 'image' => '/assets/brand/og-default.png',
    ]);
    header('Content-Type: text/html; charset=utf-8');
    require __DIR__ . '/partials/head.php';
    require __DIR__ . '/partials/icons.php';
    $links = $owner
        ? ['' => 'Home', 'rooms' => 'Rooms', 'rates' => 'Prices', 'dates' => 'Sold-out dates', 'profile' => 'Profile']
        : ['login' => 'Log in'];
    echo '<header class="ur-header"><div class="ur-header__in">'
        . '<a class="ur-header__logo" href="' . ($owner ? '/partner/' : '/') . '"><img src="' . e(ur_asset('/assets/brand/horizontal-colour.svg'))
        . '" alt="' . e(UR_NAME) . ($owner ? ', partner home' : ', home') . '" width="134" height="40"></a>'
        . '<button type="button" class="ur-header__menu" data-menu-toggle data-js aria-expanded="false" aria-controls="ur-nav">Menu</button>'
        . '<nav class="ur-header__nav" id="ur-nav" aria-label="Partner area">';
    foreach ($links as $name => $label) {
        $href = '/partner/' . ($name === '' ? '' : $name . '/') . (in_array($name, ['rooms', 'rates', 'dates'], true) ? $q : '');
        echo '<a href="' . e($href) . '"' . ($name === $p ? ' aria-current="page"' : '') . '>' . e($label) . '</a>';
    }
    if ($owner) {
        echo '<form class="pt-logout" method="post" action="/partner/logout/"><input type="hidden" name="csrf" value="' . e(ur_auth_csrf())
            . '"><button type="submit" class="ur-textbtn">Log out</button></form>';
    } else {
        echo '<a href="/partners/">Become a partner</a>';
    }
    echo "</nav></div></header>\n" . '<main id="main" tabindex="-1">' . "\n" . '<div class="ur-section pt-page"><div class="ur-wrap' . (empty($opt['wide']) ? ' ur-read' : '') . '">' . "\n";
}

function ur_partner_page_end(): void
{
    echo "</div></div>\n</main>\n";
    require __DIR__ . '/partials/footer.php';
    foreach (['anime.v1.min', 'site'] as $name) { // site.js: the phone menu, and the "js" class the inline script waits for
        echo '<script src="' . e(ur_asset('/assets/js/' . $name . '.js')) . '" defer></script>' . "\n";
    }
    echo "</body>\n</html>\n";
}

/** A whole page that says one thing, with the given status, and stop. */
function ur_partner_stop(int $status, string $title, string $message, ?array $owner = null, string $p = '', array $link = []): never
{
    http_response_code($status);
    ur_partner_page_start(['title' => $title, 'owner' => $owner, 'p' => $p]);
    echo '<h1 class="pt-h1">' . e($title) . '</h1><p class="ur-lede">' . e($message) . '</p>';
    foreach ($link ?: ($owner ? ['/partner/' => 'Back to your home page'] : ['/partner/login/' => 'Log in']) as $href => $label) {
        echo '<p><a class="ur-btn ur-btn--secondary" href="' . e($href) . '">' . e($label) . '</a></p>';
    }
    ur_partner_page_end();
    exit;
}

/** After a change: keep one line for the next page, send the owner there, stop. */
function ur_partner_done(string $path, string $note): never
{
    $_SESSION['partner_note'] = $note;
    header('Location: ' . $path, true, 303);
    exit;
}

/** The line left by ur_partner_done(), printed once. */
function ur_partner_note(): void
{
    $note = $_SESSION['partner_note'] ?? '';
    unset($_SESSION['partner_note']);
    if (is_string($note) && $note !== '') {
        echo '<p class="pt-note pt-note--ok" role="status">' . e($note) . '</p>';
    }
}

/** With several stays: a small form to choose which one the page is about. Prints nothing for one stay. */
function ur_partner_stay_picker(array $stays, int $stayId, string $p): void
{
    if (count($stays) < 2) {
        return;
    }
    echo '<form class="pt-pick" method="get" action="/partner/' . e($p) . '/"><label class="ur-label" for="pt-stay">Which stay?</label>'
        . '<div class="pt-pick__row"><select class="ur-input" id="pt-stay" name="stay">';
    foreach ($stays as $s) {
        echo '<option value="' . (int) $s['id'] . '"' . ((int) $s['id'] === $stayId ? ' selected' : '') . '>'
            . e($s['code'] . ($s['public_title'] !== '' ? ' · ' . $s['public_title'] : '')) . '</option>';
    }
    echo '</select><button type="submit" class="ur-btn ur-btn--ghost">Show</button></div></form>' . "\n";
}

/** A status word in a pill. $tone: ok | wait | bad | off. */
function ur_partner_chip(string $text, string $tone): string
{
    return '<span class="pt-chip pt-chip--' . e($tone) . '">' . e($text) . '</span>';
}

/**
 * One labelled field with its hint and its error. $f: name, label, type (text | email | password | tel |
 * number | date | select), options (select: value => label), hint, attrs (extra attributes, written by us),
 * optional (true adds the word), id (when the name is used twice on a page).
 * $old holds what was typed; a password is never printed back. The first field with an error on the
 * page takes the focus when the page loads (autofocus: so the form that led here must not post to an
 * address with a "#", or the browser skips it).
 */
function ur_partner_field(array $f, array $old = [], array $errors = []): void
{
    static $focused = false;
    $name = (string) $f['name'];
    $id   = e((string) ($f['id'] ?? 'f-' . $name));
    $type = (string) ($f['type'] ?? 'text');
    $err  = (string) ($errors[$name] ?? '');
    $val  = $type === 'password' || !is_scalar($old[$name] ?? '') ? '' : (string) ($old[$name] ?? '');
    $hint = (string) ($f['hint'] ?? '');
    $attr = ' id="' . $id . '" name="' . e($name) . '"' . ($f['attrs'] ?? '')
        . ' aria-describedby="' . ($hint !== '' ? $id . '-hint ' : '') . $id . '-err"';
    if ($err !== '') {
        $attr   .= ' aria-invalid="true"' . ($focused ? '' : ' autofocus');
        $focused = true;
    }
    echo '<div class="ur-field' . ($err !== '' ? ' is-bad' : '') . '">'
        . '<label class="ur-label" for="' . $id . '">' . e($f['label']) . (empty($f['optional']) ? '' : ' <span class="ur-opt">Optional</span>') . '</label>';
    if ($type === 'select') {
        echo '<select class="ur-input"' . $attr . '>';
        foreach ($f['options'] as $value => $label) {
            echo '<option value="' . e((string) $value) . '"' . ((string) $value === $val ? ' selected' : '') . '>' . e($label) . '</option>';
        }
        echo '</select>';
    } else {
        $input = '<input class="ur-input" type="' . e($type) . '"' . $attr . ' value="' . e($val) . '">';
        echo $type === 'tel' ? '<div class="ur-tel"><span aria-hidden="true">+91</span>' . $input . '</div>' : $input;
    }
    echo ($hint !== '' ? '<p class="ur-hint" id="' . $id . '-hint">' . e($hint) . '</p>' : '')
        . '<p class="ur-error" id="' . $id . '-err"' . ($err === '' ? ' hidden' : '') . '>' . e($err) . '</p></div>' . "\n";
}

/**
 * A table that turns into stacked rows on a phone. $heads: the column names. $rows: lists of cells,
 * each cell already HTML (escape what you put in). The roles keep it a table for screen readers when
 * partner.css changes how it is laid out.
 */
function ur_partner_table(string $caption, array $heads, array $rows): void
{
    echo '<table class="pt-table" role="table"><caption class="ur-vh">' . e($caption) . '</caption><thead role="rowgroup"><tr role="row">';
    foreach ($heads as $h) {
        echo '<th role="columnheader" scope="col">' . e($h) . '</th>';
    }
    echo '</tr></thead><tbody role="rowgroup">';
    foreach ($rows as $row) {
        echo '<tr role="row">';
        foreach (array_values($row) as $i => $cell) {
            echo '<td role="cell" data-label="' . e($heads[$i]) . '">' . ($cell === '' ? '' : '<div class="pt-cell">' . $cell . '</div>') . '</td>';
        }
        echo '</tr>';
    }
    echo "</tbody></table>\n";
}
