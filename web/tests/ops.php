<?php
/* Tests for the founder's panel at /ops/. From web/:

     php tests/ops.php
     UR_TEST_DB='host=127.0.0.1;port=33062;name=ur_test_ops;user=root;pass=...' php tests/ops.php
     UR_TEST_DB='...' php tests/ops.php --serve     seeds a demo and serves it until its input closes
                                                    (tools/checks/ops/screens.mjs starts it this way)

   The first form runs only the parts that need no database. The second needs a MariaDB or MySQL
   with "new DOCS/schema.sql" and db/stays.sql imported, and a name that contains "test": this file
   EMPTIES the stay tables and the owner logins, and removes its own vendors (vehicle_state 'ZZ').
   Everything runs in a throwaway folder on its own local server; no email leaves the machine.

   The photo re-encoding needs the PHP extension GD. Without it the tests prove that every upload
   is refused and nothing is kept; with it (for example in a container) they upload real photos.
   Every name and number below is made up. */
declare(strict_types=1);

require __DIR__ . '/lib.php';
require WEB . '/private_lib/ops.php';
require_once WEB . '/private_lib/partner.php'; // ur_partner_invite()

const SECRETS = [
    ['the property’s name', 'Zarkonia Heights Lodge', 'name'], ['the owner’s business name', 'Vexmoor Hospitality', 'name'],
    ['the contact person’s name', 'Quillon Vexmoor', 'name'], ['the owner’s name', 'Farrukh Nomansland', 'name'],
    ['the contact phone number', '+91 98123 00077', 'digits'], ['the owner’s phone number', '+919812300088', 'digits'],
    ['the PIN code', '175131', 'digits'], ['the PIN code', '', 'digits'],
];
/* Each secret the way a careless or a sly hand might type it: [what the refusal must name, the text]. */
const TRICKS = [
    ['the property’s name', 'Stay at zarkonia  HEIGHTS-lodge, by the river'],
    ['the property’s name', 'Z.a.r.k.o.n.i.a heights LODGE'],
    ['the owner’s business name', 'run by VEXMOOR hospitality'],
    ['the contact person’s name', 'Ask for quillon_vexmoor'],
    ['the owner’s name', 'hosted by Farrukh  Nomansland.'],
    ['the contact phone number', 'call 98123-000 77 any time'],
    ['the owner’s phone number', 'WhatsApp +91 (98123) 00088'],
    ['the PIN code', 'Manali 175 131'],
];
const HOSTILE = '<script>alert(1)</script>"\'><img src=x onerror=alert(2)>';

/** A real PNG of the given size, written by hand (this PHP may have no GD): a flat grey picture. */
function png(int $w, int $h): string
{
    $chunk = fn(string $type, string $data): string => pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data));
    return "\x89PNG\r\n\x1a\n" . $chunk('IHDR', pack('NNCCCCC', $w, $h, 8, 0, 0, 0, 0))
        . $chunk('IDAT', gzcompress(str_repeat("\0" . str_repeat("\x80", $w), $h))) . $chunk('IEND', '');
}

/** The same, with picture data that cannot be unpacked: the header reads fine, opening it fails. */
function png_broken(int $w, int $h): string
{
    $chunk = fn(string $type, string $data): string => pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data));
    return "\x89PNG\r\n\x1a\n" . $chunk('IHDR', pack('NNCCCCC', $w, $h, 8, 0, 0, 0, 0)) . $chunk('IDAT', str_repeat('not zlib data ', 40)) . $chunk('IEND', '');
}

/** A php.ini size ("2M", "8M") in bytes. */
function ini_bytes(string $name): int
{
    $raw = trim((string) ini_get($name));
    return (int) $raw * (['k' => 1024, 'm' => 1048576, 'g' => 1073741824][strtolower(substr($raw, -1))] ?? 1);
}

/** A file in the temp folder holding $bytes, removed when the tests end; the entry $_FILES would have for it. */
function upload_entry(string $bytes, array $over = []): array
{
    $path = tempnam(sys_get_temp_dir(), 'ur-ops-');
    file_put_contents($path, $bytes);
    $GLOBALS['ur_test']['tmp'][] = $path;
    return $over + ['name' => 'photo.jpg', 'type' => 'image/jpeg', 'tmp_name' => $path, 'error' => UPLOAD_ERR_OK, 'size' => strlen($bytes)];
}

/**
 * start_server() of lib.php serves the files as they lie; the panel lives at clean addresses
 * (/ops/owner/?id=3), so this one runs the local router, as the preview server does.
 */
function start_routed(string $root): array
{
    $port = free_port();
    $log  = fopen($root . '/server.log', 'a');
    $proc = proc_open([
        PHP_BINARY, '-d', 'error_log=' . $root . '/php-error.log', '-d', 'log_errors=1', '-d', 'display_errors=0',
        '-S', '127.0.0.1:' . $port, '-t', WEB . '/public_html', WEB . '/public_html/router.php',
    ], [0 => ['file', '/dev/null', 'r'], 1 => $log, 2 => $log], $pipes, WEB, ['UR_TEST_ROOT' => $root, 'PATH' => (string) getenv('PATH')]);
    if (!wait_port($port)) {
        exit("could not start the test server\n");
    }
    $GLOBALS['ur_test']['procs'][] = $proc;
    return ['proc' => $proc, 'base' => 'http://127.0.0.1:' . $port, 'root' => $root];
}

