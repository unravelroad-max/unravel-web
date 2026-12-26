<?php
/* The founder's panel at /ops/: owners, stays and their photos, price proposals.
   public_html/ops.php calls ur_ops_run(). Each page is one file in ops/: its changes first, then its screen.

   Rules kept here:
   - a GET never changes anything; every change passes ur_auth_post_ok() (auth.php);
   - text typed by an owner is hostile: every screen prints through e();
   - ur_ops_leak() refuses public text that names the property, the owner or where it is;
   - a photo is always re-encoded (ur_ops_photo_encode); the uploaded file itself is never kept;
   - the error log gets class names only: never a name, an email, a phone number or an address. */
declare(strict_types=1);

require_once __DIR__ . '/render.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/stays.php';
require_once __DIR__ . '/validate.php'; // ur_lead_text(), ur_lead_date()

const UR_OPS_PAGES    = ['' => 'home', 'owners' => 'owners', 'owner' => 'owner', 'stays' => 'stays', 'stay' => 'stay', 'prices' => 'prices'];
const UR_OPS_ACCOUNT  = ['none' => 'No login', 'pending' => 'Waiting for approval', 'approved' => 'Approved', 'suspended' => 'Suspended'];
const UR_OPS_PIPELINE = ['found', 'called', 'rates_asked', 'negotiating', 'rate_received', 'contracted', 'dropped'];
/* The public words of a stay: column => [what the founder sees it called, longest allowed, may have line breaks]. */
const UR_OPS_PUBLIC_TEXT = [
    'public_title' => ['Title', 120, false], 'region' => ['Region', 60, false], 'area_label' => ['Area', 80, false],
    'state' => ['State', 40, false], 'description' => ['Description', 4000, true],
    'nearby' => ['What is nearby', 600, true], 'house_rules' => ['House rules', 1000, true],
];
const UR_OPS_PHOTO_BYTES = 8 * 1024 * 1024;
const UR_OPS_PHOTO_SIDE  = 12000; // pixels: anything larger is refused before it is opened
const UR_OPS_PHOTO_LONG  = 1600;  // pixels on the long side after re-encoding
const UR_OPS_PHOTO_MAX   = 30;    // photos per stay
const UR_OPS_VISIT_WARN  = 60;    // days before a visit stops counting that the work list starts to show it

/** The whole panel. $p is the page name from the address: '' for the work list. */
function ur_ops_run(string $p): void
{
    ur_auth_start();
    $cfg  = ur_config();
    $post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
    $err  = null;

    if (!ur_auth_admin()) {
        if ($p !== 'login') {
            ur_ops_go('login'); // a POST too: logged out, nothing changes
        }
        if ($post) {
            if (!ur_auth_post_ok($cfg)) {
                http_response_code(403);
                $err = 'This page was open too long. Try again.';
            } elseif (ur_auth_throttled('ops', $cfg, $_SERVER)) {
                http_response_code(429);
                header('Retry-After: 600');
                $err = 'Too many tries. Wait 10 minutes, then try again.';
            } elseif (ur_auth_admin_login($cfg, ur_lead_text($_POST, 'user'), is_string($_POST['pass'] ?? null) ? $_POST['pass'] : '')) {
                ur_ops_go('');
            } else {
                http_response_code(401);
                $err = 'Wrong user name or password.';
            }
        }
        require __DIR__ . '/ops/login.php';
        return;
    }

    if ($p === 'login') {
        ur_ops_go('');
    }
    if ($post && !ur_auth_post_ok($cfg)) {
        // An upload over post_max_size arrives with no fields at all, so it has no token either.
        $_POST === [] && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0
            ? ur_ops_stop(413, 'Too big to upload', 'That upload is bigger than this server accepts (post_max_size is ' . ini_get('post_max_size') . '). Nothing was saved.')
            : ur_ops_stop(403, 'Not saved', 'This was not sent from this panel, or the page was open too long. Go back, reload the page and try again.');
    }
    if ($p === 'logout') {
        if ($post) {
            ur_auth_logout();
            ur_ops_go('login');
        }
        ur_ops_go(''); // a GET never changes anything
    }
    if (!isset(UR_OPS_PAGES[$p])) {
        ur_not_found();
    }
    $pdo = ur_stays_db();
    if (!$pdo) {
        ur_ops_stop(503, 'No database', 'The database cannot be reached, or is not set up in config.php. Try again in a minute.');
    }
    $now = ur_stays_now();
    ob_start(); // so that a database error half way down a screen becomes one plain page, not half a screen and a trace
    try {
        require __DIR__ . '/ops/' . UR_OPS_PAGES[$p] . '.php';
        ob_end_flush();
    } catch (PDOException $e) {
        ob_end_clean();
        error_log('ur-ops: ' . get_class($e) . ' on the page "' . UR_OPS_PAGES[$p] . '"');
        ur_ops_stop(500, 'Something went wrong', 'The database did not answer as expected. Reload the page and check what was saved.');
    }
}

