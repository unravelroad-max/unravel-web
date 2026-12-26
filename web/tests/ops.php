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
    'state' => 'Himachal Pradesh', 'pincode' => '175131', 'gstin' => '02ABCDE1234F1Z5', 'vehicle_state' => 'ZZ', 'account_status' => 'pending',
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
    'sell_paise' => 100000, 'status' => 'pending', 'auto_live_at' => $ago(-40), 'created_at' => $ago(8)]);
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
    $rateRow($double, ['status' => 'approved', 'decided_at' => $ago(30), 'created_at' => $ago(50), 'auto_live_at' => $ago(2)]);
    $rateRow($double, ['valid_from' => date('Y-m-d', strtotime('+90 days')), 'regular_paise' => 150000, 'net_paise' => 117000, 'sell_paise' => 130000,
        'weekend_regular_paise' => 180000, 'weekend_net_paise' => 139500, 'weekend_sell_paise' => 155000, 'auto_live_at' => $ago(-5), 'created_at' => $ago(43)]);
    $rateRow($dorm, ['regular_paise' => 60000, 'net_paise' => 45000, 'sell_paise' => 50000, 'auto_live_at' => $ago(3), 'created_at' => $ago(51)]);
    $rateRow($attic, ['regular_paise' => 200000, 'net_paise' => 171000, 'sell_paise' => 190000, 'auto_live_at' => $ago(-41), 'created_at' => $ago(7)]);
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
foreach (['/ops/', '/ops/owners/', '/ops/owner/?id=' . $v0, '/ops/stays/', '/ops/stay/?id=1', '/ops/prices/', '/ops/logout/', '/ops/no-such-page/'] as $path) {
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
ok(str_contains($r['body'], 'autocomplete="current-password"') && !str_contains($r['body'], 'Work list'), 'it has the password field and shows no panel links');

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
ok($r['status'] === 200 && str_contains($r['body'], '<h1>Work list</h1>') && str_contains($r['headers']['cache-control'] ?? '', 'no-store'), 'the work list opens, and is never stored');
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
    '/ops/prices/' => ['do' => 'approve', 'rate' => $rx],
    '/ops/prices/?x=1' => ['do' => 'decline', 'rate' => $rx],
    '/ops/logout/' => [],
];
$state = fn(): array => [$val('SELECT CONCAT(account_status, pipeline) FROM vendors WHERE id = ?', [$vx]), $val('SELECT CONCAT(public_title, status) FROM stays WHERE id = ?', [$sx]),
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
same(404, $c->get('/ops/owner/?id=' . $vn)['status'], 'a vendor with no partner account is not an owner page');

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

$waiting = $rateRow($R1, ['auto_live_at' => $ago(-1)]);
ok(in_array('No live price', $has($live()), true), 'a proposal still inside its 48 hours is not a live price');
$pdo->prepare('UPDATE stay_rates SET auto_live_at = ? WHERE id = ?')->execute([$ago(1), $waiting]);
same(['No photo.'], $has($live()), 'once its time has passed it is live by itself, and only the photo is missing');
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
$older   = $rateRow($R1, ['status' => 'approved', 'decided_at' => $ago(100), 'created_at' => $ago(120), 'auto_live_at' => $ago(72), 'valid_from' => date('Y-m-d', strtotime('-30 days'))]);
$asked   = $ago(43);
$fresh   = $rateRow($R1, ['regular_paise' => 150000, 'net_paise' => 117000, 'sell_paise' => 130000, 'weekend_regular_paise' => 180000, 'weekend_net_paise' => 139500, 'weekend_sell_paise' => 155000, 'auto_live_at' => $ago(-5), 'created_at' => $asked]);
$selfLiv = $rateRow($R2, ['regular_paise' => 60000, 'net_paise' => 45000, 'sell_paise' => 50000, 'auto_live_at' => $ago(3), 'created_at' => $ago(51)]);
$third   = $rateRow($R2, ['regular_paise' => 60000, 'net_paise' => 46000, 'sell_paise' => 55000, 'auto_live_at' => $ago(-30), 'created_at' => $ago(18)]);
$r    = $c->get('/ops/prices/');
$card = fn(int $id): string => preg_match('#<article class="ur-panel ops-block" id="rate-' . $id . '">(.*?)</article>#s', $r['body'], $m) ? plain($m[1]) : '';
$f    = $card($fresh);
foreach ([ur_stay_code($A), 'Double room', 'the owner calls it “Zarkonia Deluxe Suite”', 'Starts ' . ur_ops_date($TODAY), 'Owner’s regular price ₹1,500', 'Owner receives ₹1,170', 'Traveller pays ₹1,300', 'Our share ₹130 (10%)',
    'Weekend: regular ₹1,800', 'Weekend: owner receives ₹1,395', 'Weekend: traveller pays ₹1,550', 'Weekend: our share ₹155 (10%)', 'Proposed ' . ur_ops_when($asked), 'Goes live by itself in 5 h (', 'Approve as it is'] as $want) {
    ok(str_contains($f, $want), "a waiting proposal shows: $want", $f);
}
$g = $card($selfLiv);
ok(str_contains($g, 'ALREADY LIVE: went live by itself 3 h ago') && str_contains($g, 'Approve as it is') && str_contains($g, 'Decline (takes it off the site)'), 'a proposal past its time is marked ALREADY LIVE and can still be approved or declined', $g);
$at = fn(int $id): int => (int) strpos($r['body'], 'id="rate-' . $id . '"');
ok($at($selfLiv) < $at($fresh) && $at($fresh) < $at($third) && $at($third) < $at($older), 'order: already live first, then waiting with the soonest first, then approved');
ok(str_contains($card($older), 'Take this price down') && !str_contains($card($older), 'Approve as it is'), 'an approved price can only be taken down');
$h = $c->get('/ops/')['body'];
ok(str_contains($h, 'Already live by itself, 3 h ago') && str_contains($h, 'Goes live by itself in 5 h<') && strpos($h, 'rate-' . $selfLiv) < strpos($h, 'rate-' . $fresh), 'the work list shows both, the one already live first');
$prices = function () use ($public): array {
    $out = [];
    foreach ($public()[0]['rooms'] ?? [] as $room) {
        $out[$room['name']] = [$room['price'], $room['weekend_price']];
    }
    return $out;
};
same(['Double room' => [100000, null], 'Bed in a 6-bed dorm' => [50000, null]], $prices(), 'the public sees the approved price and the one that went live by itself; not the two still waiting');

group('Prices: approve');
$sent = count($mails());
$r    = $c->post('/ops/prices/', ['do' => 'approve', 'rate' => $fresh]);
$row  = $one('SELECT status, decided_at, sell_paise FROM stay_rates WHERE id = ?', [$fresh]);
ok($r['status'] === 303 && $row['status'] === 'approved' && abs(strtotime($row['decided_at']) - time()) < 30 && (int) $row['sell_paise'] === 130000, 'approve as it is: approved, with the time of the decision', $row);
same(['Double room' => [130000, 155000], 'Bed in a 6-bed dorm' => [50000, null]], $prices(), 'the public price of the double room is the new one, with its weekend price');
$mail = $mails()[$sent] ?? '';
ok(count($mails()) === $sent + 1 && str_contains($mail, 'To: quillon@example.test') && str_contains($mail, 'Subject: Your price for ' . ur_stay_code($A) . ' is approved') && str_contains($mail, 'you receive ₹1,170 a night (₹1,395 on Friday and Saturday nights), and travellers pay ₹1,300 a night (₹1,550'), 'the owner is emailed both figures', $mail);
same(2, count(array_filter(explode("\n", explode("\n\n", $mail, 2)[1] ?? ''), 'strlen')), 'the email is a subject and two plain lines');
$r = $c->post('/ops/prices/', ['do' => 'approve', 'rate' => $fresh]);
ok($r['status'] === 422 && str_contains(alert_text($r), 'already decided') && count($mails()) === $sent + 1, 'approving it again: refused, no second email');

group('Prices: decline');
$sent = count($mails());
$r    = $c->post('/ops/prices/', ['do' => 'decline', 'rate' => $selfLiv, 'reason' => 'This is above what the dorm sells for on other sites']);
same([303, 'declined'], [$r['status'], $val('SELECT status FROM stay_rates WHERE id = ?', [$selfLiv])], 'declining the proposal that had gone live by itself');
same(['Double room' => [130000, 155000]], $prices(), '... takes its price off the site: the dorm bed, which has no other live price, is gone');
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
$wk = $rateRow($R1, ['regular_paise' => 150000, 'net_paise' => 117000, 'sell_paise' => 130000, 'weekend_regular_paise' => 180000, 'weekend_net_paise' => 139500, 'weekend_sell_paise' => 155000]);
ok($try($wk, ['sell' => '1300'])[0] === 422, 'a proposal with weekend figures needs the weekend price too');
[$code, $t] = $try($wk, ['sell' => '1300', 'weekend_sell' => '1500']);
ok($code === 422 && str_contains($t, 'The weekend traveller price ₹1,500 leaves us less than 8%') && str_contains($t, '₹1,517'), 'the weekend price is held to the floor too', $t);
[$code, $t] = $try($wk, ['sell' => '1300', 'weekend_sell' => '1801']);
ok($code === 422 && str_contains($t, 'The weekend traveller price ₹1,801 is above'), '... and to the cap', $t);
[$code] = $try($wk, ['sell' => '1,400', 'weekend_sell' => '1700']);
same([303, ['status' => 'approved', 'sell_paise' => 140000, 'weekend_sell_paise' => 170000]], [$code, $one('SELECT status, sell_paise, weekend_sell_paise FROM stay_rates WHERE id = ?', [$wk])], 'weekday and weekend both changed and approved ("1,400" is read as 1400)');
same([140000, 170000], $prices()['Double room'] ?? null, 'the public pays those');
same(422, $try($wk, ['sell' => '1450', 'weekend_sell' => '1700'])[0], 'an approved price cannot be changed again: a change is a new proposal');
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
ok(str_contains($c->get('/ops/stays/')['body'], 'hidden name: Zarkonia Heights Lodge') && str_contains($c->get('/ops/owners/')['body'], 'Waiting for approval'), 'the stays list shows the hidden name beside the public title; the owners list shows each account\'s state');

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
$rateRow($rh, ['auto_live_at' => $ago(2)]);
$rateRow($rh, ['status' => 'approved', 'decided_at' => $NOW]);
$vp = $vendor(['name' => 'Pending ' . HOSTILE]);
$loginRow($vp, 'p@example.test', false);
foreach (['/ops/', '/ops/owners/', '/ops/owner/?id=' . $vh, '/ops/owner/?id=' . $vp, '/ops/stays/', '/ops/stay/?id=' . $sh, '/ops/prices/'] as $path) {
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