/** A browser of sorts: keeps the session cookie and the form token of the last page it saw. */
function client(array $server): object
{
    return new class($server) {
        public string $jar = '';
        public string $csrf = '';
        public function __construct(public array $s)
        {
        }
        public function send(string $method, string $path, array $opts = []): array
        {
            if ($this->jar !== '') {
                $opts['headers'][] = 'Cookie: ' . $this->jar;
            }
            $r = http($this->s, $method, $path, $opts);
            if (preg_match('/ur_sid=([^;]+)/', $r['headers']['set-cookie'] ?? '', $m)) {
                $this->jar = 'ur_sid=' . $m[1];
            }
            if (preg_match('/name="csrf" value="([a-f0-9]{64})"/', $r['body'], $m)) {
                $this->csrf = $m[1];
            }
            return $r;
        }
        public function get(string $path): array
        {
            return $this->send('GET', $path);
        }
        public function post(string $path, array $form, array $opts = []): array
        {
            return $this->send('POST', $path, $opts + ['form' => $form + ['csrf' => $this->csrf]]);
        }
        /** A multipart POST with one file in the field "photo". */
        public function upload(string $path, array $fields, string $bytes, string $name = 'visit.jpg', string $mime = 'image/jpeg'): array
        {
            $b    = 'ur' . bin2hex(random_bytes(8));
            $body = '';
            foreach ($fields + ['csrf' => $this->csrf] as $k => $v) {
                $body .= "--$b\r\nContent-Disposition: form-data; name=\"$k\"\r\n\r\n$v\r\n";
            }
            $body .= "--$b\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"$name\"\r\nContent-Type: $mime\r\n\r\n$bytes\r\n--$b--\r\n";
            return $this->send('POST', $path, ['raw' => $body, 'type' => 'multipart/form-data; boundary=' . $b]);
        }
        public function login(string $user, string $pass): array
        {
            $this->get('/ops/login/');
            $r = $this->post('/ops/login/', ['user' => $user, 'pass' => $pass]);
            if ($r['status'] === 303) {
                $this->get('/ops/'); // the session is new after a login, and so is the token
            }
            return $r;
        }
    };
}
/** A piece of a page as the words on it, one space between any two. */
function plain(string $html): string
{
    return trim((string) preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', $html)), ENT_QUOTES)));
}

/** The text a refusal is shown in: the alert at the top of the page. */
function alert_text(array $r): string
{
    return preg_match('#<div class="ur-alert ops-alert" role="alert">(.*?)</div>#s', $r['body'], $m) ? html_entity_decode(strip_tags($m[1]), ENT_QUOTES) : '';
}

// ---------------------------------------------------------------------------------------------
group('Leak guard: what counts as naming the property');
foreach (TRICKS as [$what, $text]) {
    ok(str_contains((string) ur_ops_leak(SECRETS, ['Description' => $text]), 'Description contains ' . $what), "refused, naming the field and $what: \"$text\"");
}
same(null, ur_ops_leak(SECRETS, ['Title' => 'Riverside hostel, Old Manali', 'Description' => "Quiet rooms above the river.\nAbout 10 minutes on foot to the market."]), 'ordinary public text passes');
same(null, ur_ops_leak([['the owner’s name', 'Rishi', 'name']], ['Title' => 'Homestay near Rishikesh']), 'an owner called Rishi does not stop us writing "Rishikesh"');
ok(ur_ops_leak([['the owner’s name', 'Rishi', 'name']], ['Title' => 'Rishi’s homestay']) !== null, '... but "Rishi’s homestay" is refused');
same(null, ur_ops_leak([['the owner’s name', 'Om', 'name'], ['the PIN code', '', 'digits'], ['the property’s name', '', 'name']], ['Title' => 'A room to come home to']), 'a two-letter name and empty secrets match nothing');
ok(ur_ops_leak(SECRETS, ['Title' => 'ok', 'House rules' => 'ok', 'Photo description' => 'the ZARKONIA HEIGHTS LODGE gate']) !== null, 'every field given is read, not only the first');
ok(str_contains((string) ur_ops_leak([['the property’s name', 'देवभूमि होमस्टे', 'name']], ['Title' => 'Welcome to देवभूमि  होमस्टे']), 'the property’s name'), 'a name in Devanagari is found too');
same(null, ur_ops_leak(SECRETS, ['Description' => 'Rooms from ₹1,750 to ₹1,310 a night']), 'two prices side by side are not mistaken for the PIN');
foreach (['Find us on insta @riverstay', 'See www.riverstay.example', 'Book at riverstay.in today', 'Ring 0190 2 55 01 23', 'https://maps.example/x'] as $text) {
    ok(str_contains((string) ur_ops_leak([], ['Nearby' => $text]), 'Nearby contains a link, a handle, an email or a long number'), "a way to reach the place is refused whoever's it is: \"$text\"");
}
same(null, ur_ops_leak([], ['Description' => 'At 2,050 m, 12 km from the bus stand. Built in 1998. Rooms from ₹1,750.']), 'heights, distances, years and prices are not long numbers');

group('Prices: the floor and the cap, in words');
same(null, ur_ops_price_problem('weekday', 100000, 90000, 120000), '₹1,000 for a ₹900 owner price and ₹1,200 regular: allowed');
same(null, ur_ops_price_problem('weekday', 97900, 90000, 120000), '₹979 is the lowest that keeps 8% (979 × 92 ≥ 900 × 100)');
$p = (string) ur_ops_price_problem('weekday', 97800, 90000, 120000);
ok(str_contains($p, 'less than 8%') && str_contains($p, 'lowest price allowed is ₹979'), '₹978 is refused and the sentence gives the lowest price allowed', $p);
$p = (string) ur_ops_price_problem('weekend', 120100, 90000, 120000);
ok(str_contains($p, 'weekend') && str_contains($p, 'above the owner’s regular price ₹1,200'), '₹1,201 is refused: above the owner’s regular price', $p);
same(null, ur_ops_price_problem('weekday', 120000, 90000, 120000), 'exactly the regular price is allowed');

group('Small things');
same(['12 min', '5 h 20 min', '5 h', '1 day', '2 days 3 h', '0 min'], array_map('ur_ops_span', [12 * 60 + 59, 5 * 3600 + 20 * 60, 5 * 3600, 86400, 2 * 86400 + 3 * 3600 + 59, -5]), 'a length of time in words');
same(['20 Nov 2026', '', '24 Dec 2026, 09:05'], [ur_ops_date('2026-11-20'), ur_ops_date(null), ur_ops_when('2026-12-24 09:05:00')], 'dates in words');
same('2027-02-02', ur_ops_card_night('2026-12-24 12:00:00'), 'the night the public cards price: the first Tuesday anyone can book');
$deny = (string) file_get_contents(WEB . '/public_html/assets/stays/.htaccess');
ok(str_contains($deny, 'RewriteRule !\.jpg$ - [F]') && str_contains($deny, 'Require all denied') && str_contains($deny, 'php_flag engine off') && str_contains($deny, '-ExecCGI'),
    'the photo folder has a deny file: nothing but a .jpg is served, nothing runs');
$src = '';
foreach (array_merge([WEB . '/private_lib/ops.php', WEB . '/public_html/ops.php'], glob(WEB . '/private_lib/ops/*.php')) as $f) {
    $src .= file_get_contents($f);
}
ok(!preg_match('/->(query|exec)\([^)]*\$(_POST|_GET|id|do)\b/', $src) && !preg_match('/\$_(GET|POST|FILES|SERVER|COOKIE)[^;\n]*\.\s*[\'"][^\'"]*\b(SELECT|INSERT|UPDATE|DELETE)\b/i', $src), 'no request value is ever joined into SQL text');
ok(!preg_match('/<script(?![^>]*\bsrc=)/i', $src) && !preg_match('#(src|href)="https?://#i', $src), 'the panel prints no inline script and loads nothing from another site');
ok(!preg_match('/error_log\([^;]*(getMessage|\$_(POST|GET|SERVER)|\$(v|r|stay|owner|to|email|name)\b)/', $src), 'nothing the panel logs is built from a message, a request or a row');

group('Photos: everything checked before the picture is opened');
$good = png(40, 30);
same([40, 30, IMAGETYPE_PNG], ur_ops_photo_check(upload_entry($good), 0), 'a real PNG passes, with its size and kind read from the bytes');
$say = fn(array $file, int $have = 0): string => is_string($x = ur_ops_photo_check($file, $have)) ? $x : 'accepted';
ok(str_contains($say([]), 'Choose one photo') && str_contains($say(['error' => UPLOAD_ERR_NO_FILE, 'tmp_name' => '']), 'Choose one photo'), 'no file: asked to choose one');
ok(str_contains($say(['error' => [0, 0], 'tmp_name' => ['a', 'b']]), 'Choose one photo'), 'several files in one field: refused');
ok(str_contains($say(upload_entry("<?php echo 'x'; ?>\n")), 'Only JPEG, PNG or WebP'), 'PHP source named photo.jpg, sent as image/jpeg: refused by its bytes');
ok(str_contains($say(upload_entry("GIF89a\x01\0\x01\0\0\0\0;<?php phpinfo();")), 'Only JPEG, PNG or WebP'), 'a GIF with code after it: refused');
ok(str_contains($say(upload_entry('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), 'Only JPEG, PNG or WebP'), 'an SVG: refused');
ok(str_contains($say(upload_entry("\xFF\xD8\xFF\xE0" . str_repeat('x', 200))), 'could not be read'), 'JPEG at the start and rubbish after: refused as damaged');
ok(str_contains($say(upload_entry($good, ['size' => UR_OPS_PHOTO_BYTES + 1])), 'too big') && $say(upload_entry($good, ['size' => UR_OPS_PHOTO_BYTES])) === 'accepted', 'one byte over 8 MB: refused; exactly 8 MB: accepted');
ok(str_contains($say(['error' => UPLOAD_ERR_INI_SIZE, 'tmp_name' => '']), 'bigger than this server accepts'), 'over the server\'s own upload limit: said so');
ok(str_contains($say(['error' => UPLOAD_ERR_PARTIAL, 'tmp_name' => '']), 'did not finish'), 'a broken-off upload: said so');
ok(str_contains($say(upload_entry(png(12001, 1))), '12001 × 1 pixels') && str_contains($say(upload_entry(png(1, 12001))), '1 × 12001 pixels') && $say(upload_entry(png(12000, 1))) === 'accepted',
    '12001 pixels on either side: refused before decoding; 12000: accepted');
ok(str_contains($say(upload_entry($good), UR_OPS_PHOTO_MAX), 'already has 30 photos') && $say(upload_entry($good), UR_OPS_PHOTO_MAX - 1) === 'accepted', 'the 31st photo of a stay: refused');
$GD = ur_ops_photo_gd();
echo '  note  this PHP has ' . ($GD ? 'GD: real photos are re-encoded below' : 'NO GD: the re-encoding itself cannot run here; uploads must be refused') . "\n";

if (!getenv('UR_TEST_DB')) {
    echo "\n(skipped: everything that needs the database. Set UR_TEST_DB to run it.)\n";
    finish();
}

// ---------------------------------------------------------------------------------------------
parse_str(str_replace(';', '&', (string) getenv('UR_TEST_DB')), $dbc);
$dbc += ['host' => '127.0.0.1', 'port' => '3306', 'name' => '', 'user' => '', 'pass' => ''];
group('Real database: setup');
if (!str_contains($dbc['name'], 'test')) {
    ok(false, 'UR_TEST_DB names a database with "test" in its name (this run empties tables)', $dbc['name']);
    finish();
}
$PASS = 'correct horse battery staple';
$base = ['secret' => 'ops-test-secret-0123456789abcdef', 'mail' => ['transport' => 'file'], 'db' => $dbc];
$root = new_root($base + ['ops' => ['user' => 'adi', 'pass_hash' => password_hash($PASS, PASSWORD_DEFAULT)]]);
$pdo  = ur_db(ur_config());
$wipe = function () use ($pdo): void {
    foreach (['stay_photos', 'stay_blocks', 'stay_rates', 'stay_rooms', 'stay_private', 'stays', 'vendor_users'] as $t) {
        $pdo->exec('DELETE FROM ' . $t);
    }
    $pdo->exec("DELETE FROM vendors WHERE vehicle_state = 'ZZ'");
    foreach (['notices', 'team_events', 'team_users'] as $t) {
        $pdo->exec('DELETE FROM ' . $t);
    }
};
$wipe();
$photoDir = ur_ops_photo_dir();
$before   = glob($photoDir . '/*') ?: [];
register_shutdown_function(function () use ($wipe, $photoDir, $before): void { // leave the database and the photo folder as they were found
    $wipe();
    array_map('unlink', array_diff(glob($photoDir . '/*') ?: [], $before));
});
$NOW   = ur_stays_now();
$TODAY = substr($NOW, 0, 10);
// $ago(3) is three hours ago, $ago(-5) is in five hours. Half a minute further out, so that a page drawn a few seconds later still says "3 h" and "5 h".
$ago   = fn(int $hours): string => date('Y-m-d H:i:s', time() - $hours * 3600 - ($hours > 0 ? 30 : -30));
$ins   = function (string $table, array $row) use ($pdo): int {
    $pdo->prepare('INSERT INTO ' . $table . ' (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    return (int) $pdo->lastInsertId();
};
$one = function (string $sql, array $args = []) use ($pdo) {
    $q = $pdo->prepare($sql);
    $q->execute($args);
    return $q->fetch();
};
$val = fn(string $sql, array $args = []) => array_values($one($sql, $args) ?: [null])[0];
$vendor = fn(array $over = []): int => $ins('vendors', $over + [
    'name' => 'Vexmoor Hospitality', 'kind' => 'hostel', 'region' => 'Himachal', 'town' => 'Manali', 'contact_name' => 'Farrukh Nomansland',
    'whatsapp' => '+919812300088', 'email' => 'farrukh@example.test', 'rooms_count' => 6, 'address_line' => '14 Plumtree Lane', 'district' => 'Kullu',
    'state' => 'Himachal Pradesh', 'pincode' => '175131', 'gstin' => '02ABCDE1234F1Z5', 'vehicle_state' => 'ZZ', 'account_status' => 'pending', 'checks' => implode(',', array_keys(UR_OPS_CHECKS)),
    'terms_version' => 'p1', 'terms_accepted_at' => $NOW,
]);
$loginRow = fn(int $vendorId, string $email, bool $confirmed): int => $ins('vendor_users', ['vendor_id' => $vendorId, 'email' => $email, 'password_hash' => 'x',
    'email_verified_at' => $confirmed ? $NOW : null, 'created_at' => $NOW]);
$stayRow = function (int $vendorId, array $over = []) use ($ins, $pdo, $NOW): int {
    $id = $ins('stays', $over + ['vendor_id' => $vendorId, 'code' => 'T' . bin2hex(random_bytes(4)), 'kind' => 'hostel', 'created_at' => $NOW]);
    $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([ur_stay_code($id), $id]);
    return $id;
};
$roomRow = fn(int $stayId, array $over = []): int => $ins('stay_rooms', $over + ['stay_id' => $stayId, 'name' => 'Deluxe Suite', 'unit' => 'room_night', 'max_guests' => 2, 'units_total' => 4, 'created_at' => $NOW]);
$rateRow = fn(int $roomId, array $over = []): int => $ins('stay_rates', $over + ['room_id' => $roomId, 'valid_from' => $TODAY, 'regular_paise' => 120000, 'net_paise' => 90000,
    'sell_paise' => 100000, 'status' => 'pending', 'created_at' => $ago(8)]);
$photoRow = function (int $stayId, array $over = []) use ($ins, $NOW): int {
    return $ins('stay_photos', $over + ['stay_id' => $stayId, 'file' => bin2hex(random_bytes(12)) . '.jpg', 'width' => 1600, 'height' => 1067, 'alt_text' => 'A double room', 'created_at' => $NOW]);
};
$public = fn(): array => ur_stays_public($pdo, ur_stays_now());
$s      = start_routed($root);
$mails  = fn(): array => outbox($root);

/* The demo for the screenshots: a bit of everything, served until the caller closes our input. */
if (in_array('--serve', $argv, true)) {
    $v1 = $vendor(['name' => 'Pinewood Homestay', 'kind' => 'homestay', 'contact_name' => 'Zubeida Testwala']);
    $loginRow($v1, 'zubeida@example.test', true);
    $v2 = $vendor(['name' => 'Backpacker Den ' . HOSTILE, 'contact_name' => 'Tariq Nowhere', 'whatsapp' => '+919812300055']);
    $loginRow($v2, 'tariq@example.test', false);
    $v3 = $vendor(['account_status' => 'approved', 'red_flags' => 'Asked for cash once', 'notes' => "Met in November.\nDog on the roof."]);
    $loginRow($v3, 'farrukh@example.test', true);
    $a = $stayRow($v3, ['public_title' => 'Hillside hostel, Old Manali', 'area_label' => 'Old Manali', 'region' => 'Himachal', 'state' => 'Himachal Pradesh',
        'description' => 'A quiet hostel above the river, with a common room that looks at the valley.', 'nearby' => 'About 10 minutes on foot to the market.',
        'house_rules' => 'Quiet after 10 PM.', 'amenities' => 'wifi,hot_water,common_room,view', 'meal_plan' => 'CP', 'checkin_time' => '13:00', 'checkout_time' => '11:00',
        'status' => 'live', 'verified_on' => date('Y-m-d', strtotime('-20 days'))]);
    $ins('stay_private', ['stay_id' => $a, 'property_name' => 'Zarkonia Heights Lodge', 'address' => '14 Plumtree Lane, Manali, Kullu', 'pincode' => '175131', 'lat' => '32.254321',
        'lng' => '77.188765', 'maps_url' => 'https://maps.example/zarkonia', 'contact_name' => 'Quillon Vexmoor', 'contact_phone' => '+919812300077',
        'directions' => 'Past the blue gate, up the stone steps.', 'verified_by' => 'Adi', 'verify_note' => 'Clean. Hot water worked. Owner lives on site.']);
    $double = $roomRow($a, ['public_name' => 'Double room', 'status' => 'live']);
    $dorm   = $roomRow($a, ['name' => 'Bunk Hall ' . HOSTILE, 'public_name' => 'Bed in a 6-bed dorm', 'unit' => 'bed_night', 'max_guests' => 1, 'units_total' => 6, 'bathroom' => 'shared', 'status' => 'live']);
    $attic  = $roomRow($a, ['name' => 'Attic with balcony', 'status' => 'proposed']);
    $rateRow($double, ['status' => 'approved', 'decided_at' => $ago(30), 'created_at' => $ago(50)]);
    $rateRow($double, ['valid_from' => date('Y-m-d', strtotime('+90 days')), 'regular_paise' => 150000, 'net_paise' => 117000, 'sell_paise' => 130000,
        'weekend_regular_paise' => 180000, 'weekend_net_paise' => 139500, 'weekend_sell_paise' => 155000, 'created_at' => $ago(43)]);
    $rateRow($dorm, ['regular_paise' => 60000, 'net_paise' => 45000, 'sell_paise' => 50000, 'created_at' => $ago(51)]);
    $rateRow($attic, ['regular_paise' => 200000, 'net_paise' => 171000, 'sell_paise' => 190000, 'created_at' => $ago(7)]);
    $jpg = (string) getenv('UR_OPS_DEMO_JPG'); // a JPEG to stand in for visit photos (this PHP may not be able to make one)
    foreach (is_file($jpg) ? ['A double room with a window on the valley', 'The common room'] : [] as $i => $alt) {
        $name = bin2hex(random_bytes(12)) . '.jpg';
        copy($jpg, $photoDir . '/' . $name);
        [$w, $h] = getimagesize($jpg);
        $photoRow($a, ['file' => $name, 'alt_text' => $alt, 'width' => $w, 'height' => $h, 'sort' => $i, 'room_id' => $i ? null : $double, 'taken_on' => date('Y-m-d', strtotime('-20 days'))]);
    }
    $b = $stayRow($v3, ['public_title' => 'Orchard cottage, Naggar', 'area_label' => 'Naggar', 'region' => 'Himachal', 'status' => 'live', 'verified_on' => date('Y-m-d', strtotime('-11 months'))]);
    $c = $stayRow($v3, ['public_title' => 'Lakeside camp', 'area_label' => 'Prashar', 'region' => 'Himachal', 'status' => 'paused', 'verified_on' => date('Y-m-d', strtotime('-13 months'))]);
    $d = $stayRow($v3, ['region' => 'Himachal']);
    $ins('stay_private', ['stay_id' => $d, 'property_name' => 'Vexmoor Annex']);
    echo 'READY base=' . $s['base'] . ' user=adi pass=' . rawurlencode($PASS) . ' stay=' . $a . ' draft=' . $d . ' owner=' . $v1 . "\n";
    fgets(STDIN);
    exit(0);
}

// ---------------------------------------------------------------------------------------------
group('Logged out: every page sends you to the login, and nothing changes');
$v0 = $vendor();
$loginRow($v0, 'farrukh@example.test', true);
$anon = client($s);
foreach (['/ops/', '/ops/owners/', '/ops/owner/?id=' . $v0, '/ops/stays/', '/ops/stay/?id=1', '/ops/prices/', '/ops/add/', '/ops/rooms/', '/ops/team/', '/ops/notices/', '/ops/logout/', '/ops/no-such-page/'] as $path) {
    $r = $anon->get($path);
    same([303, '/ops/login/'], [$r['status'], $r['headers']['location'] ?? ''], "GET $path");
}
$anon->get('/ops/login/'); // a session and a real token, but no login
foreach (['/ops/owner/?id=' . $v0 => ['do' => 'approve'], '/ops/stay/?id=1' => ['do' => 'status', 'status' => 'live'], '/ops/prices/' => ['do' => 'approve', 'rate' => 1], '/ops/logout/' => []] as $path => $form) {
    $r = $anon->post($path, $form);
    same([303, '/ops/login/'], [$r['status'], $r['headers']['location'] ?? ''], "POST $path with a valid token but no login");
}
same('pending', $val('SELECT account_status FROM vendors WHERE id = ?', [$v0]), '... and the owner was not approved by it');
$r = $anon->get('/ops/login/');
ok($r['status'] === 200 && str_contains($r['headers']['cache-control'] ?? '', 'no-store') && str_contains($r['headers']['x-robots-tag'] ?? '', 'noindex') && str_contains($r['body'], '<meta name="robots" content="noindex">'),
    'the login page: 200, never stored, never indexed');
ok(str_contains($r['body'], 'autocomplete="current-password"') && !str_contains($r['body'], 'Overview'), 'it has the password field and shows no panel links');

group('Login');
$c = client($s);
$r = $c->login('adi', 'wrong password');
ok($r['status'] === 401 && alert_text($r) === 'Wrong user name or password.', 'a wrong password: 401 and one plain sentence', alert_text($r));
$r = $c->login('someone', $PASS);
ok($r['status'] === 401 && alert_text($r) === 'Wrong user name or password.', 'a wrong user name with the right password: the same answer');
$r = $c->post('/ops/login/', ['user' => ['adi'], 'pass' => ['x' => $PASS]]);
same(401, $r['status'], 'arrays instead of text: refused, no error');
$c->get('/ops/login/');
$r = $c->post('/ops/login/', ['user' => 'adi', 'pass' => $PASS, 'csrf' => str_repeat('0', 64)]);
same(403, $r['status'], 'the right password with a wrong token: 403');
$r = $c->post('/ops/login/', ['user' => 'adi', 'pass' => $PASS], ['origin' => 'https://evil.example']);
same(403, $r['status'], 'the right password sent from another site: 403');
same([303, '/ops/login/'], [($x = $c->get('/ops/'))['status'], $x['headers']['location'] ?? ''], '... and none of that logged anyone in');
reset_rate($root);
$codes = [];
for ($i = 0; $i < UR_AUTH_TRIES; $i++) {
    $codes[] = $c->login('adi', 'guess ' . $i)['status'];
}
same(array_fill(0, UR_AUTH_TRIES, 401), $codes, UR_AUTH_TRIES . ' wrong guesses are each answered 401');
$r = $c->login('adi', $PASS);
ok($r['status'] === 429 && str_contains(alert_text($r), 'Too many tries') && ($r['headers']['retry-after'] ?? '') === '600', 'the next try is 429 even with the right password', alert_text($r));
same(303, $c->get('/ops/')['status'], '... and it did not log in');
reset_rate($root);
$old = $c->jar;
$r   = $c->login('adi', $PASS);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/ops/' && $c->jar !== $old, 'the right user and password: sent to the work list, with a new session');
$r = $c->get('/ops/');
ok($r['status'] === 200 && str_contains($r['body'], '<h1>Overview</h1>') && str_contains($r['headers']['cache-control'] ?? '', 'no-store'), 'the work list opens, and is never stored');
same([303, '/ops/'], [($x = $c->get('/ops/login/'))['status'], $x['headers']['location'] ?? ''], 'the login page sends a logged-in founder on');
same(404, $c->get('/ops/no-such-page/')['status'], 'a page that does not exist: 404');
same(404, $c->get('/ops/owner/?id=999999')['status'], 'an owner that does not exist: 404');
same(404, $c->get('/ops/stay/?id=999999')['status'], 'a stay that does not exist: 404');

$noHash  = new_root($base + ['ops' => ['user' => 'adi', 'pass_hash' => '']]);
$s2      = start_routed($noHash);
$nobody  = client($s2);
$r       = $nobody->login('adi', '');
$r2      = $nobody->login('adi', $PASS);
ok($r['status'] === 401 && $r2['status'] === 401 && $nobody->get('/ops/')['status'] === 303, 'no password hash in config.php: nobody gets in, with an empty password or any other');
stop_server($s2);
use_root($root);

group('A change needs a POST from this panel with this session\'s token');
$vx = $vendor(['name' => 'Second Owner']);
$loginRow($vx, 'second@example.test', true);
$sx = $stayRow($vx, ['region' => 'Himachal']);
$rx = $rateRow($roomRow($sx));
$targets = [
    '/ops/owner/?id=' . $vx => ['do' => 'approve'],
    '/ops/owner/?id=' . $vx . '&x=1' => ['do' => 'save', 'pipeline' => 'called', 'red_flags' => 'x', 'notes' => 'x'],
    '/ops/stay/?id=' . $sx => ['do' => 'public', 'public_title' => 'Changed', 'kind' => 'hotel', 'meal_plan' => 'EP'],
    '/ops/stay/?id=' . $sx . '&x=1' => ['do' => 'status', 'status' => 'paused'],
    '/ops/owner/?id=' . $vx . '&x=2' => ['do' => 'checks', 'checks' => ''],
    '/ops/owner/?id=' . $vx . '&x=3' => ['do' => 'decline'],
    '/ops/add/' => ['do' => 'add', 'name' => 'Forged', 'kind' => 'hotel', 'state' => 'Sikkim'],
    '/ops/prices/' => ['do' => 'approve', 'rate' => $rx],
    '/ops/prices/?x=1' => ['do' => 'decline', 'rate' => $rx],
    '/ops/logout/' => [],
];
$state = fn(): array => [$val('SELECT CONCAT(account_status, pipeline, checks, (SELECT COUNT(*) FROM vendors)) FROM vendors WHERE id = ?', [$vx]), $val('SELECT CONCAT(public_title, status) FROM stays WHERE id = ?', [$sx]),
    $val('SELECT status FROM stay_rates WHERE id = ?', [$rx]), count($mails())];
$was = $state();
foreach ($targets as $path => $form) {
    $c->get('/ops/');
    $codes = [
        $c->post($path, $form, ['form' => $form])['status'],                                  // no token at all
        $c->post($path, $form, ['form' => $form + ['csrf' => str_repeat('a', 64)]])['status'], // a made-up token
        $c->post($path, $form, ['form' => $form + ['csrf' => $anon->csrf]])['status'],         // another session's token
        $c->post($path, $form, ['origin' => 'https://evil.example'])['status'],                // our token, from another site
        $c->post($path, $form, ['origin' => false])['status'],                                 // our token, no Origin and no Referer
        $c->send('GET', $path . (str_contains($path, '?') ? '&' : '?') . http_build_query($form + ['csrf' => $c->csrf]))['status'], // the same thing as a GET
    ];
    ok(array_slice($codes, 0, 5) === [403, 403, 403, 403, 403] && in_array($codes[5], [200, 303], true), "POST $path: refused 5 ways, and as a GET it does nothing", $codes);
}
same($was, $state(), '... the owner, the stay, the price and the outbox are exactly as before');
same(200, $c->get('/ops/')['status'], '... and the founder is still logged in (GET /ops/logout/ does not log out)');

// ---------------------------------------------------------------------------------------------
group('Owners: approve');
$v1 = $vendor(['name' => 'Zarkonia Heights Lodge', 'contact_name' => 'Quillon Vexmoor', 'whatsapp' => '+919812300077', 'email' => 'quillon@example.test', 'town' => 'Manali']);
$u1 = $loginRow($v1, 'quillon@example.test', false);
$r  = $c->get('/ops/owner/?id=' . $v1);
ok($r['status'] === 200 && str_contains($r['body'], 'Email not confirmed yet') && !str_contains($r['body'], 'value="approve"'), 'an owner who has not confirmed their email: said so, and no approve button');
foreach (['Zarkonia Heights Lodge', 'Quillon Vexmoor', '+919812300077', 'quillon@example.test', '14 Plumtree Lane', 'Kullu', 'Himachal Pradesh', '175131', '02ABCDE1234F1Z5', 'Version p1'] as $given) {
    ok(str_contains($r['body'], e($given)), "the owner page shows what was given at sign-up: $given");
}
$r = $c->post('/ops/owner/?id=' . $v1, ['do' => 'approve']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'has not confirmed their email'), 'approving anyway is refused with the reason', alert_text($r));
same(['pending', 0], [$val('SELECT account_status FROM vendors WHERE id = ?', [$v1]), (int) $val('SELECT COUNT(*) FROM stays WHERE vendor_id = ?', [$v1])], '... the account is still waiting and has no stay');
$pdo->prepare('UPDATE vendor_users SET email_verified_at = ? WHERE id = ?')->execute([$NOW, $u1]);
$sent = count($mails());
$r    = $c->post('/ops/owner/?id=' . $v1, ['do' => 'approve']);
same([303, '/ops/owner/?id=' . $v1], [$r['status'], $r['headers']['location'] ?? ''], 'with the email confirmed, approve goes through');
$st = $pdo->query('SELECT * FROM stays WHERE vendor_id = ' . $v1)->fetchAll();
same(1, count($st), 'exactly one stay was created');
$st = $st[0] ?? ['id' => 0];
same(['draft', ur_stay_code((int) $st['id']), 'hostel', 'Himachal', 'Himachal Pradesh', '', null], [$st['status'] ?? null, $st['code'] ?? null, $st['kind'] ?? null, $st['region'] ?? null, $st['state'] ?? null, $st['public_title'] ?? null, $st['verified_on'] ?? null],
    'a draft, with its code, the owner\'s kind, region and state, no title and no visit');
same(['stay_id' => (int) $st['id'], 'property_name' => 'Zarkonia Heights Lodge', 'address' => '14 Plumtree Lane, Manali, Kullu', 'pincode' => '175131', 'lat' => null, 'lng' => null, 'maps_url' => null,
    'contact_name' => 'Quillon Vexmoor', 'contact_phone' => '+919812300077', 'directions' => null, 'verified_by' => null, 'verify_note' => null],
    $one('SELECT * FROM stay_private WHERE stay_id = ?', [$st['id']]), 'its hidden facts are copied from the sign-up');
same('approved', $val('SELECT account_status FROM vendors WHERE id = ?', [$v1]), 'the account is approved');
$mail = $mails()[$sent] ?? '';
ok(count($mails()) === $sent + 1 && str_contains($mail, 'To: quillon@example.test') && str_contains($mail, 'Subject: Your Unraveled Road partner account is approved') && str_contains($mail, 'add your rooms and the price'), 'one email went to the owner: they can now add rooms and prices', $mail);
ok(str_contains($c->get('/ops/owner/?id=' . $v1)['body'], 'The owner was emailed.'), 'the founder is told the email went out');
$r = $c->post('/ops/owner/?id=' . $v1, ['do' => 'approve']);
ok($r['status'] === 422 && (int) $val('SELECT COUNT(*) FROM stays WHERE vendor_id = ?', [$v1]) === 1 && count($mails()) === $sent + 1, 'approving a second time: refused, still one stay, no second email', alert_text($r));
$r = $c->post('/ops/owner/?id=' . $vx, ['do' => 'approve']);
ok($r['status'] === 303 && (int) $val('SELECT COUNT(*) FROM stays WHERE vendor_id = ?', [$vx]) === 1, 'an owner who already has a stay gets no second one');
$vc = $vendor(['name' => 'A Cab Firm', 'kind' => 'cab', 'state' => null, 'address_line' => null, 'town' => null, 'district' => null]);
$loginRow($vc, 'cab@example.test', true);
$c->post('/ops/owner/?id=' . $vc, ['do' => 'approve']);
same(['homestay', '', null], array_values($one('SELECT s.kind, s.state, p.address FROM stays s JOIN stay_private p ON p.stay_id = s.id WHERE s.vendor_id = ?', [$vc]) ?: []), 'a kind that is not a kind of stay becomes "homestay"; missing answers stay empty');
$vn = $vendor(['name' => 'No Login', 'account_status' => 'none']);
ok(($r = $c->get('/ops/owner/?id=' . $vn))['status'] === 200 && str_contains($r['body'], 'Send the invitation') && !str_contains($r['body'], 'value="approve"'), 'a hotel that has not joined can be invited, not approved');
same(422, $c->post('/ops/owner/?id=' . $vn, ['do' => 'approve'])['status'], '... and approving it anyway is refused');
same(404, $c->get('/ops/owner/?id=' . $vendor(['name' => 'Our Cab', 'kind' => 'cab', 'account_status' => 'none']))['status'], 'a cab firm of ours is not a hotel');

group('Hotels: verify, decline, open again');
$vv = $vendor(['name' => 'Verify Me', 'whatsapp' => '+919812300123', 'email' => 'verify@example.test', 'gstin' => null, 'checks' => '']);
$loginRow($vv, 'verify@example.test', true);
$own = '/ops/owner/?id=' . $vv;
$r   = $c->get($own);
ok(str_contains($r['body'], 'Verified 0 of 4') && !str_contains($r['body'], 'value="approve"') && !str_contains($r['body'], 'is on another record'), 'nothing verified: no approve button');
$c->post($own, ['do' => 'checks', 'checks' => ['call', 'place', 'papers', 'bribe']]);
same('call,place,papers', $val('SELECT checks FROM vendors WHERE id = ?', [$vv]), 'three checks saved; a check that is not on the list is dropped');
$r = $c->post($own, ['do' => 'approve']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'Verify the hotel first') && $val('SELECT account_status FROM vendors WHERE id = ?', [$vv]) === 'pending', 'approving with one check left is refused, and says which', alert_text($r));
$c->post($own, ['do' => 'checks', 'checks' => array_keys(UR_OPS_CHECKS)]);
ok(str_contains($c->get($own)['body'], 'value="approve"'), 'all four: the approve button is there');
$sent = count($mails());
$r    = $c->post($own, ['do' => 'decline', 'reason' => 'We have enough hotels in your town']);
ok($r['status'] === 303 && $val('SELECT account_status FROM vendors WHERE id = ?', [$vv]) === 'declined' && str_contains($mails()[$sent] ?? '', 'We have enough hotels in your town.'), 'declined, and the owner is emailed the sentence', $mails()[$sent] ?? '');
same([422, 422], [$c->post($own, ['do' => 'decline'])['status'], $c->post($own, ['do' => 'approve'])['status']], 'a declined one cannot be declined again or approved');
same([303, 'pending', 422], [$c->post($own, ['do' => 'reopen'])['status'], $val('SELECT account_status FROM vendors WHERE id = ?', [$vv]), $c->post($own, ['do' => 'reopen'])['status']], 'opened again: waiting; once only');
same(422, $c->post($own, ['do' => 'details', 'name' => 'Renamed', 'kind' => 'hotel', 'state' => 'Sikkim'])['status'], 'what an owner gave at sign-up cannot be rewritten');
same('Verify Me', $val('SELECT name FROM vendors WHERE id = ?', [$vv]), '... and is not');
$c->post($own, ['do' => 'log', 'event_kind' => 'call', 'event_note' => "Spoke for ten minutes.\n" . HOSTILE]);
same([422, 422], [$c->post($own, ['do' => 'log', 'event_kind' => 'system', 'event_note' => 'x'])['status'], $c->post($own, ['do' => 'log', 'event_kind' => 'call', 'event_note' => ''])['status']], 'a made-up system line and an empty note are refused');
$r = $c->get($own);
$t = plain($r['body']);
ok(str_contains($t, 'Spoke for ten minutes.') && str_contains($t, 'Told them: We have enough hotels') && str_contains($t, 'Application opened again.') && str_contains($t, 'Verified: Spoke to them'), 'the history holds the call, the checks and the decisions');
ok(!str_contains($r['body'], '<script>alert'), 'markup in a note is shown as text');
same(422, $c->post($own, ['do' => 'save', 'pipeline' => 'called', 'follow_up_on' => '2027-02-30'])['status'], 'a follow-up day that does not exist is refused');
$c->post($own, ['do' => 'save', 'pipeline' => 'called', 'follow_up_on' => $TODAY]);
ok(preg_match('#aria-labelledby="w-follow">(.*?)</section>#s', $c->get('/ops/')['body'], $m) === 1 && str_contains($m[1], 'Verify Me'), 'due today: it is on the work list');
$twin = $vendor(['name' => 'Same Phone', 'whatsapp' => '+919812300123', 'email' => null, 'gstin' => null, 'account_status' => 'none']);
ok(str_contains($c->get($own)['body'], 'is on another record') && str_contains($c->get($own)['body'], 'Same Phone'), 'the same phone on two records is pointed out');

group('Hotels: add, invite, search');
$add = ['name' => 'Quiet Orchard', 'kind' => 'homestay', 'town' => 'Yuksom', 'state' => 'Sikkim', 'contact_name' => 'Pema Nowhere', 'whatsapp' => '98123 00456', 'email' => 'Pema@Example.test'];
foreach ([['name' => ''], ['kind' => 'cab'], ['state' => 'Atlantis'], ['whatsapp' => '12345'], ['email' => '"a b"@example.test'], ['email' => '']] as $bad) {
    same(422, $c->post('/ops/add/', ['do' => 'invite'] + $bad + $add)['status'], 'refused: ' . json_encode($bad));
}
same(0, (int) $val("SELECT COUNT(*) FROM vendors WHERE name = 'Quiet Orchard'"), '... and nothing was saved');
$sent = count($mails());
$r    = $c->post('/ops/add/', ['do' => 'invite'] + $add);
$q1   = (int) $val("SELECT id FROM vendors WHERE name = 'Quiet Orchard'");
$pdo->exec("UPDATE vendors SET vehicle_state = 'ZZ' WHERE id = " . $q1);
$mail = $mails()[$sent] ?? '';
preg_match('#/partners/\?invite=([0-9a-f]{32})#', $mail, $m);
$tok  = $m[1] ?? '';
$row  = $one('SELECT * FROM vendors WHERE id = ?', [$q1]);
ok($r['status'] === 303 && str_contains($mail, 'To: pema@example.test') && $row['invite_token_hash'] === hash('sha256', $tok) && $row['account_status'] === 'none' && $row['whatsapp'] === '+919812300456', 'added and emailed a private link; the table holds only its hash', $mail);
ok(strtotime($row['invite_expires_at']) - time() > 13 * 86400 && ur_partner_invite($pdo, $tok, $NOW) !== null && ur_partner_invite($pdo, $tok, date('Y-m-d H:i:s', strtotime('+15 days'))) === null, 'it works for 14 days');
$own = '/ops/owner/?id=' . $q1;
ok(!str_contains($c->get($own)['body'], $tok), 'the link is not shown in the panel');
$c->post($own, ['do' => 'invite']);
ok(ur_partner_invite($pdo, $tok, $NOW) === null && count($mails()) === $sent + 2, 'sending a new one ends the one before');
preg_match('#invite=([0-9a-f]{32})#', $mails()[$sent + 1] ?? '', $m);
$tok = $m[1] ?? '';
$c->post($own, ['do' => 'details'] + $add);
ok(ur_partner_invite($pdo, $tok, $NOW) !== null, 'saving the details with the same email keeps the link');
$c->post($own, ['do' => 'details', 'email' => 'other@example.test'] + $add);
ok(ur_partner_invite($pdo, $tok, $NOW) === null, 'a changed email ends it');
$c->post($own, ['do' => 'invite']);
same([303, null, 422], [$c->post($own, ['do' => 'uninvite'])['status'], $val('SELECT invite_token_hash FROM vendors WHERE id = ?', [$q1]), $c->post($own, ['do' => 'uninvite'])['status']], 'withdrawn, once');
$sent = count($mails());
$c->post($own, ['do' => 'invite']);
$c->post('/ops/owner/?id=' . $vv, ['do' => 'invite']);
same($sent + 1, count($mails()), 'a hotel that has applied already is not invited');
$list = fn(string $query): string => preg_match('#<table class="dash-table"(.*?)</table>#s', $c->get('/ops/owners/' . $query)['body'], $m) ? plain($m[1]) : '';
ok(str_contains($list('?stage=invited'), 'Quiet Orchard') && !str_contains($list('?stage=invited'), 'Verify Me') && str_contains($list('?stage=pending'), 'Verify Me'), 'each stage lists its own');
ok(str_contains($list('?q=yuksom'), 'Quiet Orchard') && str_contains($list('?q=9812300456'), 'Quiet Orchard') && !str_contains($list('?q=yuksom'), 'Verify Me'), 'found by town and by phone');
same(['', 200], [$list('?q=%25'), $c->get('/ops/owners/?q[]=x&stage[]=y')['status']], 'a % is a character, not "anything"; lists instead of text are ignored');
ok(!str_contains($list(''), 'Our Cab'), 'cabs and guides are not in the list');

group('Owners: our own notes');
$r = $c->post('/ops/owner/?id=' . $v1, ['do' => 'save', 'pipeline' => 'contracted', 'red_flags' => 'Asked for cash', 'notes' => "Met in November.\nDog on the roof."]);
same([303, ['pipeline' => 'contracted', 'red_flags' => 'Asked for cash', 'notes' => "Met in November.\nDog on the roof."]], [$r['status'], $one('SELECT pipeline, red_flags, notes FROM vendors WHERE id = ?', [$v1])], 'pipeline, red flags and notes are saved');
$r = $c->post('/ops/owner/?id=' . $v1, ['do' => 'save', 'pipeline' => 'bribed', 'red_flags' => '', 'notes' => 'Typed with care']);
ok($r['status'] === 422 && str_contains($r['body'], 'Typed with care') && $val('SELECT pipeline FROM vendors WHERE id = ?', [$v1]) === 'contracted', 'a stage that is not on the list is refused, and what was typed is still in the form');
$r = $c->post('/ops/owner/?id=' . $v1, ['do' => 'save', 'pipeline' => 'called', 'red_flags' => str_repeat('x', 301), 'notes' => '']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'at most 300 characters'), 'red flags over 300 characters: refused with the limit');

group('Owners: suspend');
$liveStay  = $stayRow($v1, ['status' => 'live', 'verified_on' => $TODAY, 'public_title' => 'x']);
$pausedOne = $stayRow($v1, ['status' => 'paused']);
$other     = $stayRow($vx, ['status' => 'live', 'verified_on' => $TODAY, 'public_title' => 'y']);
$sent      = count($mails());
$r         = $c->post('/ops/owner/?id=' . $v1, ['do' => 'suspend']);
same(303, $r['status'], 'suspend goes through');
same(['suspended', 'paused', 'paused', 'draft', 'live'], [$val('SELECT account_status FROM vendors WHERE id = ?', [$v1]), $val('SELECT status FROM stays WHERE id = ?', [$liveStay]),
    $val('SELECT status FROM stays WHERE id = ?', [$pausedOne]), $val('SELECT status FROM stays WHERE id = ?', [$st['id']]), $val('SELECT status FROM stays WHERE id = ?', [$other])],
    'the account is suspended; its live stay is paused; its draft stays a draft; another owner\'s live stay is untouched');
$mail = $mails()[$sent] ?? '';
ok(count($mails()) === $sent + 1 && str_contains($mail, 'To: quillon@example.test') && str_contains($mail, 'Subject: Your Unraveled Road partner account is on hold'), 'the owner was emailed', $mail);
$r = $c->post('/ops/stay/?id=' . $liveStay, ['do' => 'status', 'status' => 'live']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'The owner’s account is not approved.'), 'a suspended owner\'s stay cannot be set live', alert_text($r));
same(422, $c->post('/ops/owner/?id=' . $v1, ['do' => 'suspend'])['status'], 'suspending twice is refused');
$r = $c->post('/ops/owner/?id=' . $v1, ['do' => 'unsuspend']);
same([303, 'approved', 'paused'], [$r['status'], $val('SELECT account_status FROM vendors WHERE id = ?', [$v1]), $val('SELECT status FROM stays WHERE id = ?', [$liveStay])], 'lifting it: approved again, and the stay is still paused for the founder to put back');
$pdo->exec('DELETE FROM stays WHERE id IN (' . $liveStay . ',' . $pausedOne . ',' . $other . ')');

// ---------------------------------------------------------------------------------------------
group('Stay editor: what is missing before it can go live');
$A    = (int) $st['id'];
$url  = '/ops/stay/?id=' . $A;
$pdo->prepare("UPDATE stays SET region = '' WHERE id = ?")->execute([$A]);
$live = function () use ($c, $url): string {
    $r = $c->post($url, ['do' => 'status', 'status' => 'live']);
    return $r['status'] === 422 ? alert_text($r) : 'went live (' . $r['status'] . ')';
};
$needs = ['No public title.', 'No area.', 'No region.', 'No visit date.', 'No room is set live with a public name.', 'No live price', 'No photo.'];
$has   = fn(string $text): array => array_values(array_filter($needs, fn($n) => str_contains($text, $n)));
$t     = $live();
ok(str_contains($t, 'This stay cannot go live yet:') && $has($t) === $needs, 'an empty draft: refused, and all seven things are named', $t);
same('draft', $val('SELECT status FROM stays WHERE id = ?', [$A]), '... and it is still a draft');
$facts = ['do' => 'public', 'public_title' => 'Hillside hostel, Old Manali', 'kind' => 'hostel', 'area_label' => 'Old Manali', 'region' => 'Himachal', 'state' => 'Himachal Pradesh',
    'description' => "A quiet hostel above the river.\nCommon room with a view.", 'nearby' => 'About 10 minutes on foot to the market.', 'house_rules' => 'Quiet after 10 PM.',
    'amenities' => ['wifi', 'hot_water', 'not_a_real_key'], 'meal_plan' => 'CP', 'checkin_time' => '13:00', 'checkout_time' => '11:00'];
$r = $c->post($url, $facts);
same([303, $url . '#public'], [$r['status'], $r['headers']['location'] ?? ''], 'the public facts are saved');
same(['public_title' => 'Hillside hostel, Old Manali', 'kind' => 'hostel', 'area_label' => 'Old Manali', 'region' => 'Himachal', 'state' => 'Himachal Pradesh',
    'description' => "A quiet hostel above the river.\nCommon room with a view.", 'nearby' => 'About 10 minutes on foot to the market.', 'house_rules' => 'Quiet after 10 PM.',
    'amenities' => 'wifi,hot_water', 'meal_plan' => 'CP', 'checkin_time' => '13:00:00', 'checkout_time' => '11:00:00'],
    $one('SELECT public_title, kind, area_label, region, state, description, nearby, house_rules, amenities, meal_plan, checkin_time, checkout_time FROM stays WHERE id = ?', [$A]),
    'every public column holds what was typed; an amenity that is not on the list is dropped');
same(array_slice($needs, 3), $has($live()), 'title, area and region are no longer missing');
$r = $c->post($url, ['do' => 'visit', 'verified_on' => date('Y-m-d', strtotime('+1 day')), 'verified_by' => 'Adi', 'verify_note' => '']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'today or earlier'), 'a visit date in the future is refused');
$oldVisit = date('Y-m-d', strtotime($TODAY . ' -12 months -1 day'));
$c->post($url, ['do' => 'visit', 'verified_on' => $oldVisit, 'verified_by' => 'Adi', 'verify_note' => 'Dog on the roof']);
$t = $live();
ok(str_contains($t, 'The visit on ' . ur_ops_date($oldVisit) . ' is more than 12 months old.') && !str_contains($t, 'No visit date.'), 'a visit 12 months and a day ago: named as too old', $t);
$c->post($url, ['do' => 'visit', 'verified_on' => date('Y-m-d', strtotime($TODAY . ' -12 months')), 'verified_by' => 'Adi', 'verify_note' => 'Dog on the roof']);
ok(!str_contains($live(), 'visit'), 'a visit exactly 12 months ago still counts');
same([date('Y-m-d', strtotime($TODAY . ' -12 months')), 'Adi', 'Dog on the roof'], [$val('SELECT verified_on FROM stays WHERE id = ?', [$A]), ...array_values($one('SELECT verified_by, verify_note FROM stay_private WHERE stay_id = ?', [$A]))], 'the visit record is saved: the date on the stay, who and the notes in the hidden table');
$c->post($url, ['do' => 'visit', 'verified_on' => $TODAY, 'verified_by' => 'Adi', 'verify_note' => 'Dog on the roof']);

$R1 = $roomRow($A, ['name' => 'Zarkonia Deluxe Suite']);
$R2 = $roomRow($A, ['name' => 'Zarkonia Bunk Hall', 'unit' => 'bed_night', 'max_guests' => 1, 'units_total' => 6, 'bathroom' => 'shared']);
$r  = $c->post($url, ['do' => 'room', 'room' => $R1, 'public_name' => '', 'max_guests' => 2, 'units_total' => 4, 'bathroom' => 'private', 'status' => 'live']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'Give the room a public name'), 'a room cannot be set live without a public name');
$r = $c->post($url, ['do' => 'room', 'room' => $R1, 'public_name' => 'Double room', 'max_guests' => 3, 'units_total' => 5, 'bathroom' => 'shared', 'women_only' => '1', 'status' => 'off']);
same([303, ['name' => 'Zarkonia Deluxe Suite', 'public_name' => 'Double room', 'max_guests' => 3, 'units_total' => 5, 'bathroom' => 'shared', 'women_only' => 1, 'status' => 'off']],
    [$r['status'], $one('SELECT name, public_name, max_guests, units_total, bathroom, women_only, status FROM stay_rooms WHERE id = ?', [$R1])], 'the founder names a room and corrects people, count, bathroom and women-only; the owner\'s own name is kept');