/** Go to a page of the panel (and a part of it), with an optional line to show there once. */
function ur_ops_go(string $page, array $query = [], string $flash = '', string $part = ''): never
{
    if ($flash !== '') {
        $_SESSION['ops_flash'] = $flash;
    }
    header('Location: /ops/' . ($page === '' ? '' : $page . '/') . ($query ? '?' . http_build_query($query) : '') . ($part !== '' ? '#' . $part : ''), true, 303);
    exit;
}

/** A page that only says why nothing happened. */
function ur_ops_stop(int $code, string $title, string $text): never
{
    http_response_code($code);
    ur_ops_start($title);
    echo '<p>' . e($text) . '</p><p><a href="/ops/">Back to the work list</a></p>';
    ur_ops_end();
    exit;
}

/** The top of every screen: the site's shell, the panel's own links, the heading, and what the last change said. */
function ur_ops_start(string $title, ?string $err = null): void
{
    ur_page_start([
        'title' => $title . ' | Unraveled Road ops', 'description' => 'Private.', 'family' => 'person',
        'css' => ['ops'], 'js' => ['ops'], 'noindex' => true, 'bar' => false,
    ]);
    $here = strtok((string) ($_SERVER['REQUEST_URI'] ?? ''), '?');
    echo '<div class="ur-wrap ops">' . "\n";
    if (ur_auth_admin()) {
        echo '<nav class="ops-nav" aria-label="Panel">';
        foreach (['/ops/' => 'Work list', '/ops/owners/' => 'Owners', '/ops/stays/' => 'Stays', '/ops/prices/' => 'Prices'] as $href => $label) {
            echo '<a href="' . $href . '"' . ($here === $href ? ' aria-current="page"' : '') . '>' . $label . '</a>';
        }
        echo '<form method="post" action="/ops/logout/">' . ur_ops_csrf() . '<button class="ur-textbtn">Log out</button></form></nav>' . "\n";
    }
    echo '<h1>' . e($title) . "</h1>\n";
    $flash = (string) ($_SESSION['ops_flash'] ?? '');
    unset($_SESSION['ops_flash']);
    if ($flash !== '') {
        echo '<p class="ops-note" role="status">' . e($flash) . "</p>\n";
    }
    if ($err !== null) { // the first line is the sentence; any further lines are a list under it
        $lines = explode("\n", $err);
        echo '<div class="ur-alert ops-alert" role="alert"><p><strong>' . e(array_shift($lines)) . '</strong></p>'
            . ($lines ? '<ul><li>' . implode('</li><li>', array_map('e', $lines)) . '</li></ul>' : '') . "</div>\n";
    }
}

function ur_ops_end(): void
{
    echo "</div>\n";
    ur_page_end();
}

function ur_ops_csrf(): string
{
    return '<input type="hidden" name="csrf" value="' . e(ur_auth_csrf()) . '">';
}

/**
 * One labelled control. $o: type (text, number, date, time, url, textarea, select), max (characters),
 * options (for a select: value => label), hint, attrs (extra attributes, written by us, never from data).
 */