ok(in_array('No room is set live with a public name.', $has($live()), true), 'a named room that is off does not count');
$c->post($url, ['do' => 'room', 'room' => $R1, 'public_name' => 'Double room', 'max_guests' => 2, 'units_total' => 4, 'bathroom' => 'private', 'status' => 'live']);
same(0, (int) $val('SELECT women_only FROM stay_rooms WHERE id = ?', [$R1]), 'an unticked "women only" is saved as no');
$c->post($url, ['do' => 'room', 'room' => $R2, 'public_name' => 'Bed in a 6-bed dorm', 'max_guests' => 9, 'units_total' => 6, 'bathroom' => 'shared', 'status' => 'live']);
same(1, (int) $val('SELECT max_guests FROM stay_rooms WHERE id = ?', [$R2]), 'a dorm bed always holds one person, whatever is posted');
$foreign = $roomRow($sx);
$r = $c->post($url, ['do' => 'room', 'room' => $foreign, 'public_name' => 'Hijacked', 'max_guests' => 2, 'units_total' => 1, 'bathroom' => 'private', 'status' => 'live']);
ok($r['status'] === 422 && $val('SELECT public_name FROM stay_rooms WHERE id = ?', [$foreign]) === null, 'a room of another stay cannot be changed through this stay\'s page');
$r = $c->post($url, ['do' => 'room', 'room' => $R1, 'public_name' => 'Double room', 'max_guests' => 0, 'units_total' => 9999, 'bathroom' => 'private', 'status' => 'live']);
same(422, $r['status'], 'zero people or 9,999 rooms: refused');
same(['No live price', 'No photo.'], $has($live()), 'with a live, named room: only the price and the photo are missing');