function ur_ops_field(string $id, string $label, string $name, ?string $value, array $o = []): string
{
    $o += ['type' => 'text', 'max' => 0, 'options' => [], 'hint' => '', 'attrs' => ''];
    $common = ' class="ur-input" id="' . e($id) . '" name="' . e($name) . '"' . ($o['max'] ? ' maxlength="' . (int) $o['max'] . '"' : '')
        . ($o['attrs'] !== '' ? ' ' . $o['attrs'] : '');
    if ($o['type'] === 'textarea') {
        $control = '<textarea' . $common . ' rows="4">' . e($value) . '</textarea>';
    } elseif ($o['type'] === 'select') {
        $control = '<select' . $common . '>';
        foreach ($o['options'] as $v => $text) {
            $control .= '<option value="' . e((string) $v) . '"' . ((string) $v === (string) $value ? ' selected' : '') . '>' . e($text) . '</option>';
        }
        $control .= '</select>';
    } else {
        $control = '<input type="' . e($o['type']) . '"' . $common . ' value="' . e($value) . '">';
    }
    return '<div class="ur-field"><label class="ur-label" for="' . e($id) . '">' . e($label) . '</label>' . $control
        . ($o['hint'] !== '' ? '<p class="ur-hint">' . e($o['hint']) . '</p>' : '') . '</div>';
}

/** One posted field as clean text. Too long: $problem gets the sentence (the first problem is kept). */
function ur_ops_text(string $key, string $label, int $max, ?string &$problem, bool $multiline = false): string
{
    $v = ur_lead_text($_POST, $key, $multiline);
    if (mb_strlen($v) > $max) {
        $problem ??= $label . ' is too long: at most ' . $max . ' characters.';
    }
    return $v;
}

/**
 * Run one change. null when it was made; otherwise the sentence to show. A rule the database
 * enforces (a CHECK, a lost race) becomes a sentence too: its own message never reaches the screen
 * or the log, because it can quote what was typed.
 */
function ur_ops_try(PDO $pdo, callable $change): ?string
{
    try {
        return $change();
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('ur-ops: a change was refused by the database (' . get_class($e) . ')');
        return 'The database refused this change, so nothing was saved. Check the values and try again.';
    }
}

/** "20 Nov 2026" from 'Y-m-d' (or the date part of a date and time); '' for none. */
function ur_ops_date(?string $d): string
{
    return $d ? date('j M Y', strtotime(substr($d, 0, 10))) : '';
}

/** "24 Dec 2026, 12:00" from 'Y-m-d H:i:s'; '' for none. */
function ur_ops_when(?string $t): string
{
    return $t ? date('j M Y, H:i', strtotime($t)) : '';
}

/** A length of time in the two largest units that matter: "2 days 3 h", "5 h 20 min", "12 min". */
function ur_ops_span(int $seconds): string
{
    $m = intdiv(max(0, $seconds), 60);
    [$d, $h, $min] = [intdiv($m, 1440), intdiv($m % 1440, 60), $m % 60];
    if ($d > 0) {
        return $d . ($d === 1 ? ' day' : ' days') . ($h > 0 ? ' ' . $h . ' h' : '');
    }
    return $h > 0 ? $h . ' h' . ($min > 0 ? ' ' . $min . ' min' : '') : $min . ' min';
}

/* ------------------------------------------------------------------ the leak guard */

/**
 * What public text about a stay must never contain: [[what it is, the value, 'name' or 'digits'], ...].
 * From the hidden facts of the stay and from the owner's own record.
 */