$waiting = $rateRow($R1, ['created_at' => $ago(900)]);
ok(in_array('No live price', $has($live()), true), 'a proposal nobody decided is not a live price, however old it is');
$pdo->prepare("UPDATE stay_rates SET status = 'approved', decided_at = ? WHERE id = ?")->execute([$NOW, $waiting]);
same(['No photo.'], $has($live()), 'once it is approved, only the photo is missing');
$pdo->prepare('UPDATE stay_rates SET valid_from = ? WHERE id = ?')->execute([date('Y-m-d', strtotime(ur_ops_card_night($NOW) . ' +1 day')), $waiting]);
ok(in_array('No live price', $has($live()), true), 'a live price that starts after the night the cards show does not count');
$pdo->prepare('UPDATE stay_rates SET valid_from = ? WHERE id = ?')->execute([$TODAY, $waiting]);

// ---------------------------------------------------------------------------------------------
group('Photos: upload');
$fields = ['do' => 'photo-add', 'alt_text' => 'A double room with a window on the valley', 'room_id' => $R1, 'sort' => '', 'taken_on' => $TODAY];
$files  = fn(): array => array_values(array_diff(glob($photoDir . '/*') ?: [], $before));
$rows   = fn(): int => (int) $val('SELECT COUNT(*) FROM stay_photos WHERE stay_id = ?', [$A]);
$r = $c->upload($url, $fields, "<?php echo 'x'; ?>\n", 'shell.php.jpg');
ok($r['status'] === 422 && str_contains(alert_text($r), 'Only JPEG, PNG or WebP'), 'PHP source sent as a JPEG: refused', alert_text($r));
$r = $c->upload($url, $fields, png(12001, 2), 'huge.png', 'image/png');
ok($r['status'] === 422 && str_contains(alert_text($r), '12001 × 2 pixels'), 'a picture 12001 pixels wide: refused', alert_text($r));
[$fileMax, $postMax] = [ini_bytes('upload_max_filesize'), ini_bytes('post_max_size')];
if ($fileMax < UR_OPS_PHOTO_BYTES && $fileMax + 65536 < $postMax) {
    $r = $c->upload($url, $fields, png(40, 30) . str_repeat("\0", $fileMax), 'padded.png', 'image/png');
    ok($r['status'] === 422 && str_contains(alert_text($r), 'bigger than this server accepts (upload_max_filesize is ' . ini_get('upload_max_filesize') . ')'), 'a file over this server\'s own limit (' . ini_get('upload_max_filesize') . ' here, less than our 8 MB): refused in plain words', alert_text($r));
} elseif (UR_OPS_PHOTO_BYTES + 65536 < $postMax) {
    $r = $c->upload($url, $fields, png(40, 30) . str_repeat("\0", UR_OPS_PHOTO_BYTES), 'padded.png', 'image/png');
    ok($r['status'] === 422 && str_contains(alert_text($r), 'The limit is 8 MB'), 'a file over 8 MB: refused', alert_text($r));
}
$r = $c->upload($url, $fields, str_repeat('x', $postMax + 1024));
ok($r['status'] === 413 && str_contains($r['body'], 'bigger than this server accepts (post_max_size is ' . ini_get('post_max_size') . ')') && !str_contains($r['body'], 'Warning'), 'a request over post_max_size (' . ini_get('post_max_size') . '), which PHP drops whole: a plain 413 page, not a blank one');
$r = $c->upload($url, ['alt_text' => 'the ZARKONIA heights lodge sign'] + $fields, png(40, 30), 'a.png', 'image/png');
ok($r['status'] === 422 && str_contains(alert_text($r), 'The photo description contains the property’s name'), 'a photo description that names the property: refused before the file is looked at', alert_text($r));
$r = $c->upload($url, ['room_id' => $foreign] + $fields, png(40, 30), 'a.png', 'image/png');
ok($r['status'] === 422 && str_contains(alert_text($r), 'not part of this stay'), 'a photo for a room of another stay: refused');
same([0, []], [$rows(), $files()], 'none of those left a row or a file');
$c->get('/ops/');
$r = $c->send('POST', $url, ['raw' => "--b\r\nContent-Disposition: form-data; name=\"do\"\r\n\r\nphoto-add\r\n--b\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n" . png(40, 30) . "\r\n--b--\r\n", 'type' => 'multipart/form-data; boundary=b']);
same([403, 0], [$r['status'], $rows()], 'an upload without the token: 403');

if (!$GD) {
    $r = $c->upload($url, $fields, png(40, 30), 'good.png', 'image/png');
    ok($r['status'] === 422 && str_contains(alert_text($r), 'GD is not turned on') && str_contains(alert_text($r), 'Nothing was saved'), 'NO GD HERE: a perfectly good photo is refused, in plain words', alert_text($r));
    same([0, []], [$rows(), $files()], '... and the original was not kept instead: no row, no file');
    ok(str_contains($c->get($url)['body'], 'Uploads are refused until it is.'), 'the editor says up front that photos cannot be processed on this server');
    echo "  note  SKIPPED: the real re-encode (resize, upright, metadata gone). Run this file where PHP has GD.\n";
    $P1 = $photoRow($A, ['room_id' => $R1]); // stands in for an uploaded photo in the tests below
} else {
    /* A camera JPEG made here: 3000 × 2000, lying on its side (EXIF orientation 6), with a GPS position, and PHP code in a comment. */
    $im = imagecreatetruecolor(3000, 2000);
    imagefill($im, 0, 0, imagecolorallocate($im, 20, 60, 200));
    imagefilledrectangle($im, 0, 0, 1499, 999, imagecolorallocate($im, 220, 20, 20)); // red: the top left quarter as the sensor saw it
    ob_start();
    imagejpeg($im, null, 90);
    $jpeg = (string) ob_get_clean();
    $tiff = "II*\0" . pack('V', 8)
        . pack('v', 2) . pack('vvVvv', 0x0112, 3, 1, 6, 0) . pack('vvVV', 0x8825, 4, 1, 38) . pack('V', 0)          // IFD0: orientation 6, pointer to GPS
        . pack('v', 2) . pack('vvV', 1, 2, 2) . "N\0\0\0" . pack('vvVV', 2, 5, 3, 68) . pack('V', 0) . pack('V6', 32, 1, 15, 1, 1532, 100); // GPS: 32° 15' 15.32" N
    $app1 = "Exif\0\0" . $tiff;
    $com  = '<?php echo "pwned"; ?> SECRET-CAMERA-NOTE';
    $jpeg = "\xFF\xD8" . "\xFF\xE1" . pack('n', strlen($app1) + 2) . $app1 . "\xFF\xFE" . pack('n', strlen($com) + 2) . $com . substr($jpeg, 2);
    $src  = upload_entry($jpeg)['tmp_name'];
    $exif = @exif_read_data($src) ?: [];
    ok(($exif['Orientation'] ?? 0) === 6 && isset($exif['GPSLatitude']) && str_contains($jpeg, '<?php'), 'the test photo really carries an orientation, a GPS position and PHP code', array_keys($exif));

    $r = $c->upload($url, $fields, $jpeg, 'IMG_2041.JPG');
    same([303, $url . '#photos'], [$r['status'], $r['headers']['location'] ?? ''], 'GD HERE: a real camera JPEG is accepted');
    $ph = $one('SELECT * FROM stay_photos WHERE stay_id = ?', [$A]) ?: [];
    same([1, 1], [$rows(), count($files())], 'one row and one file');
    ok(preg_match('/^[a-f0-9]{24}\.jpg$/', (string) ($ph['file'] ?? '')) === 1 && $files() === [$photoDir . '/' . $ph['file']], 'the file has a random 24-letter name ending .jpg, nothing of the name it came with', $ph['file'] ?? null);
    $out  = (string) @file_get_contents($photoDir . '/' . ($ph['file'] ?? 'x'));
    $size = @getimagesize($photoDir . '/' . ($ph['file'] ?? 'x')) ?: [0, 0, 0];
    same([1067, 1600, IMAGETYPE_JPEG], array_slice($size, 0, 3), 'it is a JPEG, 1600 on the long side, and turned upright (3000 × 2000 on its side became 1067 × 1600)');
    same([1067, 1600, 'A double room with a window on the valley', $R1, 1, $TODAY], [(int) $ph['width'], (int) $ph['height'], $ph['alt_text'], (int) $ph['room_id'], (int) $ph['sort'], $ph['taken_on']], 'the row holds the new size, the description, the room, the order and the day');
    $back = @exif_read_data($photoDir . '/' . ($ph['file'] ?? 'x')) ?: [];
    ok(!isset($back['GPSLatitude']) && !isset($back['Orientation']) && !str_contains($out, 'Exif') && !str_contains($out, '<?php') && !str_contains($out, 'SECRET-CAMERA-NOTE') && $out !== $jpeg,
        'the saved file has no GPS position, no EXIF at all, no comment, no PHP code, and is not the file that was sent');
    $new = imagecreatefromjpeg($photoDir . '/' . $ph['file']);
    $rgb = fn(int $x, int $y): array => [(imagecolorat($new, $x, $y) >> 16) & 255, imagecolorat($new, $x, $y) & 255];
    [$tr, $bl] = [$rgb(900, 200), $rgb(200, 1400)];
    ok($tr[0] > 180 && $tr[1] < 80 && $bl[0] < 80 && $bl[1] > 150, 'upright means: the red quarter is now at the top right, and the bottom left is blue', [$tr, $bl]);
    ok(strlen($out) < strlen($jpeg), 'it is smaller than what was sent (' . strlen($jpeg) . ' → ' . strlen($out) . ' bytes)');
    $live1 = http($s, 'GET', '/assets/stays/' . $ph['file']);
    same([200, 'image/jpeg'], [$live1['status'], $live1['headers']['content-type'] ?? ''], 'the photo is served as image/jpeg');
    same(404, http($s, 'GET', '/assets/stays/.htaccess')['status'], 'the deny file itself is not served');

    $r = $c->upload($url, ['alt_text' => 'The common room', 'room_id' => '', 'sort' => '7', 'taken_on' => ''] + $fields, png(1200, 900), 'room.png', 'image/png');
    $p2 = $one('SELECT * FROM stay_photos WHERE stay_id = ? ORDER BY id DESC LIMIT 1', [$A]) ?: [];
    same([303, 1200, 900, null, 7, null, IMAGETYPE_JPEG], [$r['status'], (int) $p2['width'], (int) $p2['height'], $p2['room_id'], (int) $p2['sort'], $p2['taken_on'], (getimagesize($photoDir . '/' . $p2['file']) ?: [0, 0, 0])[2]],
        'a PNG smaller than 1600 keeps its size and is saved as a JPEG too; no room, its own order, no day');
    ob_start();
    imagewebp(imagecreatetruecolor(2400, 600));
    $r  = $c->upload($url, ['alt_text' => 'The valley'] + $fields, (string) ob_get_clean(), 'wide.webp', 'image/webp');
    $p3 = $one('SELECT * FROM stay_photos WHERE stay_id = ? ORDER BY id DESC LIMIT 1', [$A]) ?: [];
    same([303, 1600, 400, 8], [$r['status'], (int) $p3['width'], (int) $p3['height'], (int) $p3['sort']], 'a wide WebP becomes 1600 × 400, placed after the last photo');
    $r = $c->upload($url, $fields, png_broken(400, 300), 'broken.png', 'image/png');
    ok($r['status'] === 422 && str_contains(alert_text($r), 'could not be opened or saved') && count($files()) === 3, 'a PNG whose header is fine and whose picture is rubbish: refused when opening it fails, nothing kept', alert_text($r));

    $r = $c->post($url, ['do' => 'photo-del', 'photo' => $p3['id']]);
    ok($r['status'] === 303 && !is_file($photoDir . '/' . $p3['file']) && $rows() === 2, 'delete removes the row and the file');
    $c->post($url, ['do' => 'photo-del', 'photo' => $p2['id']]);
    for ($i = 0; $i < UR_OPS_PHOTO_MAX - 1; $i++) {
        $photoRow($A);
    }
    $r = $c->upload($url, $fields, png(40, 30), 'one-too-many.png', 'image/png');
    ok($r['status'] === 422 && str_contains(alert_text($r), 'already has 30 photos') && count($files()) === 1, 'the 31st photo is refused', alert_text($r));
    $pdo->prepare('DELETE FROM stay_photos WHERE stay_id = ? AND id <> ?')->execute([$A, $ph['id']]);
    $P1 = (int) $ph['id'];
}
$r = $c->post($url, ['do' => 'photo-save', 'photo' => $P1, 'alt_text' => 'The double room, morning light', 'room_id' => $R2, 'sort' => '4', 'taken_on' => $TODAY]);
same([303, ['alt_text' => 'The double room, morning light', 'room_id' => $R2, 'sort' => 4, 'taken_on' => $TODAY]], [$r['status'], $one('SELECT alt_text, room_id, sort, taken_on FROM stay_photos WHERE id = ?', [$P1])], 'a photo\'s description, room, order and day can be changed');
$elsewhere = $photoRow($sx);
$r = $c->post($url, ['do' => 'photo-del', 'photo' => $elsewhere]);
ok($r['status'] === 422 && (int) $val('SELECT COUNT(*) FROM stay_photos WHERE id = ?', [$elsewhere]) === 1, 'a photo of another stay cannot be deleted through this stay\'s page');

// ---------------------------------------------------------------------------------------------
group('Stay editor: going live');
same([], $public(), 'before: the public sees no stay');
$r = $c->post($url, ['do' => 'status', 'status' => 'live']);
same([303, 'live'], [$r['status'], $val('SELECT status FROM stays WHERE id = ?', [$A])], 'with nothing missing, the stay goes live');
$list = $public();
same([ur_stay_code($A)], array_column($list, 'code'), 'the public now sees it');
same([['Double room', 100000]], array_map(fn($x) => [$x['name'], $x['price']], $list[0]['rooms'] ?? []), 'with the one priced room, at the traveller\'s price');
$r = $c->get($url);
ok(str_contains($r['body'], '<a href="/stays/' . strtolower(ur_stay_code($A)) . '/">See what the public sees</a>') && str_contains($r['body'], 'Live, and nothing is missing.'), 'the editor links to the public page');
$r = $c->post($url, ['public_title' => ''] + $facts);
ok($r['status'] === 422 && str_contains(alert_text($r), 'cannot be empty. Pause it first.'), 'a live stay cannot lose its title');
$r = $c->post($url, ['do' => 'visit', 'verified_on' => '', 'verified_by' => '', 'verify_note' => '']);
ok($r['status'] === 422 && str_contains(alert_text($r), 'must keep a visit date'), 'a live stay cannot lose its visit date (the database would refuse it too)');
$r = $c->post($url, ['do' => 'photo-del', 'photo' => $P1]);
ok($r['status'] === 422 && str_contains(alert_text($r), 'its only photo') && $rows() === 1, 'a live stay cannot lose its only photo');
$r = $c->post($url, ['do' => 'status', 'status' => 'paused']);
same([303, 'paused', []], [$r['status'], $val('SELECT status FROM stays WHERE id = ?', [$A]), $public()], 'paused: off the site at once');
ok(!str_contains($c->get($url)['body'], 'See what the public sees'), '... and the public link is gone from the editor');
$c->post($url, ['do' => 'status', 'status' => 'live']);
$draftStay = (int) $val('SELECT id FROM stays WHERE vendor_id = ?', [$vc]);
ok(!str_contains($c->get('/ops/stay/?id=' . $draftStay)['body'], 'See what the public sees'), 'a draft has no public link');

group('Stay editor: hidden facts');
$hidden = ['do' => 'private', 'property_name' => 'Zarkonia Heights Lodge', 'address' => "14 Plumtree Lane\nManali", 'pincode' => '175131', 'lat' => '32.254321', 'lng' => '77.188765',
    'maps_url' => 'https://maps.example/zarkonia', 'contact_name' => 'Quillon Vexmoor', 'contact_phone' => '+91 98123 00077', 'directions' => 'Past the blue gate'];
$r = $c->post($url, $hidden);
same([303, ['property_name' => 'Zarkonia Heights Lodge', 'address' => "14 Plumtree Lane\nManali", 'pincode' => '175131', 'lat' => '32.254321', 'lng' => '77.188765', 'maps_url' => 'https://maps.example/zarkonia',
    'contact_name' => 'Quillon Vexmoor', 'contact_phone' => '+91 98123 00077', 'directions' => 'Past the blue gate', 'verified_by' => 'Adi', 'verify_note' => 'Dog on the roof']],
    [$r['status'], array_diff_key($one('SELECT * FROM stay_private WHERE stay_id = ?', [$A]), ['stay_id' => 1])], 'every hidden column holds what was typed, and the visit record is untouched');
foreach (['pincode' => '17513', 'lat' => '132.5', 'lng' => '', 'maps_url' => 'javascript:alert(1)', 'contact_phone' => 'call me', 'property_name' => str_repeat('n', 121)] as $k => $bad) {
    same(422, $c->post($url, [$k => $bad] + $hidden)['status'], "a bad $k is refused: " . substr($bad, 0, 20));
}
$json = json_encode($public());
foreach (['Zarkonia', 'Plumtree', '175131', '32.25', '77.18', 'maps.example', 'Quillon', 'Vexmoor', '00077', 'blue gate', 'Dog on the roof', 'Deluxe Suite', 'Nomansland'] as $secret) {
    ok(!str_contains($json, $secret), 'the public data does not contain "' . $secret . '"');
}

// ---------------------------------------------------------------------------------------------
group('Leak guard: every secret, in every public field');
$pdo->prepare('UPDATE vendors SET name = ?, contact_name = ?, whatsapp = ? WHERE id = ?')->execute(['Vexmoor Hospitality', 'Farrukh Nomansland', '+919812300088', $v1]);
$snapshot = fn(): array => [$one('SELECT public_title, region, area_label, state, description, nearby, house_rules FROM stays WHERE id = ?', [$A]),
    $val('SELECT public_name FROM stay_rooms WHERE id = ?', [$R1]), $val('SELECT alt_text FROM stay_photos WHERE id = ?', [$P1])];
$was  = $snapshot();
$long = ['description' => 1, 'nearby' => 1, 'house_rules' => 1];
$bad  = [];
foreach (UR_OPS_PUBLIC_TEXT as $col => [$label, $max]) {
    foreach (TRICKS as [$what, $text]) {
        $text = isset($long[$col]) ? $text : substr($text, 0, $max);
        $r    = $c->post($url, [$col => $text] + $facts);
        if ($r['status'] !== 422 || !str_contains(alert_text($r), $label . ' contains ' . $what) || !str_contains($r['body'], e($text))) {
            $bad[] = "$col / $what / " . $r['status'] . ' / ' . alert_text($r);
        }
    }
}
same([], $bad, count(UR_OPS_PUBLIC_TEXT) . ' public fields × ' . count(TRICKS) . ' ways of writing a secret: each refused, naming the field and the secret, with the text still in the form');
$bad = [];
foreach (TRICKS as [$what, $text]) {
    $r = $c->post($url, ['do' => 'room', 'room' => $R1, 'public_name' => substr($text, 0, 80), 'max_guests' => 2, 'units_total' => 4, 'bathroom' => 'private', 'status' => 'live']);
    $q = $c->post($url, ['do' => 'photo-save', 'photo' => $P1, 'alt_text' => $text, 'room_id' => '', 'sort' => '1', 'taken_on' => '']);
    if ($r['status'] !== 422 || !str_contains(alert_text($r), 'The public room name contains ' . $what) || $q['status'] !== 422 || !str_contains(alert_text($q), 'The photo description contains ' . $what)) {
        $bad[] = "$what / " . alert_text($r) . ' / ' . alert_text($q);
    }
}
same([], $bad, 'a room\'s public name and a photo\'s description: the same ' . count(TRICKS) . ' each refused');
same($was, $snapshot(), 'after ' . (count(UR_OPS_PUBLIC_TEXT) + 2) * count(TRICKS) . ' refusals, not one public word has changed');
same([ur_stay_code($A)], array_column($public(), 'code'), '... and the stay is still live');
$words = array_column(ur_ops_secrets($pdo, $A), 1);
ok(in_array('zarkonia', $words, true) && !array_intersect(['lodge', 'manali', 'himachal'], $words),
    'one telling word of the property name is a secret by itself; "lodge" and the area\'s own words are not');