function ur_ops_secrets(PDO $pdo, int $stayId): array
{
    $q = $pdo->prepare(
        'SELECT p.property_name, p.contact_name, p.contact_phone, p.pincode, v.name, v.contact_name AS owner, v.whatsapp, v.pincode AS owner_pin
           FROM stays s JOIN vendors v ON v.id = s.vendor_id LEFT JOIN stay_private p ON p.stay_id = s.id WHERE s.id = ?'
    );
    $q->execute([$stayId]);
    $r = $q->fetch() ?: [];
    // One telling word is enough to find a place ("Zarkonia" from "Zarkonia Heights Lodge"), so each
    // word of the two property names counts too. Not the words any stay could use, and not the area's
    // own words, which the public text is meant to say.
    $q = $pdo->prepare('SELECT area_label, region, state FROM stays WHERE id = ?');
    $q->execute([$stayId]);
    $plain = ['hotel', 'hotels', 'homestay', 'homestays', 'hostel', 'hostels', 'lodge', 'lodging', 'guest', 'house', 'guesthouse', 'resort', 'resorts',
        'villa', 'villas', 'cottage', 'cottages', 'camps', 'camping', 'stays', 'residency', 'rooms', 'palace', 'retreat', 'valley', 'river', 'riverside',
        'hills', 'mountain', 'forest', 'garden', 'beach', 'heritage', 'green', 'royal', 'grand', 'private', 'limited', 'family', 'travellers', 'backpackers',
        'hospitality', 'heights', 'holiday', 'holidays', 'travel', 'travels', 'tours', 'nature', 'mountains', 'comfort', 'sunrise', 'sunset'];
    preg_match_all('/\p{L}{5,}/u', mb_strtolower(implode(' ', $q->fetch() ?: []), 'UTF-8'), $m);
    $words = [];
    foreach (['property_name', 'name'] as $k) {
        preg_match_all('/\p{L}{5,}/u', mb_strtolower((string) ($r[$k] ?? ''), 'UTF-8'), $w);
        foreach (array_diff($w[0], $plain, $m[0]) as $word) {
            $words[$word] = ['“' . $word . '”, a word from the property’s name', $word, 'name'];
        }
    }
    return [
        ['the property’s name', (string) ($r['property_name'] ?? ''), 'name'],
        ['the owner’s business name', (string) ($r['name'] ?? ''), 'name'],
        ['the contact person’s name', (string) ($r['contact_name'] ?? ''), 'name'],
        ['the owner’s name', (string) ($r['owner'] ?? ''), 'name'],
        ['the contact phone number', (string) ($r['contact_phone'] ?? ''), 'digits'],
        ['the owner’s phone number', (string) ($r['whatsapp'] ?? ''), 'digits'],
        ['the PIN code', (string) ($r['pincode'] ?? ''), 'digits'],
        ['the PIN code', (string) ($r['owner_pin'] ?? ''), 'digits'],
        ...array_values($words), // after the whole names, so the message names the whole thing when it can
    ];
}

/**
 * null when none of $fields ([label => text]) gives the property away, otherwise the sentence that
 * names the field and what it contains. Case, spaces and punctuation do not hide anything:
 * "z a r k o n i a-HEIGHTS" is found.
 *
 * A name must stand as a word of its own: an owner called Rishi does not stop us writing
 * "Rishikesh". A name of one or two letters is not checked (it would match ordinary words).
 * A number is looked for among the digits and letters of the text with everything else taken out;
 * a phone number is compared by its last ten digits, so +91 in front changes nothing.
 * A link, a handle, an email or a number of 7 digits or more is refused in any public text.
 * Not caught: part of a word, a nickname, or a description only a local would recognise.
 */
function ur_ops_leak(array $secrets, array $fields): ?string
{
    $flat = fn(string $s): string => (string) preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower($s, 'UTF-8'));
    foreach ($fields as $label => $text) {
        $text = (string) $text;
        if ($text === '') {
            continue;
        }
        foreach ($secrets as [$what, $secret, $kind]) {
            if ($kind === 'digits') {
                $needle = substr((string) preg_replace('/\D/', '', $secret), -10);
                $found  = strlen($needle) >= 6 && str_contains($flat($text), $needle);
            } else {
                $chars = preg_split('//u', $flat($secret), -1, PREG_SPLIT_NO_EMPTY) ?: [];
                $found = count($chars) >= 3 && preg_match(
                    '/(?<![\p{L}\p{N}])' . implode('[^\p{L}\p{N}]*', array_map(fn($c) => preg_quote($c, '/'), $chars)) . '(?![\p{L}\p{N}])/iu',
                    $text
                ) === 1;
            }
            if ($found) {
                return $label . ' contains ' . $what . '. Public text must never say which property this is. Reword it and save again.';
            }
        }
        // Any way to reach the place directly, whoever's it is: a link, a handle, an email, a phone number.
        if (preg_match('/@|https?:|www\.|\.(com|in|net|org)\b|(\d[\s().\-]{0,2}){7,}/i', $text)) {
            return $label . ' contains a link, a handle, an email or a long number. Public text must never give a way to reach the property. Take it out and save again.';
        }
    }
    return null;
}

/** Every public word of a stay, for the leak guard: its own text, its rooms' public names, its photos' descriptions. */
function ur_ops_public_text(PDO $pdo, array $stay): array
{
    $out = [];
    foreach (UR_OPS_PUBLIC_TEXT as $col => [$label]) {
        $out[$label] = (string) ($stay[$col] ?? '');
    }
    foreach (['Room name' => 'SELECT id, public_name AS t FROM stay_rooms WHERE stay_id = ?', 'Photo description' => 'SELECT id, alt_text AS t FROM stay_photos WHERE stay_id = ?'] as $label => $sql) {
        $q = $pdo->prepare($sql);
        $q->execute([$stay['id']]);
        foreach ($q as $r) {
            $out[$label . ' "' . $r['t'] . '"'] = (string) $r['t'];
        }
    }
    return $out;
}

/* ------------------------------------------------------------------ what a stay still needs */

/**
 * The night whose price the public cards show: the first Tuesday anyone can book.
 */
function ur_ops_card_night(string $now): string
{
    return ur_stay_card_nights(substr($now, 0, 10))[0];
}

/**
 * Why a stay cannot be shown to the public, as plain sentences; [] when nothing is missing.
 * $stay is its row from `stays`. Used for the work list and to refuse "live".
 */
function ur_ops_stay_missing(PDO $pdo, array $stay, string $now): array
{
    $id   = (int) $stay['id'];
    $miss = [];
    foreach (['public_title' => 'No public title.', 'area_label' => 'No area.', 'region' => 'No region.'] as $col => $say) {
        if (trim((string) $stay[$col]) === '') {
            $miss[] = $say;
        }
    }
    $since = date('Y-m-d', strtotime(substr($now, 0, 10) . ' -' . UR_STAY_BADGE_MONTHS . ' months'));
    if (!$stay['verified_on']) {
        $miss[] = 'No visit date.';
    } elseif ($stay['verified_on'] < $since) {
        $miss[] = 'The visit on ' . ur_ops_date($stay['verified_on']) . ' is more than ' . UR_STAY_BADGE_MONTHS . ' months old.';
    }

    $q = $pdo->prepare('SELECT id, status, public_name FROM stay_rooms WHERE stay_id = ?');
    $q->execute([$id]);
    $rooms = $q->fetchAll();
    $named = array_filter($rooms, fn($r) => $r['status'] === 'live' && trim((string) $r['public_name']) !== '');
    if (!$named) {
        $miss[] = 'No room is set live with a public name.';
    }
    $night  = ur_ops_card_night($now);
    $rates  = ur_stay_live_rates($pdo, array_column($named ?: $rooms, 'id'), $now);
    $priced = array_filter($rates, fn($rows) => ur_stay_night_price($rows, $night) !== null);
    if (!$priced) {
        $miss[] = 'No live price' . ($named ? ' for a live, named room' : '') . ' that has started by ' . ur_ops_date($night) . ' (approved, or left for ' . UR_STAY_AUTO_LIVE_HOURS . ' hours).';
    }

    $q = $pdo->prepare('SELECT COUNT(*) FROM stay_photos WHERE stay_id = ?');
    $q->execute([$id]);
    if ((int) $q->fetchColumn() === 0) {
        $miss[] = 'No photo.';
    }
    $q = $pdo->prepare('SELECT account_status FROM vendors WHERE id = ?');
    $q->execute([$stay['vendor_id']]);
    if ($q->fetchColumn() !== 'approved') {
        $miss[] = 'The owner’s account is not approved.';
    }
    if ($leak = ur_ops_leak(ur_ops_secrets($pdo, $id), ur_ops_public_text($pdo, $stay))) {
        $miss[] = $leak;
    }
    return $miss;
}

/* ------------------------------------------------------------------ owners */

/**
 * Email the owner at their confirmed login address: a subject and two plain lines.
 * False when there is no such address or the message could not be handed over.
 */
function ur_ops_mail_owner(PDO $pdo, array $cfg, int $vendorId, string $subject, string $line1, string $line2): bool
{
    $q = $pdo->prepare('SELECT email FROM vendor_users WHERE vendor_id = ? AND email_verified_at IS NOT NULL ORDER BY id LIMIT 1');
    $q->execute([$vendorId]);
    $to = $q->fetchColumn();
    return is_string($to) && filter_var($to, FILTER_VALIDATE_EMAIL) !== false
        && ur_auth_mail($cfg, $to, $subject, $line1 . "\n\n" . $line2 . "\n");
}