// A secret can also arrive later: the hidden name is changed to words the public text already uses.
$r = $c->post($url, ['property_name' => 'Hillside Hostel'] + $hidden);
$r = $c->get($r['headers']['location'] ?? $url);
ok(str_contains($r['body'], 'this stay was taken off the site') && [] === $public() && str_contains($c->get($url)['body'], 'Title contains the property’s name'),
    'when the hidden name is changed to words already in the title, the stay comes off the site at once and the editor says why');
$c->post($url, ['do' => 'status', 'status' => 'paused']);
$t = $live();
ok(str_contains($t, 'Title contains the property’s name'), '... and going live is refused for it', $t);
$c->post($url, $hidden);
same('went live (303)', $live(), 'with the hidden name put right, it goes live again');

// ---------------------------------------------------------------------------------------------
group('Prices: the list');
$pdo->exec('DELETE FROM stay_rates');
$older   = $rateRow($R1, ['status' => 'approved', 'decided_at' => $ago(100), 'created_at' => $ago(120), 'valid_from' => date('Y-m-d', strtotime('-30 days'))]);
$asked   = $ago(43);
$fresh   = $rateRow($R1, ['regular_paise' => 150000, 'net_paise' => 117000, 'sell_paise' => 130000, 'weekend_regular_paise' => 180000, 'weekend_net_paise' => 139500, 'weekend_sell_paise' => 155000, 'created_at' => $asked]);
$selfLiv = $rateRow($R2, ['regular_paise' => 60000, 'net_paise' => 45000, 'sell_paise' => 50000, 'created_at' => $ago(51)]);
$third   = $rateRow($R2, ['regular_paise' => 60000, 'net_paise' => 46000, 'sell_paise' => 55000, 'created_at' => $ago(18)]);
$r    = $c->get('/ops/prices/');
$card = fn(int $id): string => preg_match('#<article class="ur-panel ops-block" id="rate-' . $id . '">(.*?)</article>#s', $r['body'], $m) ? plain($m[1]) : '';
$f    = $card($fresh);
foreach ([ur_stay_code($A), 'Double room', 'the owner calls it “Zarkonia Deluxe Suite”', 'Starts ' . ur_ops_date($TODAY), 'Owner’s regular price ₹1,500', 'Owner receives ₹1,170', 'Traveller pays ₹1,300', 'NOT ON THE SITE: waiting for 1 day 19 h', 'Our share ₹130 (10%)',
    'Weekend: regular ₹1,800', 'Weekend: owner receives ₹1,395', 'Weekend: traveller pays ₹1,550', 'Weekend: our share ₹155 (10%)', 'Proposed ' . ur_ops_when($asked), 'Approve at ₹1,300', 'Set your own price instead'] as $want) {
    ok(str_contains($f, $want), "a waiting proposal shows: $want", $f);
}
$at = fn(int $id): int => (int) strpos($r['body'], 'id="rate-' . $id . '"');
ok($at($selfLiv) < $at($fresh) && $at($fresh) < $at($third) && $at($third) < $at($older), 'order: waiting with the oldest first, then approved');
ok(str_contains($card($older), 'Take this price down') && str_contains($card($older), 'Change what the traveller pays') && !str_contains($card($older), 'Approve at'), 'an approved price can be changed or taken down');
$h = $c->get('/ops/')['body'];
ok(str_contains($h, 'Not on the site · waiting 2 days 3 h') && strpos($h, 'rate-' . $selfLiv) < strpos($h, 'rate-' . $fresh), 'the work list shows both, the one waiting longest first');
$prices = function () use ($public): array {
    $out = [];
    foreach ($public()[0]['rooms'] ?? [] as $room) {
        $out[$room['name']] = [$room['price'], $room['weekend_price']];
    }
    return $out;
};
same(['Double room' => [100000, null]], $prices(), 'the public sees the approved price only, none of the three the owner proposed');

group('Prices: approve');
$sent = count($mails());
$r    = $c->post('/ops/prices/', ['do' => 'approve', 'rate' => $fresh]);
$row  = $one('SELECT status, decided_at, sell_paise FROM stay_rates WHERE id = ?', [$fresh]);
ok($r['status'] === 303 && $row['status'] === 'approved' && abs(strtotime($row['decided_at']) - time()) < 30 && (int) $row['sell_paise'] === 130000, 'approve at the suggested price: approved, with the time of the decision', $row);
same(['Double room' => [130000, 155000]], $prices(), 'the public price of the double room is the new one, with its weekend price');
$mail = $mails()[$sent] ?? '';
ok(count($mails()) === $sent + 1 && str_contains($mail, 'To: quillon@example.test') && str_contains($mail, 'Subject: Your price for ' . ur_stay_code($A) . ' is approved') && str_contains($mail, 'you receive ₹1,170 a night (₹1,395 on Friday and Saturday nights), and travellers pay ₹1,300 a night (₹1,550'), 'the owner is emailed both figures', $mail);
same(2, count(array_filter(explode("\n", explode("\n\n", $mail, 2)[1] ?? ''), 'strlen')), 'the email is a subject and two plain lines');
$r = $c->post('/ops/prices/', ['do' => 'approve', 'rate' => $fresh]);
ok($r['status'] === 422 && str_contains(alert_text($r), 'already decided') && count($mails()) === $sent + 1, 'approving it again: refused, no second email');

group('Prices: decline');
$sent = count($mails());
$r    = $c->post('/ops/prices/', ['do' => 'decline', 'rate' => $selfLiv, 'reason' => 'This is above what the dorm sells for on other sites']);
same([303, 'declined'], [$r['status'], $val('SELECT status FROM stay_rates WHERE id = ?', [$selfLiv])], 'declining a proposal');
same(['Double room' => [130000, 155000]], $prices(), '... leaves the site as it was');
$mail = $mails()[$sent] ?? '';
ok(count($mails()) === $sent + 1 && str_contains($mail, 'Subject: Your price for ' . ur_stay_code($A) . ' was not accepted') && str_contains($mail, 'This is above what the dorm sells for on other sites.') && str_contains($mail, 'propose a new price'), 'the owner is emailed the sentence the founder typed', $mail);
$r = $c->post('/ops/prices/', ['do' => 'decline', 'rate' => $selfLiv]);
ok($r['status'] === 422 && str_contains(alert_text($r), 'already decided'), 'declining it twice is refused');
same(422, $c->post('/ops/prices/', ['do' => 'decline', 'rate' => $third, 'reason' => str_repeat('x', 301)])['status'], 'a sentence over 300 characters is refused');

group('Prices: approve with a different traveller price');
$try = function (int $rate, array $form) use ($c): array {
    $r = $c->post('/ops/prices/', ['do' => 'change', 'rate' => $rate] + $form);
    return [$r['status'], alert_text($r), $r['body']];
};
[$code, $t, $body] = $try($third, ['sell' => '499']);
ok($code === 422 && str_contains($t, 'leaves us less than 8%') && str_contains($t, 'lowest price allowed is ₹500') && str_contains($t, ur_stay_code($A)), 'under the 8% floor: refused, with the lowest price allowed', $t);
ok(!preg_match('/SQLSTATE|PDOException|CONSTRAINT|chk_rate|Stack trace|Fatal error/i', $body) && str_contains($body, 'value="499"') && str_contains($body, '<details open>'), '... no database words on the screen, and the form is open with what was typed');
[$code, $t, $body] = $try($third, ['sell' => '601']);
ok($code === 422 && str_contains($t, 'above the owner’s regular price ₹600') && !preg_match('/SQLSTATE|PDOException|CONSTRAINT|chk_rate/i', $body), 'above the owner\'s regular price: refused with the reason', $t);
foreach (['' => 'empty', 'abc' => 'letters', '-500' => 'negative', '500.50' => 'paise', '0' => 'zero'] as $typed => $what) {
    same(422, $try($third, ['sell' => (string) $typed])[0], "a price that is $what is refused");
}
same(['pending', 55000], array_values($one('SELECT status, sell_paise FROM stay_rates WHERE id = ?', [$third])), '... and through all of that the proposal is unchanged');
$sent = count($mails());
[$code] = $try($third, ['sell' => '600']);
same([303, ['status' => 'approved', 'sell_paise' => 60000, 'net_paise' => 46000, 'weekend_sell_paise' => null]], [$code, $one('SELECT status, sell_paise, net_paise, weekend_sell_paise FROM stay_rates WHERE id = ?', [$third])], '₹600, exactly the regular price: approved with that price; the owner\'s price is untouched');
same([60000, null], $prices()['Bed in a 6-bed dorm'] ?? null, 'the public now pays the price the founder set');
ok(str_contains($mails()[$sent] ?? '', 'you receive ₹460 a night. We set the price for travellers ourselves: travellers pay ₹600 a night.'), 'the owner is told the price we set', $mails()[$sent] ?? '');
$wk = $rateRow($R1, ['regular_paise' => 150000, 'net_paise' => 116000, 'sell_paise' => 130000, 'weekend_regular_paise' => 180000, 'weekend_net_paise' => 139500, 'weekend_sell_paise' => 155000]);
ok($try($wk, ['sell' => '1300'])[0] === 422, 'a proposal with weekend figures needs the weekend price too');
[$code, $t] = $try($wk, ['sell' => '1300', 'weekend_sell' => '1500']);
ok($code === 422 && str_contains($t, 'The weekend traveller price ₹1,500 leaves us less than 8%') && str_contains($t, '₹1,517'), 'the weekend price is held to the floor too', $t);
[$code, $t] = $try($wk, ['sell' => '1300', 'weekend_sell' => '1801']);
ok($code === 422 && str_contains($t, 'The weekend traveller price ₹1,801 is above'), '... and to the cap', $t);
[$code] = $try($wk, ['sell' => '1,400', 'weekend_sell' => '1700']);
same([303, ['status' => 'approved', 'sell_paise' => 140000, 'weekend_sell_paise' => 170000]], [$code, $one('SELECT status, sell_paise, weekend_sell_paise FROM stay_rates WHERE id = ?', [$wk])], 'weekday and weekend both changed and approved ("1,400" is read as 1400)');
same([140000, 170000], $prices()['Double room'] ?? null, 'the public pays those');
same(422, $try($wk, ['sell' => '1450', 'weekend_sell' => '1700'])[0], 'approving a decided price again is refused');
$sent = count($mails());
$re   = fn(int $rate, string $sell) => $c->post('/ops/prices/', ['do' => 'reprice', 'rate' => $rate, 'sell' => $sell, 'weekend_sell' => '1700']);
$r    = $re($wk, '1450');
$new  = $one('SELECT * FROM stay_rates ORDER BY id DESC LIMIT 1');
same([303, 145000, 116000, 'approved', [145000, 170000], $sent], [$r['status'], $new['sell_paise'], $new['net_paise'], $new['status'], $prices()['Double room'] ?? null, count($mails())], 'our price on an approved rate can be changed later: the public pays the new one, the owner receives the same, nobody is emailed');
ok(($r = $re($wk, '1400'))['status'] === 422 && str_contains(alert_text($r), 'newer price has replaced'), 'the price it replaced cannot be changed over it');
same([422, 422], [$re((int) $new['id'], '1200')['status'], $re((int) $new['id'], '1501')['status']], 'the 8% floor and the regular price hold here too');
$c->post('/ops/prices/', ['do' => 'decline', 'rate' => (int) $new['id']]);
same(['declined', [130000, 155000]], [$val('SELECT status FROM stay_rates WHERE id = ?', [$wk]), $prices()['Double room'] ?? null], 'taking a changed price down does not bring back our earlier price for it');
$pdo->exec("UPDATE stay_rates SET status = 'approved' WHERE id = " . $wk);
$pending = $rateRow($R1);
same([422, 'pending'], [$re($pending, '1100')['status'], $val('SELECT status FROM stay_rates WHERE id = ?', [$pending])], 'a proposal cannot be put live this way');
$pdo->exec('DELETE FROM stay_rates WHERE id IN (' . $pending . ',' . (int) $new['id'] . ')');
$log = (string) @file_get_contents($root . '/php-error.log');
$say = ur_ops_try($pdo, fn() => $rateRow($R1, ['net_paise' => 95000, 'sell_paise' => 100000]));
ok($say === 'The database refused this change, so nothing was saved. Check the values and try again.', 'if a rule of the database itself ever stops a change (here: its 8% CHECK), the founder gets one plain sentence', $say);
$new = substr((string) @file_get_contents($root . '/php-error.log'), strlen($log));
ok(str_contains($new, 'ur-ops: a change was refused by the database (PDOException)') && !preg_match('/95000|chk_rate|SQLSTATE/', $new), '... and the log gets the kind of error only, not its text', $new);

group('Prices: take a live price down');
$sent = count($mails());
$r    = $c->post('/ops/prices/', ['do' => 'decline', 'rate' => $wk]);
same([303, 'declined'], [$r['status'], $val('SELECT status FROM stay_rates WHERE id = ?', [$wk])], 'taking a live, approved price down sets it declined');
same([130000, 155000], $prices()['Double room'] ?? null, '... and the price before it applies again');
ok(count($mails()) === $sent + 1 && str_contains($mails()[$sent] ?? '', 'is no longer in use') && str_contains($mails()[$sent] ?? '', 'We have stopped using your price'), 'the owner is emailed', $mails()[$sent] ?? '');
$r = $c->post('/ops/prices/', ['do' => 'decline', 'rate' => $wk]);
ok($r['status'] === 422 && str_contains(alert_text($r), 'already decided'), 'taking it down twice is refused');
$c->post('/ops/prices/', ['do' => 'decline', 'rate' => $fresh]);
same([100000, null], $prices()['Double room'] ?? null, 'the next one down: the oldest price applies');
$c->post('/ops/prices/', ['do' => 'decline', 'rate' => $older]);
same(['Bed in a 6-bed dorm'], array_keys($prices()), 'with every price of a room taken down, the room has no price and leaves the site');
same(422, $c->post('/ops/prices/', ['do' => 'approve', 'rate' => 999999])['status'], 'a price that does not exist: refused');
$orphan = $rateRow($roomRow($stayRow($vendor(['name' => 'Entered By Us', 'account_status' => 'none']))));
$sent   = count($mails());
$r      = $c->post('/ops/prices/', ['do' => 'approve', 'rate' => $orphan]);
ok($r['status'] === 303 && count($mails()) === $sent && str_contains($c->get('/ops/prices/')['body'], 'The owner was NOT emailed'), 'an owner with no confirmed address: the decision stands and the founder is told nobody was emailed');