/** " The owner was emailed." or the opposite, to end the line the founder sees after a decision. */
function ur_ops_mailed(bool $sent): string
{
    return $sent ? ' The owner was emailed.' : ' The owner was NOT emailed (no confirmed address, or the mail did not go out): tell them yourself.';
}

/**
 * Approve a waiting owner and give them their first stay to fill: a draft `stays` row and its
 * hidden facts, copied from what they gave at sign-up. null when done, otherwise why not.
 */
function ur_ops_owner_approve(PDO $pdo, int $vendorId, string $now): ?string
{
    $q = $pdo->prepare('SELECT COUNT(*) FROM vendor_users WHERE vendor_id = ? AND email_verified_at IS NOT NULL');
    $q->execute([$vendorId]);
    if ((int) $q->fetchColumn() === 0) {
        return 'This owner has not confirmed their email yet, so the account cannot be approved.';
    }
    $pdo->beginTransaction();
    // The status in the WHERE makes a second click (or a second tab) change nothing: one stay, never two.
    $u = $pdo->prepare("UPDATE vendors SET account_status = 'approved' WHERE id = ? AND account_status = 'pending'");
    $u->execute([$vendorId]);
    if ($u->rowCount() !== 1) {
        $pdo->rollBack();
        return 'This account is not waiting for approval.';
    }
    $q = $pdo->prepare('SELECT COUNT(*) FROM stays WHERE vendor_id = ?');
    $q->execute([$vendorId]);
    if ((int) $q->fetchColumn() === 0) {
        $q = $pdo->prepare('SELECT * FROM vendors WHERE id = ?');
        $q->execute([$vendorId]);
        $v = $q->fetch();
        // `code` is unique and needs the new id: insert with a throwaway one, then set it.
        $pdo->prepare('INSERT INTO stays (vendor_id, code, kind, region, state, created_at) VALUES (?, ?, ?, ?, ?, ?)')->execute([
            $vendorId, 'T' . bin2hex(random_bytes(5)), isset(UR_STAY_KINDS[$v['kind']]) ? $v['kind'] : 'homestay',
            (string) $v['region'], (string) $v['state'], $now,
        ]);
        $stayId = (int) $pdo->lastInsertId();
        $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([ur_stay_code($stayId), $stayId]);
        $pdo->prepare('INSERT INTO stay_private (stay_id, property_name, address, pincode, contact_name, contact_phone) VALUES (?, ?, ?, ?, ?, ?)')->execute([
            $stayId, $v['name'], implode(', ', array_filter([$v['address_line'], $v['town'], $v['district']])) ?: null,
            $v['pincode'], $v['contact_name'], $v['whatsapp'],
        ]);
    }
    $pdo->commit();
    return null;
}

/* ------------------------------------------------------------------ prices */

/** null when a traveller price keeps our 8% and is not above the owner's regular price, otherwise why not. $which: 'weekday' or 'weekend'. */
function ur_ops_price_problem(string $which, int $sellPaise, int $netPaise, int $regularPaise): ?string
{
    if ($sellPaise * 92 < $netPaise * 100) {
        return 'The ' . $which . ' traveller price ' . ur_stay_money($sellPaise) . ' leaves us less than 8%. The owner receives '
            . ur_stay_money($netPaise) . ', so the lowest price allowed is ' . ur_stay_money(intdiv($netPaise * 100 + 91, 92)) . '.';
    }
    if ($sellPaise > $regularPaise) {
        return 'The ' . $which . ' traveller price ' . ur_stay_money($sellPaise) . ' is above the owner’s regular price ' . ur_stay_money($regularPaise)
            . '. A traveller must never pay more with us than by booking direct.';
    }
    return null;
}

/* ------------------------------------------------------------------ photos */

function ur_ops_photo_dir(): string
{
    return dirname(__DIR__) . '/public_html/assets/stays';
}

/** True when this PHP can re-encode a photo at all. Without GD no photo is accepted: the original is never saved instead. */
function ur_ops_photo_gd(): bool
{
    return function_exists('imagecreatetruecolor') && function_exists('imagejpeg');
}

/**
 * Everything that can be checked about an upload WITHOUT opening it as an image.
 * $file is one entry of $_FILES; $have is how many photos the stay has already.
 * Returns the sentence that refuses it, or [width, height, IMAGETYPE_*] when it may be opened.
 */
function ur_ops_photo_check(array $file, int $have): string|array
{
    if ($have >= UR_OPS_PHOTO_MAX) {
        return 'This stay already has ' . UR_OPS_PHOTO_MAX . ' photos, the most allowed. Delete one first.';
    }
    $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
    $path  = $file['tmp_name'] ?? '';
    if (!is_int($error) || !is_string($path) || $error === UPLOAD_ERR_NO_FILE) {
        return 'Choose one photo to upload.';
    }
    if ($error === UPLOAD_ERR_INI_SIZE) {
        return 'The photo is bigger than this server accepts (upload_max_filesize is ' . ini_get('upload_max_filesize') . '). The panel allows up to 8 MB.';
    }
    if ($error === UPLOAD_ERR_FORM_SIZE || (int) ($file['size'] ?? 0) > UR_OPS_PHOTO_BYTES) {
        return 'The photo is too big. The limit is 8 MB.';
    }
    if ($error !== UPLOAD_ERR_OK || !is_file($path)) {
        return 'The upload did not finish. Try again.';
    }
    $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->file($path); // from the bytes, never from the name or what the browser said
    $dim  = @getimagesize($path);                                  // reads the header only: nothing is decoded yet
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        return 'Only JPEG, PNG or WebP photos can be uploaded.';
    }
    if (!$dim || $dim[0] < 1 || $dim[1] < 1 || image_type_to_mime_type($dim[2]) !== $mime) {
        return 'The photo could not be read. It may be damaged.';
    }
    if ($dim[0] > UR_OPS_PHOTO_SIDE || $dim[1] > UR_OPS_PHOTO_SIDE) {
        return 'The photo is too large: ' . $dim[0] . ' × ' . $dim[1] . ' pixels. The limit is ' . UR_OPS_PHOTO_SIDE . ' on a side.';
    }
    return [$dim[0], $dim[1], $dim[2]];
}

/** Is there memory to open a photo of this size? Tries to raise the limit first. An open image takes about 5 bytes a pixel. */
function ur_ops_photo_fits(int $w, int $h): bool
{
    $fits = function () use ($w, $h): bool {
        $raw   = trim((string) ini_get('memory_limit'));
        $limit = (int) $raw * (['k' => 1024, 'm' => 1048576, 'g' => 1073741824][strtolower(substr($raw, -1))] ?? 1);
        return $limit <= 0 || memory_get_usage() + $w * $h * 5 + 32 * 1048576 <= $limit;
    };
    return $fits() || (@ini_set('memory_limit', '768M') !== false && $fits());
}

/**
 * The one step that needs GD: open the upload, shrink it to at most UR_OPS_PHOTO_LONG pixels on
 * the long side, turn it upright and write it to $dest as a NEW JPEG. Only pixels are carried
 * over, so the GPS position and every other note the camera wrote are gone.
 * Returns [width, height] of the new file, or null when the photo cannot be opened or written.
 */
function ur_ops_photo_encode(string $src, int $imageType, string $dest): ?array
{
    $open = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'][$imageType] ?? '';
    $im   = function_exists($open) ? @$open($src) : false;
    if (!$im) {
        return null;
    }
    [$w, $h] = [imagesx($im), imagesy($im)];
    $scale   = min(1, UR_OPS_PHOTO_LONG / max($w, $h));
    [$nw, $nh] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
    $out = imagecreatetruecolor($nw, $nh);
    imagefill($out, 0, 0, (int) imagecolorallocate($out, 255, 255, 255)); // a see-through PNG gets a white ground
    imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
    unset($im);

    // The camera's "which way up" note is read from the upload and applied to the pixels, since the note itself is dropped.
    $exif = $imageType === IMAGETYPE_JPEG && function_exists('exif_read_data') ? @exif_read_data($src) : false;
    $turn = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
    if (in_array($turn, [3, 5, 6, 7, 8], true)) {
        $out = imagerotate($out, [3 => 180, 5 => -90, 6 => -90, 7 => 90, 8 => 90][$turn], 0);
    }
    if ($out && in_array($turn, [2, 4, 5, 7], true)) {
        imageflip($out, $turn === 4 ? IMG_FLIP_VERTICAL : IMG_FLIP_HORIZONTAL);
    }
    return $out && imagejpeg($out, $dest, 82) ? [imagesx($out), imagesy($out)] : null;
}