// ---------------------------------------------------------------------------------------------
group('The work list');
$pdo->exec('DELETE FROM stay_rates');
$soon    = $stayRow($v1, ['public_title' => 'Orchard cottage', 'status' => 'live', 'verified_on' => date('Y-m-d', strtotime($TODAY . ' -12 months +59 days'))]);
$later   = $stayRow($v1, ['public_title' => 'Far-off cottage', 'status' => 'live', 'verified_on' => date('Y-m-d', strtotime($TODAY . ' -12 months +61 days'))]);
$expired = $stayRow($v1, ['public_title' => 'Lakeside camp', 'status' => 'paused', 'verified_on' => date('Y-m-d', strtotime($TODAY . ' -13 months'))]);
$vw = $vendor(['name' => 'Waiting Unconfirmed']);
$loginRow($vw, 'waiting@example.test', false);
$h    = $c->get('/ops/')['body'];
$part = fn(string $id): string => preg_match('#<section aria-labelledby="' . $id . '">(.*?)</section>#s', $h, $m) ? plain($m[1]) : '';
ok(str_contains($part('w-owners'), 'Waiting Unconfirmed') && str_contains($part('w-owners'), 'Email not confirmed yet') && !str_contains($part('w-owners'), 'Zarkonia'), 'owners waiting: the pending one, with its email state; not the approved one', $part('w-owners'));
$p = $part('w-stays');
ok(str_contains($p, ur_stay_code($draftStay) . ' Draft No public title. No area. No visit date. No room is set live with a public name. No live price') && str_contains($p, 'No photo.'), 'stays not live: the draft, with everything it is missing', $p);
ok(str_contains($p, ur_stay_code($expired) . ' · Lakeside camp Paused') && !str_contains($p, 'Hillside hostel'), '... the paused one too; not the live one');
$p = $part('w-visits');
$daysLeft = ur_ops_span(strtotime(date('Y-m-d', strtotime($val('SELECT verified_on FROM stays WHERE id = ?', [$soon]) . ' +12 months'))) - strtotime($TODAY));
ok(str_contains($p, 'Orchard cottage') && str_contains($p, $daysLeft . ' left') && in_array($daysLeft, ['58 days', '59 days', '60 days'], true) && str_contains($p, 'Lakeside camp') && str_contains($p, 'Expired: no longer on the site') && !str_contains($p, 'Far-off cottage') && !str_contains($p, 'Hillside hostel'),
    'visits: about 59 days left is listed, expired is marked, 61 days left and a fresh visit are not', $p);
ok(strpos($p, 'Lakeside camp') < strpos($p, 'Orchard cottage'), '... the expired one first');
ok(strpos($h, 'id="w-owners"') < strpos($h, 'id="w-prices"') && strpos($h, 'id="w-prices"') < strpos($h, 'id="w-stays"') && strpos($h, 'id="w-stays"') < strpos($h, 'id="w-visits"'), 'order: owners, prices, stays, visits');
ok(str_contains($c->get('/ops/stays/')['body'], 'Zarkonia Heights Lodge') && str_contains($c->get('/ops/owners/')['body'], 'Waiting for approval'), 'the stays list shows the hidden name beside the public title; the owners list shows each account\'s state');

// ---------------------------------------------------------------------------------------------
group('Hostile text typed by an owner is shown as text on every page');
$vh = $vendor(['name' => 'Evil ' . HOSTILE, 'contact_name' => HOSTILE, 'address_line' => HOSTILE, 'town' => HOSTILE, 'district' => substr(HOSTILE, 0, 60), 'region' => substr(HOSTILE, 0, 60),
    'email' => 'evil"><script>alert(3)</script>@example.test', 'red_flags' => HOSTILE, 'notes' => '</textarea>' . HOSTILE]);
$loginRow($vh, 'x"><script>alert(4)</script>@example.test', true);
$sent = count($mails());
$c->post('/ops/owner/?id=' . $vh, ['do' => 'approve']);
ok(count($mails()) === $sent && $val('SELECT account_status FROM vendors WHERE id = ?', [$vh]) === 'approved' && str_contains($c->get('/ops/owner/?id=' . $vh)['body'], 'The owner was NOT emailed'),
    'a login address that is not an email address is never written into a mail header: approved, not emailed, and the founder is told');
$sh = (int) $val('SELECT id FROM stays WHERE vendor_id = ?', [$vh]);
$rh = $roomRow($sh, ['name' => substr(HOSTILE, 0, 80), 'public_name' => 'Double room']);
$rateRow($rh);
$rateRow($rh, []);
$rateRow($rh, ['status' => 'approved', 'decided_at' => $NOW]);
$vp = $vendor(['name' => 'Pending ' . HOSTILE]);
$loginRow($vp, 'p@example.test', false);
foreach (['/ops/', '/ops/owners/', '/ops/owner/?id=' . $vh, '/ops/owner/?id=' . $vp, '/ops/stays/', '/ops/stay/?id=' . $sh, '/ops/prices/', '/ops/rooms/', '/ops/notices/', '/ops/team/'] as $path) {
    $r = $c->get($path);
    ok($r['status'] === 200 && str_contains($r['body'], '&lt;script&gt;alert(1)&lt;/script&gt;') && !preg_match('#<script>alert|<img src=x|</textarea><script|onerror=alert\(2\)>#', $r['body'])
        && preg_match_all('#<script\b#', $r['body']) === 1 + preg_match_all('#<script src="/assets/js/[a-z0-9.-]+\.js\?v=[a-z0-9]+" defer></script>#', $r['body']),
        "GET $path: the owner's markup is escaped, and the only scripts are the site's own");
}
$r = $c->post('/ops/owner/?id=' . $vh, ['do' => 'save', 'pipeline' => 'x', 'red_flags' => HOSTILE, 'notes' => '</textarea>' . HOSTILE]);
ok($r['status'] === 422 && !preg_match('#<script>alert|<img src=x|</textarea><script#', $r['body']), 'a refused form prints back what was typed, escaped');
$r = $c->post('/ops/stay/?id=' . $sh, ['do' => 'public', 'public_title' => HOSTILE, 'kind' => 'nope', 'meal_plan' => 'EP', 'description' => '</textarea>' . HOSTILE]);
ok($r['status'] === 422 && !preg_match('#<script>alert|<img src=x|</textarea><script#', $r['body']), '... on the stay editor too');
$r = $c->post('/ops/prices/', ['do' => 'change', 'rate' => $val('SELECT MIN(id) FROM stay_rates'), 'sell' => '"><script>alert(5)</script>']);
ok($r['status'] === 422 && !str_contains($r['body'], '<script>alert(5)'), '... and on the prices page');

// ---------------------------------------------------------------------------------------------
group('Free rooms: the arithmetic');
$va = $vendor(['name' => 'Arithmetic Inn', 'account_status' => 'approved']);
$sa = $stayRow($va);
$ra = $roomRow($sa, ['name' => 'Four of these', 'units_total' => 4, 'status' => 'live']);
$rb = $roomRow($sa, ['name' => 'Six beds', 'unit' => 'bed_night', 'units_total' => 6, 'status' => 'live']);
$roomRow($sa, ['name' => 'Closed wing', 'status' => 'off']);
$blk = fn(int $room, string $from, string $to, int $units): int => $ins('stay_blocks', ['room_id' => $room, 'date_from' => $from, 'date_to' => $to, 'units' => $units, 'created_at' => $NOW]);
$blk($ra, '2027-03-03', '2027-03-05', 1);
$blk($ra, '2027-03-05', '2027-03-06', 2);  // overlaps the first on the 5th
$blk($ra, '2027-03-08', '2027-03-08', 3);
$blk($ra, '2027-03-08', '2027-03-09', 3);  // 6 of 4 on the 8th
$blk($ra, '2027-02-01', '2027-03-01', 4);  // ends on the first night of the range
$blk($ra, '2027-03-10', '2027-04-30', 4);  // starts on the last night of it
$blk($ra, '2027-03-11', '2027-03-12', 4);  // outside
$free = fn(array $r): array => array_column($r['nights'], 'free');
$want = [0, 4, 3, 3, 1, 2, 4, 0, 1, 0]; // 1 to 10 March
$got  = ur_rooms_nights($pdo, '2027-03-01', 10, $va);
same([['Four of these', 'Six beds'], 10], [array_column($got, 'name'), count($got[0]['nights'])], 'a room that is switched off is left out; one entry for each night asked for');
same($want, $free($got[0]), 'first and last nights count, overlapping rows add up, and more sold than there are is 0 free, never less');
same(['total' => 4, 'sold' => 4, 'free' => 0], $got[0]['nights']['2027-03-08'], '... and never more sold than there are');
same(array_fill(0, 10, 6), $free($got[1]), 'one room’s sold-out dates do not touch another room');
same(['room' => ['total' => 4, 'sold' => 3, 'free' => 1], 'bed' => ['total' => 6, 'sold' => 0, 'free' => 6]], ur_rooms_sum($got, '2027-03-05'), 'rooms and beds are added up apart');
same(['2028-02-28', '2028-02-29', '2028-03-01'], array_keys(ur_rooms_nights($pdo, '2028-02-28', 3, $va)[0]['nights']), 'the nights run over a leap day');
same([], ur_rooms_nights($pdo, '2027-03-01', 3, $vendor(), $sa), 'the stay of another vendor gives nothing');
$h = $c->get('/ops/rooms/?stay=' . $sa . '&from=2027-03-01&days=7')['body'];
ok(str_contains($h, 'Four of these') && str_contains($h, 'Six beds') && !str_contains($h, 'Closed wing') && substr_count($h, ' free of 4</span>') === 7, 'the page shows the same rooms, 7 nights each');
ok(!str_contains($h, 'method="post" action="/ops/rooms'), '... and changes nothing: it has no form that posts');
same([200, 200], [$c->get('/ops/rooms/?from=9999-12-31&days=30')['status'], $c->get('/ops/rooms/?from[]=x&days=4000&stay=abc')['status']], 'nonsense in the address shows the usual page');

// ---------------------------------------------------------------------------------------------
group('Notifications: who is told, once');
$pdo->exec('DELETE FROM notices');
$tm = $ins('team_users', ['name' => 'Active One', 'email' => 'active@example.test', 'created_at' => $NOW]);
$ins('team_users', ['name' => 'Switched Off', 'email' => 'off@example.test', 'active' => 0, 'created_at' => $NOW]);
ur_notify($pdo, 'us', 'test', 'Something happened', '/ops/', 'k1', $NOW);
ur_notify($pdo, 'us', 'test', 'Something happened', '/ops/', 'k1', $NOW);
same(['founder', 'team:' . $tm], $pdo->query('SELECT recipient FROM notices ORDER BY recipient')->fetchAll(PDO::FETCH_COLUMN), 'the founder and the active member have one each, though it was sent twice; the one switched off has none');
ur_notify($pdo, $va, 'test', 'For the owner', '/partner/', 'k1', $NOW);
same([1, 1, 1], [ur_notices_unread($pdo, 'founder'), ur_notices_unread($pdo, 'team:' . $tm), ur_notices_unread($pdo, 'owner:' . $va)], 'an owner’s goes to that owner only');
$theirs = (int) $val('SELECT id FROM notices WHERE recipient = ?', ['team:' . $tm]);
ok(!ur_notices_read($pdo, 'founder', $theirs, $NOW) && ur_notices_unread($pdo, 'team:' . $tm) === 1, 'nobody can mark someone else’s as read');
ok(ur_notices_read($pdo, 'team:' . $tm, $theirs, $NOW) && ur_notices_read($pdo, 'team:' . $tm, $theirs, $NOW) && ur_notices_unread($pdo, 'team:' . $tm) === 0, 'their own, yes; twice does no harm');
$was = ini_set('error_log', $root . '/notify.log');
ur_notify(new class extends PDO { public function __construct() {} }, 'us', 'test', 'Secret Hotel', '/ops/', 'k2', $NOW); // a connection that fails on use
ini_set('error_log', (string) $was);
$log = (string) @file_get_contents($root . '/notify.log');
ok(str_contains($log, 'ur-notify') && !str_contains($log, 'Secret Hotel'), 'when it cannot be written nothing is thrown, and the log line has no name in it', $log);

$pdo->exec('DELETE FROM notices');
$vn = $vendor(['name' => 'Bell Hotel', 'email' => 'bell@example.test', 'notes' => 'INTERNAL-NOTE', 'red_flags' => 'INTERNAL-FLAG']);
$loginRow($vn, 'bell@example.test', true);
$own = '/ops/owner/?id=' . $vn;
$c->post($own, ['do' => 'approve']);
$c->post($own, ['do' => 'suspend']);
$c->post($own, ['do' => 'unsuspend']);
$rn = $roomRow((int) $val('SELECT id FROM stays WHERE vendor_id = ?', [$vn]), ['name' => 'Bell room']);
$r1 = $rateRow($rn);
$c->post('/ops/prices/', ['do' => 'approve', 'rate' => $r1]);
$c->post('/ops/prices/', ['do' => 'decline', 'rate' => $r1]);
$mine = fn(string $who): array => $pdo->query('SELECT kind FROM notices WHERE recipient = ' . $pdo->quote($who) . ' ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
same(['approved', 'suspended', 'approved', 'decided', 'decided'], $mine('owner:' . $vn), 'the owner is told: approved, suspended, lifted, price approved, price taken down');
same($mine('owner:' . $vn), $mine('team:' . $tm), '... and so is the team');
same([0, 5], [ur_notices_unread($pdo, 'founder'), ur_notices_unread($pdo, 'team:' . $tm)], 'whoever did it has the line already read');
$told = json_encode($pdo->query("SELECT title, link FROM notices WHERE recipient = 'owner:$vn'")->fetchAll(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
ok(!preg_match('#INTERNAL|/ops/|share|Adi#', $told) && preg_match_all('#"/partner/#', $told) === 5, 'what the owner reads has no note of ours, no name of ours, and opens their own pages', $told);

// ---------------------------------------------------------------------------------------------
group('The team: added by a founder, with a link that works once');
$sent = count($mails());
$ask  = ['do' => 'add', 'name' => 'Mira Member', 'email' => 'Mira@Example.test', 'role' => 'member'];
$r    = $c->post('/ops/team/', $ask);
$mira = $one("SELECT * FROM team_users WHERE email = 'mira@example.test'");
$link = fn(): string => preg_match('#/ops/join/\?t=([0-9a-f]{32})#', $mails()[count($mails()) - 1] ?? '', $m) ? $m[1] : '';
$t1   = $link();
ok($r['status'] === 303 && $mira && $mira['role'] === 'member' && $mira['password_hash'] === null && count($mails()) === $sent + 1 && $t1 !== '' && $mira['set_token_hash'] === hash('sha256', $t1), 'added as a member, one email, and the table holds only the hash of its link');
ok(!str_contains($c->get('/ops/team/')['body'], $t1), 'the link is not shown in the panel');
$bad = [];
foreach ([['email' => 'mira@example.test'], ['email' => 'adi'], ['email' => 'nope'], ['name' => '', 'email' => 'new@example.test']] as $over) {
    $bad[] = $c->post('/ops/team/', $over + $ask)['status'];
}
same([422, 422, 422, 422], $bad, 'the same email twice, the founder’s own user name, no email address and no name are refused');
$m = client($s);
reset_rate($root);
same(401, $m->login('mira@example.test', '')['status'], 'no login before a password is set');
$join = function (object $who, string $t, string $pass): int {
    $who->get('/ops/join/?t=' . $t);
    return $who->post('/ops/join/', ['t' => $t, 'pass' => $pass])['status'];
};
same([200, 404, 404], [$m->get('/ops/join/?t=' . $t1)['status'], client($s)->get('/ops/join/?t=' . str_repeat('0', 32))['status'], client($s)->get('/ops/join/')['status']], 'the link opens; a made-up one and none do not');
same(422, $join($m, $t1, 'short'), 'a short password is refused, and the link still works');
$pdo->exec("UPDATE team_users SET set_expires_at = '2020-01-01 00:00:00' WHERE id = " . $mira['id']);
same(404, $m->post('/ops/join/', ['t' => $t1, 'pass' => 'mira long password'])['status'], 'too old: it does not work');
$pdo->prepare('UPDATE team_users SET set_expires_at = ? WHERE id = ?')->execute([$ago(-40), $mira['id']]);
same(403, $m->send('POST', '/ops/join/', ['form' => ['t' => $t1, 'pass' => 'mira long password', 'csrf' => 'x']])['status'], 'a forged form is refused');
$late = client($s);
$late->get('/ops/login/');
same([303, 404], [$join($m, $t1, 'mira long password'), $late->post('/ops/join/', ['t' => $t1, 'pass' => 'another long password'])['status']], 'the password is set; the same link again does nothing');
reset_rate($root);
same([401, 303], [client($s)->login('mira@example.test', 'another long password')['status'], $m->login('MIRA@example.test ', 'mira long password')['status']], 'a wrong password is refused, the right one logs in');

group('The team: what a member may and may not do');
foreach (['/ops/', '/ops/owners/', '/ops/owner/?id=' . $vn, '/ops/stays/', '/ops/rooms/', '/ops/prices/', '/ops/notices/', '/ops/add/'] as $path) {
    same(200, $m->get($path)['status'], "a member opens $path");
}
$vm = $vendor(['name' => 'Member Hotel']);
$loginRow($vm, 'mh@example.test', true);
$vd = $vendor(['name' => 'Declined Hotel', 'account_status' => 'declined']);
$vs = $vendor(['name' => 'Suspended Hotel', 'account_status' => 'suspended']);
$sm = $stayRow($vn);
$rp = $rateRow($rn);
$ry = $rateRow($rn, ['status' => 'approved', 'decided_at' => $NOW]);
$all = fn(): string => json_encode([$pdo->query('SELECT id, account_status FROM vendors ORDER BY id')->fetchAll(), $pdo->query('SELECT id, status, sell_paise FROM stay_rates ORDER BY id')->fetchAll(),
    $pdo->query('SELECT id, status FROM stays ORDER BY id')->fetchAll(), $pdo->query('SELECT id, name, active, role, session_epoch, password_hash FROM team_users ORDER BY id')->fetchAll()]);
$was  = $all();
$sent = count($mails());
$let  = [];
foreach ([
    ['/ops/owner/?id=' . $vm, ['do' => 'approve']], ['/ops/owner/?id=' . $vm, ['do' => 'decline', 'reason' => 'x']], ['/ops/owner/?id=' . $vd, ['do' => 'reopen']],
    ['/ops/owner/?id=' . $vn, ['do' => 'suspend']], ['/ops/owner/?id=' . $vs, ['do' => 'unsuspend']],
    ['/ops/prices/', ['do' => 'approve', 'rate' => $rp]], ['/ops/prices/', ['do' => 'change', 'rate' => $rp, 'sell' => '2000']], ['/ops/prices/', ['do' => 'decline', 'rate' => $rp]],
    ['/ops/prices/', ['do' => 'reprice', 'rate' => $ry, 'sell' => '2000']], ['/ops/prices/', ['do' => 'decline', 'rate' => $ry]],
    ['/ops/stay/?id=' . $sm, ['do' => 'status', 'status' => 'live']], ['/ops/stay/?id=' . $sm, ['do' => 'status', 'status' => 'paused']],
    ['/ops/team/', ['do' => 'add', 'name' => 'Sneaky', 'email' => 'sneaky@example.test', 'role' => 'founder']], ['/ops/team/', ['do' => 'off', 'id' => $tm]], ['/ops/team/', ['do' => 'link', 'id' => $mira['id']]],
] as [$path, $form]) {
    $r = $m->post($path, $form);
    if ($r['status'] !== 403 || !str_contains($r['body'], 'Only the founder can do this')) {
        $let[] = $path . ' ' . $form['do'] . ' ' . $r['status'];
    }
}
same([], $let, 'fifteen decisions sent by a member anyway: each is 403');
same([$was, $sent], [$all(), count($mails())], '... nothing changed and nobody was emailed');
same(403, $m->get('/ops/team/')['status'], 'the team page itself is closed to a member');
$pdo->exec("UPDATE stays SET status = 'live', verified_on = '$TODAY' WHERE id = $sm");
$live = fn(): string => json_encode([$one('SELECT * FROM stays WHERE id = ?', [$sm]), $pdo->query("SELECT * FROM stay_rooms WHERE stay_id = $sm ORDER BY id")->fetchAll(), $one('SELECT * FROM stay_private WHERE stay_id = ?', [$sm])]);
$was  = $live();
$let  = [];
foreach ([['do' => 'visit', 'verified_on' => '2000-01-01', 'verified_by' => 'x', 'verify_note' => ''], ['do' => 'room', 'status' => 'off'], ['do' => 'private', 'property_name' => 'x'], ['do' => 'public', 'public_title' => 'x'], ['do' => 'photo-add']] as $form) {
    $let[] = str_contains($m->post('/ops/stay/?id=' . $sm, $form)['body'], 'only the founder can change it');
}
same([array_fill(0, 5, true), $was], [$let, $live()], 'a stay on the site: a member cannot change its visit, rooms, texts, hidden facts or photos');
$pdo->exec("UPDATE stays SET status = 'draft', verified_on = NULL WHERE id = $sm");
same(303, $m->post('/ops/stay/?id=' . $sm, ['do' => 'visit', 'verified_on' => $TODAY, 'verified_by' => 'Mira', 'verify_note' => ''])['status'], '... a draft they can prepare');
$h = $m->get('/ops/owner/?id=' . $vm)['body'] . $m->get('/ops/prices/')['body'] . $m->get('/ops/stay/?id=' . $sm)['body'];
ok(!preg_match('#value="(approve|decline|suspend|unsuspend|reopen|change|reprice)"|/ops/team/#', $h, $x) && str_contains($h, 'Only the founder'), 'a member sees a line instead of the buttons, and no link to the team', $x);
same([303, 303, 303], [$m->post('/ops/owner/?id=' . $vm, ['do' => 'log', 'event_kind' => 'call', 'event_note' => 'Rang them'])['status'], $m->post('/ops/owner/?id=' . $vm, ['do' => 'checks', 'checks' => []])['status'],
    $m->post('/ops/owner/?id=' . $vm, ['do' => 'save', 'pipeline' => 'called', 'notes' => 'by Mira'])['status']], 'a member logs a call, saves the checks and the notes');
same('Mira Member', $val("SELECT actor FROM vendor_events WHERE vendor_id = ? AND note = 'Rang them'", [$vm]), 'the history says who');
$h = plain($c->get('/ops/team/')['body']);
ok(str_contains($h, 'Mira Member Member Hotel Rang them') && str_contains($h, 'Adi Added Mira Member as a team member.'), 'the founder reads who did what', substr($h, 0, 1500));

group('The team: reset, switched off, a second founder');
$c->post('/ops/team/', ['do' => 'link', 'id' => $mira['id']]);
$t2 = $link();
same([303, 401], [$m->get('/ops/')['status'], client($s)->login('mira@example.test', 'mira long password')['status']], 'a reset ends the open session at once, and the old password with it');
same([303, 303], [$join($m, $t2, 'mira second password'), $m->login('mira@example.test', 'mira second password')['status']], 'the new link sets a new one');
$c->post('/ops/team/', ['do' => 'off', 'id' => $mira['id']]);
reset_rate($root);
same([303, 401], [$m->get('/ops/')['status'], client($s)->login('mira@example.test', 'mira second password')['status']], 'switched off: out at once, and no way back in');
$c->post('/ops/team/', ['do' => 'link', 'id' => $mira['id']]);
same(null, $val('SELECT set_token_hash FROM team_users WHERE id = ?', [$mira['id']]), '... not by a new link either');
$c->post('/ops/team/', ['do' => 'on', 'id' => $mira['id']]);
same([303, 303], [$m->login('mira@example.test', 'mira second password')['status'], $c->post('/ops/team/', ['do' => 'add', 'name' => 'Second Founder', 'email' => 'second@example.test', 'role' => 'founder'])['status']], 'switched on again: they can log in');
$f2 = client($s);
$join($f2, $link(), 'second long password');
$f2->login('second@example.test', 'second long password');
$sid = (int) $val("SELECT id FROM team_users WHERE email = 'second@example.test'");
same([200, 422, 303], [$f2->get('/ops/team/')['status'], $f2->post('/ops/team/', ['do' => 'off', 'id' => $sid])['status'], $f2->post('/ops/owner/?id=' . $vd, ['do' => 'reopen'])['status']], 'a team login with the founder role runs the team and decides, but cannot switch itself off');

// ---------------------------------------------------------------------------------------------
group('The JSON API of the panel');
$json = fn(array $r) => json_decode($r['body'], true);
$bad  = [];
foreach (['overview', 'rooms', 'notices', 'unread', 'read', 'nope'] as $call) {
    foreach (['GET', 'POST'] as $how) {
        $r = client($s)->send($how, '/api/ops.php?r=' . $call, $how === 'POST' ? ['form' => ['all' => '1']] : []);
        if ($r['status'] !== 401 || !isset($json($r)['error'])) {
            $bad[] = "$how $call {$r['status']}";
        }
    }
}
same([], $bad, 'logged out: 401 for every call, GET and POST');
$ov = $m->get('/api/ops.php?r=overview');
$f  = $json($ov);
ok($ov['status'] === 200 && str_contains($ov['headers']['cache-control'] ?? '', 'no-store') && str_starts_with($ov['headers']['content-type'] ?? '', 'application/json'), 'JSON, and never stored');
same([(int) $val("SELECT COUNT(*) FROM vendors WHERE account_status = 'pending'"), (int) $val("SELECT COUNT(*) FROM stay_rates WHERE status = 'pending'"), (int) $val("SELECT COUNT(*) FROM stays WHERE status = 'live'"), $TODAY],
    [$f['hotels_waiting'], $f['prices_waiting'], $f['stays_live'], $f['date']], 'a member reads the figures, and they are the table’s own');
$rm = $json($m->get('/api/ops.php?r=rooms&stay=' . $sa . '&from=2027-03-01&days=10'));
same($want, $free($rm['rooms'][0]), 'free rooms, the same as on the page');
same([422, 422, 422, 404], [$m->get('/api/ops.php?r=rooms&from=2027-02-30')['status'], $m->get('/api/ops.php?r=rooms&days=32')['status'], $m->get('/api/ops.php?r=rooms&days=-1')['status'], $m->get('/api/ops.php?r=rooms&stay=999999')['status']], 'a wrong date, too many or too few nights: 422; an unknown stay: 404');
$r = $m->get('/api/ops.php?r=read');
same([404, 405, 'POST', 405], [$m->get('/api/ops.php?r=soldout-add')['status'], $r['status'], $r['headers']['allow'] ?? '', $m->post('/api/ops.php?r=overview', [])['status']], 'an owner’s call is not here; the wrong method is 405 and names the right one');
ur_notify($pdo, 'us', 'test', 'For the bell', '/ops/', 'bell1', $NOW);
$n  = $json($m->get('/api/ops.php?r=unread'))['unread'];
$id = (int) $val("SELECT id FROM notices WHERE dedupe_key = 'bell1' AND recipient = ?", ['team:' . $mira['id']]);
$fo = (int) $val("SELECT id FROM notices WHERE dedupe_key = 'bell1' AND recipient = 'founder'");
same([403, 422, 404], [$m->send('POST', '/api/ops.php?r=read', ['form' => ['id' => $id, 'csrf' => 'x']])['status'], $m->post('/api/ops.php?r=read', ['id' => 'x'])['status'], $m->post('/api/ops.php?r=read', ['id' => $fo])['status']], 'mark as read: no token 403, no id 422, the founder’s own 404');
same($n, $json($m->get('/api/ops.php?r=unread'))['unread'], '... and nothing was marked');
$list = $json($m->get('/api/ops.php?r=notices'));
ok($list['notices'][0]['title'] === 'For the bell' && $list['notices'][0]['read'] === false && $list['unread'] === $n && !isset($list['notices'][0]['recipient']), 'the list: newest first, with its state');
same(['unread' => $n - 1], $json($m->post('/api/ops.php?r=read', ['id' => $id])), 'one marked: one less');
same([['unread' => 0], 1], [$json($m->post('/api/ops.php?r=read', ['all' => '1'])), (int) $val("SELECT COUNT(*) FROM notices WHERE id = $fo AND read_at IS NULL")], 'all marked: none left, and the founder’s are untouched');
$pdo->exec("UPDATE notices SET read_at = NULL WHERE id = $id");
same([303, 404, 0], [$m->post('/ops/notices/', ['do' => 'one', 'id' => $id])['status'], $m->post('/ops/notices/', ['do' => 'one', 'id' => $fo])['status'], ur_notices_unread($pdo, 'team:' . $mira['id'])], 'the same by plain form, for a browser without JavaScript');
$file = (glob($root . '/*/sess_' . substr($m->jar, 7)) ?: glob($root . '/*/*/sess_' . substr($m->jar, 7)) ?: [''])[0];
ok($file !== '', 'the member’s session file is found');
$seen = function (int $ago) use ($file): void { // as if their last click was that many seconds back
    file_put_contents($file, preg_replace('/seen\|i:\d+/', 'seen|i:' . (time() - $ago), (string) file_get_contents($file)));
};
$seen(1700);
$m->get('/api/ops.php?r=unread');
ok(preg_match('/seen\|i:(\d+)/', (string) file_get_contents($file), $x) === 1 && time() - (int) $x[1] >= 1700, 'the bell asking for news does not keep an idle login alive');
$seen(1900);
same(401, $m->get('/api/ops.php?r=unread')['status'], '... which ends after 30 minutes');

group('Log out');
$r = $c->post('/ops/logout/', []);
same([303, '/ops/login/'], [$r['status'], $r['headers']['location'] ?? ''], 'the button logs out');
same([303, '/ops/login/'], [($x = $c->get('/ops/'))['status'], $x['headers']['location'] ?? ''], '... and the work list is closed again');

group('Nothing personal in the PHP error log, nothing left in the photo folder');
$log = (string) @file_get_contents($root . '/php-error.log');
foreach (['Zarkonia', 'Quillon', 'Vexmoor', 'Farrukh', 'Nomansland', '9812300077', '9812300088', 'example.test', '175131', 'Plumtree', '127.0.0.1', $PASS] as $needle) {
    ok(!str_contains($log, $needle), 'the error log does not contain "' . $needle . '"');
}
$own = preg_replace('/^.*POST Content-Length of \d+ bytes exceeds the limit.*$/m', '', $log); // PHP's own line about the oversized request above
ok(!preg_match('/PHP (Warning|Notice|Deprecated|Fatal error|Parse error)/', (string) $own), 'no PHP warning, notice or error was logged during the whole run (but for PHP\'s own line about the oversized request)', substr((string) $own, 0, 600));
if ($GD) {
    $c2 = client($s);
    $c2->login('adi', $PASS);
    $c2->post($url, ['do' => 'status', 'status' => 'paused']);
    $r = $c2->post($url, ['do' => 'photo-del', 'photo' => $P1]);
    ok($r['status'] === 303 && $files() === [], 'the last real photo is deleted through the panel, and the photo folder is as it was found', $files());
} else {
    same([], $files(), 'no file was ever written to the photo folder');
}

finish();
