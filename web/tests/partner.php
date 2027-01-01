<?php
/* Tests for the owner (partner) side: sign-up, logins, the dashboard and who may touch what. From web/:

     php tests/partner.php
     UR_TEST_DB='host=127.0.0.1;port=33062;name=ur_test_partner;user=root;pass=...' php tests/partner.php

   The first form runs only the checks that need no database. The second also drives the pages on a
   throwaway local server against a real MariaDB or MySQL that has "new DOCS/schema.sql" and
   db/stays.sql imported. Its name must contain "test": this file EMPTIES the stay tables, the owner
   logins and the vendors table. Emails are written to files, never sent. Every name and number is made up. */
declare(strict_types=1);

require __DIR__ . '/lib.php';
require WEB . '/private_lib/partner.php';

/**
 * start_server() from lib.php, with the router: without it `php -S` knows no clean URL and answers
 * /partners/ with the home page. Stopped with the rest when the run ends.
 */
function routed_server(string $root): array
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

/** A valid sign-up form. */
function form(array $over = []): array
{
    return $over + [
        'owner_name' => 'Zubeida Testwala', 'property_name' => 'Testwala Riverside Home', 'kind' => 'homestay', 'whatsapp' => '98123 00011',
        'email' => 'Owner.A@Example.test', 'password' => 'correct horse 1', 'address_line' => '12 Testing Lane, Old Town', 'town' => 'Manali',
        'district' => 'Kullu', 'state' => 'Himachal Pradesh', 'pincode' => '175131', 'rooms_count' => '6', 'gstin' => '', 'reg_number' => '',
        'terms' => '1', 'hp_website' => '',
    ];
}

// ---------------------------------------------------------------------------------------------
group('GST number: shape and check character');
ok(ur_partner_gstin_ok('27AAPFU0939F1ZV'), 'a real-shaped number with the right check character is accepted');
ok(ur_partner_gstin_ok('29AAGCB7383J1Z4'), '... and a second one');
ok(!ur_partner_gstin_ok('27AAPFU0939F1ZW'), 'the same number with a wrong check character is refused');
ok(!ur_partner_gstin_ok('27AAPFU0939F1VZ'), 'two characters swapped: refused');
ok(!ur_partner_gstin_ok('27AAPFU0939F1Z'), '14 characters: refused');
ok(!ur_partner_gstin_ok('27AAPFU0939F1ZVX'), '16 characters: refused');
ok(!ur_partner_gstin_ok('2AAAPFU0939F1ZV') && !ur_partner_gstin_ok('27AAPF10939F1ZV') && !ur_partner_gstin_ok('27AAPFU0939F1YV'), 'a letter where a digit belongs, a digit in the PAN letters, no "Z" in place 14: refused');
ok(!ur_partner_gstin_ok('27aapfu0939f1zv'), 'lower case is not a GST number (the form turns it to upper case first)');

group('Security: links in emails, password work');
$_SERVER['HTTP_HOST'] = 'evil.example';
same(UR_ORIGIN, ur_partner_origin(), 'a link in an email never follows the Host header a request claims (only PHP\'s own local server does)');
unset($_SERVER['HTTP_HOST']);
same(password_get_info(UR_AUTH_DUMMY)['options'], password_get_info(ur_auth_hash('x'))['options'], 'a wrong email costs the same password work as a wrong password');
ok(!password_verify('', UR_AUTH_DUMMY) && password_verify('x', ur_auth_hash('x')), '... and the stand-in hash matches nothing');

group('Sign-up: every rule');
[$e, $row] = ur_partner_signup_check(form(['gstin' => '27aapfu0939f1zv', 'reg_number' => 'HP/HS/2024/118']));
same([], $e, 'a complete form has nothing to fix');
same(['Testwala Riverside Home', 'homestay', 'Himachal Pradesh', 'Manali', 'Zubeida Testwala', '+919812300011', 'owner.a@example.test', '27AAPFU0939F1ZV', 6, '12 Testing Lane, Old Town', 'Kullu', 'Himachal Pradesh', '175131', 'HP/HS/2024/118'],
    [$row['name'], $row['kind'], $row['region'], $row['town'], $row['contact_name'], $row['whatsapp'], $row['email'], $row['gstin'], $row['rooms_count'], $row['address_line'], $row['district'], $row['state'], $row['pincode'], $row['reg_number']],
    'the row: phone as +91…, email in lower case, GST number in upper case, region is the state');
same([null, null], [ur_partner_signup_check(form())[1]['gstin'], ur_partner_signup_check(form())[1]['reg_number']], 'an empty GST number and registration number are stored as nothing');
$bad = [
    'owner_name'    => ['', 'A', str_repeat('a', 61), '=cmd()', '<b>Asha</b>'],
    'property_name' => ['', 'X', str_repeat('p', 121)],
    'kind'          => ['', 'palace', 'cab'],
    'whatsapp'      => ['', '12345', '5812300011', '98123000111', 'call 9812300011'],
    'email'         => ['', 'not-an-email', 'a@b', 'two@@example.test', '"a>,evil@y.example"@x.example', str_repeat('a', 112) . '@example.test'],
    'password'      => ['', 'short', '123456789', str_repeat('x', 73)],
    'address_line'  => ['', 'abc', str_repeat('a', 201)],
    'town'          => ['', 'M', str_repeat('t', 61)],
    'district'      => ['', 'K', str_repeat('d', 61)],
    'state'         => ['', 'Atlantis', 'himachal pradesh'],
    'pincode'       => ['', '17513', '1751311', '075131', '17513a'],
    'rooms_count'   => ['', '0', '256', '-3', '2.5', 'six'],
    'gstin'         => ['27AAPFU0939F1ZW', '27AAPFU0939F1Z', 'ABCDEFGHIJKLMNO'],
    'reg_number'    => [str_repeat('r', 41)],
    'terms'         => ['', '0', 'no'],
];
foreach ($bad as $field => $values) {
    $missed = [];
    foreach ($values as $v) {
        $errs = ur_partner_signup_check(form([$field => $v]))[0];
        if (array_keys($errs) !== [$field]) {
            $missed[] = $v;
        }
    }
    same([], $missed, "$field: " . count($values) . ' wrong values are each refused, and only that field is blamed');
}
ok(array_keys(ur_partner_signup_check(['password' => ['x']] + form())[0]) === ['password'] && array_keys(ur_partner_signup_check(['email' => ['x']] + form())[0]) === ['email'], 'a field sent as a list is refused, not a crash');
same([], ur_partner_signup_check(form(['owner_name' => 'रीना शर्मा', 'whatsapp' => '+91 98123-00011', 'password' => str_repeat('x', 72), 'rooms_count' => '255']))[0], 'accepted: a name in Devanagari, a phone with +91 and a dash, a 72-character password, 255 rooms');
ok(ur_partner_password_ok('ten chars!') && !ur_partner_password_ok('nine char') && !ur_partner_password_ok(1234567890), 'a password is 10 characters or more, and text');
same(count(UR_PARTNER_STATES), count(array_unique(UR_PARTNER_STATES)), 'the list of states and union territories has no repeats');
ok(count(UR_PARTNER_STATES) === 36 && max(array_map('strlen', UR_PARTNER_STATES)) <= 40, '36 states and union territories, each fits the 40-character column');
same('2028-06-24', ur_partner_last_day('2026-12-24'), 'prices and sold-out dates may start up to 18 months ahead');

if (!getenv('UR_TEST_DB')) {
    echo "\n(skipped: everything that needs the database and the pages. Set UR_TEST_DB to run it.)\n";
    finish();
}

// ---------------------------------------------------------------------------------------------
parse_str(str_replace(';', '&', (string) getenv('UR_TEST_DB')), $dbc);
$dbc += ['host' => '127.0.0.1', 'port' => '3306', 'name' => '', 'user' => '', 'pass' => ''];
group('Pages: setup');
if (!str_contains($dbc['name'], 'test')) {
    ok(false, 'UR_TEST_DB names a database with "test" in its name (this run empties the owner and stay tables)', $dbc['name']);
    finish();
}
$root = new_root(['secret' => 'partner-test-secret-0123456789abcdef', 'mail' => ['transport' => 'file'], 'db' => $dbc]);
$pdo  = ur_db(ur_config());
foreach (['notices', 'stay_blocks', 'stay_rates', 'stay_photos', 'stay_private', 'stay_rooms', 'stays', 'vendor_users', 'vendors'] as $table) {
    $pdo->exec('DELETE FROM ' . $table);
}
$s = routed_server($root);

$one = function (string $sql, array $args = []) use ($pdo) { $q = $pdo->prepare($sql); $q->execute($args); return $q->fetch(); };
$val = function (string $sql, array $args = []) use ($pdo) { $q = $pdo->prepare($sql); $q->execute($args); return $q->fetchColumn(); };
$run = function (string $sql, array $args = []) use ($pdo): int { $q = $pdo->prepare($sql); $q->execute($args); return (int) $pdo->lastInsertId(); };
$recent = fn(?string $t, int $shift = 0) => $t !== null && abs(strtotime($t) - time() - $shift) <= 30;

/** One browser: its session cookie. */
function client(): array
{
    return ['cookie' => ''];
}
/** A request as that browser. A POST carries the session's token unless 'csrf' says otherwise. */
function go(array $s, array &$c, string $method, string $path, array $form = [], array $opts = []): array
{
    if ($method === 'POST') {
        $form += ['csrf' => tok($c)];
        $opts += ['form' => $form];
    }
    $opts['headers'] = $c['cookie'] !== '' ? ['Cookie: ur_sid=' . $c['cookie']] : [];
    $r = http($s, $method, $path, $opts);
    if (preg_match('/ur_sid=([^;]+)/', $r['headers']['set-cookie'] ?? '', $m)) {
        $c['cookie'] = $m[1];
    }
    return $r;
}
/** The token of a browser's session, worked out the way auth.php does. */
function tok(array $c): string
{
    return hash_hmac('sha256', 'csrf:' . $c['cookie'], ur_secret());
}
/** A browser that has a session (so a token) but no login. */
function fresh(array $s): array
{
    $c = client();
    go($s, $c, 'GET', '/partner/login/');
    return $c;
}
function signup(array $s, array &$c, array $over = [], int $age = 5): array
{
    $t = ur_form_token(time() - $age);
    return go($s, $c, 'POST', '/partners/', form($over) + ['form_ts' => (string) $t['ts'], 'form_sig' => $t['sig']]);
}
function login(array $s, string $root, string $email, string $password): array
{
    reset_rate($root);
    $c = fresh($s);
    $r = go($s, $c, 'POST', '/partner/login/', ['email' => $email, 'password' => $password]);
    return $c + ['status' => $r['status'], 'to' => $r['headers']['location'] ?? '', 'body' => $r['body']];
}
/** The newest email to $to: [whole text, the link token in it]. */
function mail_to(string $root, string $to): array
{
    foreach (array_reverse(outbox($root)) as $m) {
        if (preg_match('/^To: ' . preg_quote($to, '/') . '$/m', $m)) {
            preg_match('#/partner/(?:verify|reset)/\?t=([0-9a-f]{32})#', $m, $t);
            return [$m, $t[1] ?? ''];
        }
    }
    return ['', ''];
}
$founder = 'adi@unraveledroad.com';
$text    = fn(string $html): string => trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5)));

// ---------------------------------------------------------------------------------------------
group('Public page /partners/');
$c = client();
$r = go($s, $c, 'GET', '/partners/');
ok($r['status'] === 200 && $c['cookie'] !== '' && csrf_in($r['body']) === tok($c), '200, with a session and that session\'s token in the form');
ok(!isset($r['headers']['x-robots-tag']) && str_contains($r['body'], '<link rel="canonical" href="https://unraveledroad.com/partners/">') && !str_contains($r['body'], 'name="robots"'), 'it may be indexed: a canonical link, no noindex');
ok(str_contains($r['headers']['cache-control'] ?? '', 'no-store'), 'it is never cached (it carries a token)');
$t = $text($r['body']);
ok(str_contains($t, 'Nothing you type goes straight on the site: we approve every price first, and email you when we do.') && str_contains($t, 'Your stay appears on the site only after that visit, with our photos.')
    && str_contains($t, 'Travellers see your area, not your name or address, until their booking is confirmed.') && str_contains($t, 'How and when you are paid is agreed with you in writing before your first booking.')
    && str_contains($t, 'It must be lower than your regular price.') && str_contains($t, 'We add our share and set the traveller’s price.'), 'it says how the price, the visit, the hidden address and payment work');
ok(str_contains($t, 'Partner terms (draft p2)') && str_contains($t, 'The founder has not confirmed these terms yet.') && str_contains($t, 'A price you proposed holds for every booking already confirmed at it.'), 'the partner terms are there, marked as a draft');
ok(!preg_match('/name="terms"[^>]*checked/', $r['body']) && substr_count($r['body'], 'name="terms"') === 1, 'the terms box is not ticked');
ok(substr_count($r['body'], '<option') >= 36 + 5 && str_contains($r['body'], '>Hostel or dormitory</option>') && str_contains($r['body'], '>Ladakh</option>'), 'the kinds and the states are choices');
function csrf_in(string $html): string
{
    return preg_match('/name="csrf" value="([0-9a-f]{64})"/', $html, $m) ? $m[1] : '';
}

group('Sign-up: the happy path');
reset_rate($root);
$a = client();
go($s, $a, 'GET', '/partners/');
$r = signup($s, $a, ['gstin' => '27aapfu0939f1zv', 'reg_number' => 'HP/HS/2024/118']);
same([303, '/partners/?sent=1#signup'], [$r['status'], $r['headers']['location'] ?? ''], 'a good form: sent on to /partners/?sent=1');
$sentPage = go($s, $a, 'GET', '/partners/?sent=1');
ok($sentPage['status'] === 200 && str_contains($sentPage['body'], 'Check your email') && !str_contains($sentPage['body'], 'name="password"'), 'that page says "Check your email" and has no form');
$v = $one('SELECT * FROM vendors WHERE email = ?', ['owner.a@example.test']);
same(['Testwala Riverside Home', 'homestay', 'Himachal Pradesh', 'Manali', 'Zubeida Testwala', '+919812300011', '27AAPFU0939F1ZV', 6, 'found', '12 Testing Lane, Old Town', 'Kullu', 'Himachal Pradesh', '175131', 'HP/HS/2024/118', 'pending', 'p2'],
    $v ? [$v['name'], $v['kind'], $v['region'], $v['town'], $v['contact_name'], $v['whatsapp'], $v['gstin'], (int) $v['rooms_count'], $v['pipeline'], $v['address_line'], $v['district'], $v['state'], $v['pincode'], $v['reg_number'], $v['account_status'], $v['terms_version']] : null,
    'vendors row: every column from the form, account_status pending, pipeline found, terms p2');
ok($v && $recent($v['terms_accepted_at']) && $v['notes'] === null && $v['red_flags'] === null, 'the time the terms were accepted is now, in Jaipur time; our own columns are untouched');
$u = $one('SELECT * FROM vendor_users WHERE email = ?', ['owner.a@example.test']);
[$mail, $verifyA] = mail_to($root, 'owner.a@example.test');
ok($u && (int) $u['vendor_id'] === (int) $v['id'] && password_verify('correct horse 1', $u['password_hash']) && $u['email_verified_at'] === null && (int) $u['session_epoch'] === 0, 'vendor_users row: lower-case email, a password hash, email not confirmed yet');
ok($verifyA !== '' && $u['verify_token_hash'] === hash('sha256', $verifyA) && !str_contains(json_encode($u), $verifyA), 'the email to the owner carries the link; the table holds only the hash of its token');
ok(str_contains($mail, $s['base'] . '/partner/verify/?t=' . $verifyA) && str_contains($mail, 'Subject: Confirm your email'), 'the link points at this site\'s /partner/verify/');
[$note] = mail_to($root, $founder);
ok(str_contains($note, 'New stay owner signed up') && str_contains($note, 'Testwala Riverside Home') && str_contains($note, 'Manali, Kullu, Himachal Pradesh'), 'the founder is told a new owner signed up');
ok(!str_contains($note, 'owner.a@example.test') && !str_contains($note, '9812300011') && !str_contains($note, $verifyA) && !str_contains($note, 'correct horse'), '... without the owner\'s email, phone, link or password in that email');
same(2, count(outbox($root)), 'two emails in all');

group('Sign-up: an email that already has an account');
$b = client();
go($s, $b, 'GET', '/partners/');
$r2 = signup($s, $b, ['email' => 'OWNER.A@example.TEST', 'owner_name' => 'Someone Else', 'property_name' => 'Another Place', 'password' => 'a different password']);
same([303, '/partners/?sent=1#signup'], [$r2['status'], $r2['headers']['location'] ?? ''], 'the same status and the same address as a new sign-up');
$sent2 = go($s, $b, 'GET', '/partners/?sent=1');
$strip = fn(string $html): string => preg_replace('/name="(csrf|form_ts|form_sig)" value="[^"]*"/', '', $html);
ok($sent2['status'] === 200 && $strip($sent2['body']) === $strip($sentPage['body']), 'the page after it is the same, character for character');
same([1, 1], [(int) $val('SELECT COUNT(*) FROM vendors'), (int) $val('SELECT COUNT(*) FROM vendor_users')], 'no second account, and the first is not changed');
ok(password_verify('correct horse 1', (string) $val('SELECT password_hash FROM vendor_users')) && $val('SELECT name FROM vendors') === 'Testwala Riverside Home', '... its password and details are as they were');
[$dup] = mail_to($root, 'owner.a@example.test');
ok(str_contains($dup, 'Subject: You already have a') && str_contains($dup, '/partner/forgot/') && !str_contains($dup, '/partner/verify/'), 'that address is emailed "you already have an account"');
same(3, count(outbox($root)), 'and the founder is not told again');

group('Sign-up: refused forms');
reset_rate($root);
$n = fn() => (int) $val('SELECT COUNT(*) FROM vendor_users');
$c = client();
go($s, $c, 'GET', '/partners/');
$r = signup($s, $c, ['email' => 'new@example.test', 'owner_name' => '<b>Asha</b>', 'pincode' => '12', 'gstin' => '27AAPFU0939F1ZW', 'terms' => '', 'password' => 'short']);
ok($r['status'] === 422 && $n() === 1, 'five wrong answers: 422 and nothing saved');
ok(str_contains($r['body'], 'This GST number is not valid.') && str_contains($r['body'], 'Enter the 6-digit PIN code') && str_contains($r['body'], 'Use a password of 10 to 72 characters') && str_contains($r['body'], 'Tick the box to accept the partner terms'), 'each message is on the page');
ok(str_contains($r['body'], 'value="&lt;b&gt;Asha&lt;/b&gt;"') && !str_contains($r['body'], '<b>Asha</b>') && str_contains($r['body'], 'value="new@example.test"') && str_contains($r['body'], '<option value="Himachal Pradesh" selected>'), 'what was typed is kept, and escaped');
ok(!str_contains($r['body'], 'short') && !preg_match('/name="terms"[^>]*checked/', $r['body']), 'the password is not printed back and the terms box is not ticked again');
ok(substr_count($r['body'], ' autofocus') === 1 && preg_match('/name="owner_name"[^>]*aria-invalid="true" autofocus/', $r['body']) === 1 && substr_count($r['body'], 'aria-invalid="true"') === 5, 'the first wrong field takes the focus; all five are marked');
$r = signup($s, $c, ['email' => 'new@example.test'], 1);
ok($r['status'] === 422 && $n() === 1 && str_contains($r['body'], 'That was sent very quickly.') && str_contains($r['body'], 'value="new@example.test"'), 'sent within 3 seconds of the page being made: refused, what was typed is kept');
$r = go($s, $c, 'POST', '/partners/', form(['email' => 'new@example.test']));
ok($r['status'] === 422 && $n() === 1, 'sent without the signed form token: refused');
$r = signup($s, $c, ['email' => 'bot@example.test', 'hp_website' => 'https://spam.example']);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/partners/?sent=1#signup' && $n() === 1 && mail_to($root, 'bot@example.test')[0] === '', 'the hidden field filled: the usual answer, no account, no email');
$t = ur_form_token(time() - 5);
$signed = ['form_ts' => (string) $t['ts'], 'form_sig' => $t['sig']];
$r = go($s, $c, 'POST', '/partners/', form(['email' => 'new@example.test', 'csrf' => '']) + $signed);
ok($r['status'] === 403 && $n() === 1 && str_contains($r['body'], 'Nothing was saved.') && preg_match('/role="alert" tabindex="-1" autofocus/', $r['body']) === 1, 'no session token: 403, nothing saved, and the line that says so takes the focus');
$other = fresh($s);
$r = go($s, $c, 'POST', '/partners/', form(['email' => 'new@example.test', 'csrf' => tok($other)]) + $signed);
ok($r['status'] === 403 && $n() === 1, 'another session\'s token: 403');
$r = go($s, $c, 'POST', '/partners/', form(['email' => 'new@example.test']) + $signed, ['origin' => 'https://evil.example']);
ok($r['status'] === 403 && $n() === 1, 'sent from another site: 403');

group('Sign-up from an invitation');
reset_rate($root);
$invited = function (string $email, string $until = '+14 days') use ($run): array {
    [$raw, $stored] = ur_auth_token();
    return [$raw, $run("INSERT INTO vendors (name, kind, region, state, town, email, pipeline, notes, invite_token_hash, invite_sent_at, invite_expires_at) VALUES ('Quiet Orchard', 'homestay', 'Sikkim', 'Sikkim', 'Yuksom', ?, 'called', 'ours', ?, NOW(), ?)",
        [$email, $stored, date('Y-m-d H:i:s', strtotime($until))])];
};
[$raw, $iv] = $invited('invited@example.test');
$run("UPDATE vendors SET checks = 'call,place,papers,owner' WHERE id = ?", [$iv]);
$i = client();
$r = go($s, $i, 'GET', '/partners/?invite=' . $raw);
ok($r['status'] === 200 && str_contains($r['body'], 'We invited you.') && str_contains($r['body'], 'value="Quiet Orchard"') && str_contains($r['body'], 'value="invited@example.test"') && str_contains($r['body'], ' readonly') && !str_contains($r['body'], '>ours<') && !str_contains($r['body'], '"ours"'), 'the link opens the form with what we know filled in, and none of our own notes');
$count = (int) $val('SELECT COUNT(*) FROM vendors');
$r = signup($s, $i, ['invite' => $raw, 'email' => 'someone.else@example.test', 'property_name' => 'Quiet Orchard Homestay']);
$row = $one('SELECT * FROM vendors WHERE id = ?', [$iv]);
same([303, $count, 'pending', 'Quiet Orchard Homestay', 'invited@example.test', null, 'called', 'ours'], [$r['status'], (int) $val('SELECT COUNT(*) FROM vendors'), $row['account_status'], $row['name'], $row['email'], $row['invite_token_hash'], $row['pipeline'], $row['notes']],
    'sending it fills in the record we had, keeps the invited address whatever is posted, uses the link up, and still waits for our approval');
same('', $row['checks'], 'what we ticked before they sent their details has to be checked again');
ok($recent($val('SELECT email_verified_at FROM vendor_users WHERE vendor_id = ?', [$iv])), 'the email counts as confirmed: the link reached them there');
same('Accepted the invitation and sent their details.', $val('SELECT note FROM vendor_events WHERE vendor_id = ?', [$iv]), 'it is in the history');
ok(!str_contains(mail_to($root, 'invited@example.test')[0], '/partner/verify/') && str_contains(mail_to($root, $founder)[0], 'You invited them'), 'no confirm link is sent; the founder is told an invited owner answered');
$r = go($s, $i, 'GET', '/partners/?invite=' . $raw);
ok($r['status'] === 200 && str_contains($r['body'], 'has been used already') && !str_contains($r['body'], 'Quiet Orchard') && !str_contains($r['body'], ' readonly'), 'the used link gives an empty form and says so');
$r = signup($s, $i, ['invite' => $raw, 'email' => 'again@example.test']);
same([410, 0], [$r['status'], (int) $val('SELECT COUNT(*) FROM vendor_users WHERE email = ?', ['again@example.test'])], 'posting with a used link: 410, nothing saved');
[$late, $lateId] = $invited('late@example.test', '-1 minute');
same([410, 0], [signup($s, $i, ['invite' => $late, 'email' => 'late@example.test'])['status'], (int) $val('SELECT COUNT(*) FROM vendor_users WHERE email = ?', ['late@example.test'])], 'an expired link: 410, nothing saved');
[$old, $swapId] = $invited('swap@example.test');
$held = ur_partner_invite($pdo, $old, date('Y-m-d H:i:s'));
$run('UPDATE vendors SET invite_token_hash = ? WHERE id = ?', [ur_auth_token()[1], $swapId]);
$swap = ['name' => 'Swap', 'email' => 'swap@example.test', 'password' => 'x'];
same([null, 0], [ur_partner_signup_save($pdo, $swap, 'hash', date('Y-m-d H:i:s'), $held), (int) $val('SELECT COUNT(*) FROM vendor_users WHERE email = ?', ['swap@example.test'])], 'a link replaced while the form was being sent saves nothing');
$run('DELETE FROM vendors WHERE id = ?', [$swapId]);
$r = go($s, $i, 'GET', '/partners/?invite[]=x');
ok($r['status'] === 200 && !str_contains($r['body'], 'invitation link'), 'a list instead of a link is ignored');
$run('DELETE FROM vendor_users WHERE vendor_id = ?', [$iv]);
$run('DELETE FROM vendors WHERE id IN (?, ?)', [$iv, $lateId]);

group('Confirming the email');
$r = go($s, $c, 'GET', '/partner/verify/?t=' . str_repeat('0', 32));
ok($r['status'] === 404 && $val('SELECT email_verified_at FROM vendor_users') === null, 'a made-up link confirms nothing');
$r = go($s, $c, 'GET', '/partner/verify/?t=' . $verifyA);
ok($r['status'] === 200 && str_contains($r['body'], 'Confirm my email') && $val('SELECT email_verified_at FROM vendor_users') === null, 'opening the link only shows a button: a mail scanner confirms nothing');
same([403, null], [go($s, $c, 'POST', '/partner/verify/', ['t' => $verifyA, 'csrf' => 'x'])['status'], $val('SELECT email_verified_at FROM vendor_users')], 'nor does a form that is not ours');
$r = go($s, $c, 'POST', '/partner/verify/', ['t' => $verifyA]);
$u = $one('SELECT * FROM vendor_users');
ok($r['status'] === 200 && str_contains($r['body'], 'Your email is confirmed') && $recent($u['email_verified_at']) && $u['verify_token_hash'] === null, 'the button confirms the email and the token is cleared');
$r = go($s, $c, 'GET', '/partner/verify/?t=' . $verifyA);
ok($r['status'] === 404 && str_contains($r['body'], 'does not work any more') && go($s, $c, 'POST', '/partner/verify/', ['t' => $verifyA])['status'] === 404, 'the link works once');
ok(go($s, $c, 'GET', '/partner/verify/')['status'] === 404 && go($s, $c, 'GET', '/partner/verify/?t[]=x')['status'] === 404, 'no token, or a token sent as a list: the same plain answer');

group('Logging in');
reset_rate($root);
$c2 = client();
go($s, $c2, 'GET', '/partners/');
signup($s, $c2, ['email' => 'owner.b@example.test', 'owner_name' => 'Farrukh Nomansland', 'property_name' => 'Nomansland Hostel', 'kind' => 'hostel', 'whatsapp' => '9812300022', 'password' => 'battery staple 2']);
[, $verifyB] = mail_to($root, 'owner.b@example.test');
$wrongEmail = login($s, $root, 'nobody@example.test', 'correct horse 1');
$wrongPass  = login($s, $root, 'owner.a@example.test', 'wrong password!');
$unverified = login($s, $root, 'owner.b@example.test', 'battery staple 2');
$mask = fn(array $l): string => preg_replace('/value="[^"]*"/', '', $l['body']);
same([401, 401, 401], [$wrongEmail['status'], $wrongPass['status'], $unverified['status']], 'a wrong email, a wrong password and an unconfirmed email: all 401');
ok($mask($wrongEmail) === $mask($wrongPass) && $mask($wrongPass) === $mask($unverified) && str_contains($wrongPass['body'], 'do not match an account, or the email has not been confirmed yet'), 'and the same page for all three');
ok(!str_contains($wrongPass['body'], 'wrong password!') && str_contains($wrongPass['body'], 'value="owner.a@example.test"'), 'the email typed is kept, the password is not');
$bCheck = $wrongPass;
ok(go($s, $bCheck, 'GET', '/partner/')['status'] === 303, 'a failed login is not logged in');
$A = login($s, $root, 'Owner.A@Example.TEST ', 'correct horse 1');
same([303, '/partner/'], [$A['status'], $A['to']], 'the right email (any case) and password: sent to /partner/');
ok($recent($val('SELECT last_login_at FROM vendor_users WHERE email = ?', ['owner.a@example.test'])), 'last_login_at is set');
$r = go($s, $A, 'GET', '/partner/login/');
same([303, '/partner/'], [$r['status'], $r['headers']['location'] ?? ''], 'logged in already: the login page sends you home');
$anon = client();
$r = go($s, $anon, 'GET', '/partner/rooms/');
same([303, '/partner/login/'], [$r['status'], $r['headers']['location'] ?? ''], 'not logged in: every dashboard page sends you to the login page');
same([303, 303, 303, 303], array_map(fn($p) => go($s, $anon, 'GET', $p)['status'], ['/partner/', '/partner/rates/', '/partner/dates/', '/partner/profile/']), '... all of them');
same(404, go($s, $anon, 'GET', '/partner/nope/')['status'], 'a page that does not exist is a 404');

group('Logging in: slowed down after 8 tries');
reset_rate($root);
$c = fresh($s);
$codes = [];
for ($i = 0; $i < 9; $i++) {
    $codes[] = go($s, $c, 'POST', '/partner/login/', ['email' => 'owner.a@example.test', 'password' => $i === 8 ? 'correct horse 1' : 'guess number ' . $i])['status'];
}
same([401, 401, 401, 401, 401, 401, 401, 401, 429], $codes, 'eight wrong tries are answered; the ninth is 429 even with the right password');
ok(go($s, $c, 'GET', '/partner/')['status'] === 303, '... and it did not log in');
reset_rate($root);
ok(login($s, $root, 'owner.a@example.test', 'correct horse 1')['status'] === 303, 'the account itself is never locked: with the limit cleared it logs in at once');
reset_rate($root);
$c = client();
go($s, $c, 'GET', '/partners/');
$codes = [];
for ($i = 0; $i < 9; $i++) {
    $codes[] = signup($s, $c, ['email' => 'owner.a@example.test'])['status'];
}
same([303, 303, 303, 303, 303, 303, 303, 303, 429], $codes, 'sign-up: the ninth good form from one address in 10 minutes is 429');
reset_rate($root);
$codes = [];
for ($i = 0; $i < 9; $i++) {
    $codes[] = go($s, $c, 'POST', '/partner/forgot/', ['email' => 'nobody@example.test'])['status'];
}
same([303, 303, 303, 303, 303, 303, 303, 303, 429], $codes, 'forgot password: the ninth request is 429');
reset_rate($root);

group('Before approval: locked');
$r = go($s, $A, 'GET', '/partner/');
ok($r['status'] === 200 && str_contains($r['body'], 'Waiting for approval') && str_contains($r['body'], 'Testwala Riverside Home') && str_contains($r['body'], 'Until then the other pages are locked.'), 'home: says the account is waiting for approval');
ok(str_contains($r['headers']['cache-control'] ?? '', 'no-store') && ($r['headers']['x-robots-tag'] ?? '') === 'noindex' && str_contains($r['body'], '<meta name="robots" content="noindex">'), 'dashboard pages are no-store and noindex');
ok(!str_contains($r['body'], 'data-quote-open') && !str_contains($r['body'], 'ur-sheet') && !str_contains($r['body'], 'Get my quote') && !str_contains($r['body'], 'ur-bar') && !str_contains($r['body'], 'Plan my trip'), 'no quote sheet, bottom bar or "Plan my trip" on a dashboard page');
ok(preg_match_all('/<script(?![^>]*\bsrc=)[^>]*>/', $r['body']) === 1 && !preg_match('/\son[a-z]+="/', $r['body']) && !preg_match('#(src|href)="https?://(?!wa\.me|www\.instagram\.com)#', $r['body']), 'one inline script (the shared one), no inline handlers, nothing loaded from another site');
foreach (['rooms', 'rates', 'dates', 'profile'] as $p) {
    $r = go($s, $A, 'GET', "/partner/$p/");
    ok($r['status'] === 403 && str_contains($r['body'], 'This page opens when we have approved your account.') && !str_contains($r['body'], '<form class="ur-form'), "/partner/$p/ is locked, with the reason");
}
$r = go($s, $A, 'POST', '/partner/profile/', ['do' => 'whatsapp', 'whatsapp' => '9812300099']);
ok($r['status'] === 403 && $val('SELECT whatsapp FROM vendors WHERE email = ?', ['owner.a@example.test']) === '+919812300011', 'a change sent anyway is refused');

group('Approved, no listing yet');
$vidA = (int) $val('SELECT id FROM vendors WHERE email = ?', ['owner.a@example.test']);
$pdo->exec("UPDATE vendors SET account_status = 'approved' WHERE id = $vidA");
$r = go($s, $A, 'GET', '/partner/');
ok($r['status'] === 200 && str_contains($r['body'], 'Approved') && str_contains($r['body'], 'We are setting up your listing.'), 'home: approved, "We are setting up your listing"');
foreach (['rooms', 'rates', 'dates'] as $p) {
    $r = go($s, $A, 'GET', "/partner/$p/");
    ok($r['status'] === 200 && str_contains($r['body'], 'We are setting up your listing'), "/partner/$p/ says the same");
}
same(403, go($s, $A, 'POST', '/partner/rooms/', ['do' => 'add', 'name' => 'Ghost room', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '1', 'bathroom' => 'private'])['status'], 'a room cannot be added with no stay to put it in');
same(200, go($s, $A, 'GET', '/partner/profile/')['status'], 'the profile is open');

// The founder's panel creates the stay when it approves an owner. Here the test does.
$newStay = function (int $vendor, string $kind = 'homestay') use ($run, $pdo): int {
    $id = $run("INSERT INTO stays (vendor_id, code, kind, created_at) VALUES (?, ?, ?, NOW())", [$vendor, 'T' . bin2hex(random_bytes(4)), $kind]);
    $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([ur_stay_code($id), $id]);
    return $id;
};
$stayA = $newStay($vidA);
$codeA = ur_stay_code($stayA);

group('Rooms');
$r = go($s, $A, 'GET', '/partner/');
ok(str_contains($r['body'], 'Stay ' . $codeA) && str_contains($r['body'], 'Being set up'), 'home: the stay is "Being set up"');
$r = go($s, $A, 'GET', '/partner/rooms/');
ok($r['status'] === 200 && str_contains($r['body'], 'No rooms yet.') && str_contains($r['body'], 'Add a room or a dorm') && csrf_in($r['body']) === tok($A), 'the rooms page opens with the form and this session\'s token');
$room = ['do' => 'add', 'name' => 'Deluxe double <valley>', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '3', 'bathroom' => 'private'];
$r = go($s, $A, 'POST', '/partner/rooms/', $room);
$roomA = $one('SELECT * FROM stay_rooms WHERE stay_id = ?', [$stayA]);
same([303, '/partner/rooms/'], [$r['status'], $r['headers']['location'] ?? ''], 'a good room: saved, back to the list');
same(['Deluxe double <valley>', 'room_night', 2, 3, 'private', 0, 'proposed', null], $roomA ? [$roomA['name'], $roomA['unit'], (int) $roomA['max_guests'], (int) $roomA['units_total'], $roomA['bathroom'], (int) $roomA['women_only'], $roomA['status'], $roomA['public_name']] : null, 'the row: as typed, status proposed, no public name');
$roomA = (int) $roomA['id'];
$r = go($s, $A, 'GET', '/partner/rooms/');
ok(str_contains($r['body'], 'Deluxe double &lt;valley&gt;') && !str_contains($r['body'], '<valley>') && str_contains($r['body'], 'is added. Now propose a price for it.') && str_contains($r['body'], 'Waiting for our check'), 'it is listed (escaped) as waiting for our check, with a line saying it was added');
ok(!str_contains(go($s, $A, 'GET', '/partner/rooms/')['body'], 'is added. Now propose'), 'that line shows once');
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'add', 'name' => '6-bed dorm', 'unit' => 'bed_night', 'max_guests' => '6', 'units_total' => '6', 'bathroom' => 'shared', 'women_only' => '1']);
$dorm = $one("SELECT * FROM stay_rooms WHERE name = '6-bed dorm'");
same([303, 'bed_night', 1, 6, 'shared', 1], [$r['status'], $dorm['unit'], (int) $dorm['max_guests'], (int) $dorm['units_total'], $dorm['bathroom'], (int) $dorm['women_only']], 'a dorm sold by the bed: one person per bed whatever was typed, women only kept');
$dorm = (int) $dorm['id'];
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'add', 'name' => 'X', 'unit' => 'suite', 'max_guests' => '0', 'units_total' => '1000', 'bathroom' => 'none']);
ok($r['status'] === 422 && (int) $val('SELECT COUNT(*) FROM stay_rooms') === 2, 'a wrong room: 422, nothing saved');
ok(str_contains($r['body'], 'Enter a name for the room, in 2 to 80 characters') && str_contains($r['body'], 'Choose whether you sell it by the room or by the bed') && str_contains($r['body'], 'from 1 to 20') && str_contains($r['body'], 'from 1 to 999') && str_contains($r['body'], 'Choose private or shared')
    && substr_count($r['body'], ' autofocus') === 1 && preg_match('/name="name"[^>]*autofocus/', $r['body']) === 1 && str_contains($r['body'], 'value="1000"'), 'each message is by its field, the first field has the focus, what was typed is kept');
$r = go($s, $A, 'GET', '/partner/rooms/?edit=' . $roomA);
ok(str_contains($r['body'], 'Change this room') && str_contains($r['body'], 'value="Deluxe double &lt;valley&gt;"') && str_contains($r['body'], 'name="room" value="' . $roomA . '"'), 'the change form opens filled in');
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'save', 'room' => $roomA, 'name' => 'Deluxe double', 'unit' => 'room_night', 'max_guests' => '3', 'units_total' => '4', 'bathroom' => 'shared']);
same([303, 'Deluxe double', 3, 4, 'shared', 'proposed'], [$r['status'], ...array_values($one('SELECT name, max_guests, units_total, bathroom, status FROM stay_rooms WHERE id = ?', [$roomA]))], 'a proposed room can be changed');
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'save', 'room' => $roomA, 'name' => 'Deluxe double', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '3', 'bathroom' => 'private', 'status' => 'live', 'public_name' => 'Hacked', 'stay_id' => '999']);
same(['proposed', null, $stayA, 'private'], array_values($one('SELECT status, public_name, stay_id, bathroom FROM stay_rooms WHERE id = ?', [$roomA])), 'extra fields in the form (status, public_name, stay_id) are ignored');
$pdo->exec("UPDATE stay_rooms SET status = 'live', public_name = 'Double room' WHERE id = $roomA");
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'save', 'room' => $roomA, 'name' => 'Changed after live', 'unit' => 'room_night', 'max_guests' => '9', 'units_total' => '9', 'bathroom' => 'shared']);
ok($r['status'] === 403 && $val('SELECT name FROM stay_rooms WHERE id = ?', [$roomA]) === 'Deluxe double', 'once we have made it live it cannot be changed');
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'delete', 'room' => $roomA]);
ok($r['status'] === 403 && $val('SELECT COUNT(*) FROM stay_rooms WHERE id = ?', [$roomA]) == 1, '... or removed');
$r = go($s, $A, 'GET', '/partner/rooms/?edit=' . $roomA);
ok(!str_contains($r['body'], 'Change this room') && str_contains($r['body'], 'On the site: Double room') && str_contains($r['body'], 'To change it, message us'), 'its change form does not open; the list shows the name it has on the site');
$tmp = $run("INSERT INTO stay_rooms (stay_id, name, unit, status, created_at) VALUES (?, 'Mistake room', 'room_night', 'proposed', NOW())", [$stayA]);
$r = go($s, $A, 'POST', '/partner/rooms/', ['do' => 'delete', 'room' => $tmp]);
ok($r['status'] === 303 && $val('SELECT COUNT(*) FROM stay_rooms WHERE id = ?', [$tmp]) == 0, 'a proposed room can be removed');
same(403, go($s, $A, 'POST', '/partner/rooms/', ['do' => 'explode'])['status'], 'an action that does not exist is refused');
ok(str_contains(go($s, $A, 'GET', '/partner/')['body'], 'Waiting for our visit'), 'home: with rooms, the stay is "Waiting for our visit"');

group('Prices: the two steps');
$first = ur_stay_first_night(date('Y-m-d'));
$rate  = ['room' => $roomA, 'valid_from' => $first, 'regular' => '1200', 'net' => '1000', 'weekend_regular' => '', 'weekend_net' => ''];
$nRates = fn() => (int) $val('SELECT COUNT(*) FROM stay_rates');
$r = go($s, $A, 'GET', '/partner/rates/');
ok($r['status'] === 200 && str_contains($r['body'], 'Propose a price') && str_contains($r['body'], 'Your price from us per night') && str_contains($r['body'], 'min="' . $first . '"') && !str_contains($r['body'], 'net rate'), 'the form is there, in plain words, with the first bookable night as the earliest date');
$mails = count(outbox($root));
$r = go($s, $A, 'POST', '/partner/rates/', ['do' => 'preview'] + $rate);
same(115000, ur_stay_sell(100000), '(₹1,000 for the owner is ₹1,150 for the traveller)');
ok($r['status'] === 200 && $nRates() === 0 && count(outbox($root)) === $mails, 'step 1 saves nothing and emails nobody');
$t = $text($r['body']);
ok(str_contains($t, 'With our share, travellers would pay: ' . ur_stay_money(ur_stay_sell(100000)) . ' a night.') && str_contains($t, 'It goes on the site only after we approve it.') && !str_contains($t, 'by itself'), 'step 2 shows the price from ur_stay_sell(), and says that we approve it first', $t);
ok(!str_contains($r['body'], '#') || !preg_match('/<form[^>]*method="post"[^>]*action="[^"]*#/', $r['body']), 'no form posts to an address with "#" (a browser would then skip autofocus)');
ok(preg_match('/id="confirm-h"[^>]*autofocus/', $r['body']) === 1 && str_contains($r['body'], 'name="do" value="confirm"') && str_contains($r['body'], 'name="do" value="back"') && str_contains($r['body'], 'name="net" value="1000"') && !str_contains($r['body'], 'name="sell'), 'with Confirm and Back, carrying what was typed and no price for the traveller');
$r = go($s, $A, 'POST', '/partner/rates/', ['do' => 'back'] + $rate);
ok($r['status'] === 200 && $nRates() === 0 && str_contains($r['body'], 'Propose a price') && preg_match('/name="regular"[^>]*value="1200"/', $r['body']) === 1 && preg_match('/name="net"[^>]*value="1000"/', $r['body']) === 1 && str_contains($r['body'], '<option value="' . $roomA . '" selected>'), 'Back returns to step 1 with everything still filled in');
$r = go($s, $A, 'POST', '/partner/rates/', ['do' => 'confirm', 'sell_paise' => '1', 'sell' => '1', 'status' => 'approved', 'decided_at' => '2020-01-01 00:00:00'] + $rate);
$row = $one('SELECT * FROM stay_rates');
same([303, '/partner/rates/', 1], [$r['status'], $r['headers']['location'] ?? '', $nRates()], 'Confirm saves one proposal');
same([$roomA, $first, 120000, 100000, ur_stay_sell(100000), null, null, null, 'pending', null], [(int) $row['room_id'], $row['valid_from'], (int) $row['regular_paise'], (int) $row['net_paise'], (int) $row['sell_paise'], $row['weekend_regular_paise'], $row['weekend_net_paise'], $row['weekend_sell_paise'], $row['status'], $row['decided_at']],
    'the row: paise, sell_paise from ur_stay_sell(), pending; a status or price slipped into the form is ignored');
ok($recent($row['created_at']), 'made now');
[$note] = mail_to($root, $founder);
ok(count(outbox($root)) === $mails + 1 && str_contains($note, 'New price proposal') && str_contains($note, $codeA) && str_contains($note, 'Deluxe double') && str_contains($note, 'Suggested price:   ₹1,150') && str_contains($note, 'It is not on the site.') && str_contains($note, 'Owner receives:    ₹1,000'), 'the founder is emailed the stay code, the room and the three prices');
ok(!str_contains($note, 'example.test') && !str_contains($note, '98123') && !str_contains($note, 'Zubeida') && !str_contains($note, 'Testwala'), '... and nothing about who the owner is');
$r = go($s, $A, 'GET', '/partner/rates/');
ok(str_contains($r['body'], 'Not on the site until we approve it') && str_contains($r['body'], 'Waiting') && str_contains($r['body'], 'Withdraw') && str_contains($r['body'], '₹1,150'), 'the list shows it waiting for us, with a Withdraw button');
$r = go($s, $A, 'GET', '/partner/');
ok(str_contains($r['body'], 'Prices waiting for our approval') && str_contains($r['body'], 'It is not on the site until we approve it.') && str_contains($r['body'], 'No live price yet'), 'home: the waiting price says so too; the room has no live price yet');

group('Prices: what is refused');
$try = function (array $over, string $do = 'confirm') use ($s, &$A, $rate) { return go($s, $A, 'POST', '/partner/rates/', ['do' => $do] + $over + $rate); };
$r = $try(['net' => '1100'], 'preview');
ok($r['status'] === 422 && str_contains($r['body'], e((string) ur_stay_rate_problem(120000, 110000))) && str_contains((string) ur_stay_rate_problem(120000, 110000), '₹1,080'), 'asking too much: the rule\'s own sentence, with the most they can ask (₹1,080)');
ok(preg_match('/name="net"[^>]*aria-invalid="true" autofocus/', $r['body']) === 1 && !str_contains($r['body'], 'name="do" value="confirm"') && str_contains($r['body'], 'value="1100"'), '... by the "your price" field, which has the focus; no Confirm button');
$r = $try(['regular' => '50', 'net' => '40'], 'preview');
ok($r['status'] === 422 && preg_match('/name="regular"[^>]*aria-invalid="true" autofocus/', $r['body']) === 1 && str_contains($r['body'], 'between ₹100 and ₹1,00,000'), 'a regular price under ₹100: the message is by the regular price');
$cases = [
    'the price above the cap, sent straight to Confirm' => ['net' => '1100'],
    'the price equal to the regular price'             => ['net' => '1200'],
    'a price of zero'                                  => ['net' => '0'],
    'a price with paise'                               => ['net' => '999.50'],
    'a price with a minus sign'                        => ['net' => '-900'],
    'no price'                                         => ['net' => ''],
    'no regular price'                                 => ['regular' => ''],
    'a start date before the first bookable night'     => ['valid_from' => date('Y-m-d', strtotime($first . ' -1 day'))],
    'a start date more than 18 months ahead'           => ['valid_from' => date('Y-m-d', strtotime('+18 months +1 day'))],
    'a date that does not exist'                       => ['valid_from' => '2027-02-30'],
    'only one of the two weekend prices'               => ['weekend_regular' => '1500'],
    'a weekend price above its cap'                    => ['weekend_regular' => '1500', 'weekend_net' => '1400'],
    'no room'                                          => ['room' => ''],
    'a room number that does not exist'                => ['room' => '999999'],
];
$missed = [];
foreach ($cases as $what => $over) {
    $r = $try($over);
    if ($r['status'] !== 422 || $nRates() !== 1 || str_contains($r['body'], 'name="do" value="confirm"')) {
        $missed[] = $what;
    }
}
same([], $missed, count($cases) . ' wrong proposals sent straight to Confirm: each 422, each back on step 1, none saved');
same(403, $try([], 'approve')['status'], 'an action that does not exist is refused');
$r = $try(['room' => $dorm, 'regular' => '700', 'net' => '600', 'weekend_regular' => '900', 'weekend_net' => '810', 'valid_from' => date('Y-m-d', strtotime($first . ' +30 days'))], 'preview');
ok($r['status'] === 200 && str_contains($text($r['body']), 'With our share, travellers would pay: ' . ur_stay_money(ur_stay_sell(60000)) . ' a night, and ' . ur_stay_money(ur_stay_sell(81000)) . ' on Friday and Saturday nights.'), 'with weekend prices, step 2 shows both traveller prices');
$r = $try(['room' => $dorm, 'regular' => '700', 'net' => '600', 'weekend_regular' => '900', 'weekend_net' => '810', 'valid_from' => date('Y-m-d', strtotime($first . ' +30 days'))]);
$row = $one('SELECT * FROM stay_rates WHERE room_id = ?', [$dorm]);
same([303, 70000, 60000, ur_stay_sell(60000), 90000, 81000, ur_stay_sell(81000)], [$r['status'], (int) $row['regular_paise'], (int) $row['net_paise'], (int) $row['sell_paise'], (int) $row['weekend_regular_paise'], (int) $row['weekend_net_paise'], (int) $row['weekend_sell_paise']], 'and both are saved, each from ur_stay_sell()');
$dormRate = (int) $row['id'];
ok(str_contains(go($s, $A, 'GET', '/partner/rates/')['body'], 'is sent. It is not on the site yet'), 'the line after sending says it is not live');

group('Prices: withdrawing, and the four states');
$rateA = (int) $val('SELECT id FROM stay_rates WHERE room_id = ?', [$roomA]);
$r = go($s, $A, 'POST', '/partner/rates/', ['do' => 'withdraw', 'rate' => $dormRate]);
ok($r['status'] === 303 && $val('SELECT COUNT(*) FROM stay_rates WHERE id = ?', [$dormRate]) == 0, 'a waiting proposal can be withdrawn: the row is gone');
$pdo->exec("UPDATE stay_rates SET status = 'approved', decided_at = NOW() WHERE id = $rateA");
$r = go($s, $A, 'POST', '/partner/rates/', ['do' => 'withdraw', 'rate' => $rateA]);
ok($r['status'] === 403 && $nRates() === 1 && str_contains($r['body'], 'only while it is still waiting'), 'once we have approved it, it cannot be withdrawn');
$approved = $run("INSERT INTO stay_rates (room_id, valid_from, regular_paise, net_paise, sell_paise, status, decided_at, created_at) VALUES (?, ?, 150000, 120000, 135000, 'approved', NOW(), NOW())", [$roomA, date('Y-m-d', strtotime($first . ' +60 days'))]);
$declined = $run("INSERT INTO stay_rates (room_id, valid_from, regular_paise, net_paise, sell_paise, status, decided_at, created_at) VALUES (?, ?, 150000, 130000, 145000, 'declined', NOW(), NOW())", [$roomA, $first]);
$old = $run("INSERT INTO stay_rates (room_id, valid_from, regular_paise, net_paise, sell_paise, status, decided_at, created_at) VALUES (?, '2026-06-01', 150000, 90000, 100000, 'approved', NOW(), NOW() - INTERVAL 92 DAY)", [$roomA]);
same([403, 403, 403], [go($s, $A, 'POST', '/partner/rates/', ['do' => 'withdraw', 'rate' => $approved])['status'], go($s, $A, 'POST', '/partner/rates/', ['do' => 'withdraw', 'rate' => $declined])['status'], go($s, $A, 'POST', '/partner/rates/', ['do' => 'withdraw', 'rate' => 999999])['status']], 'an approved price, a declined one and one that does not exist cannot be withdrawn');
same(4, $nRates(), '... all four rows are still there');
$try(['room' => $dorm, 'regular' => '700', 'net' => '600']);
$states = array_column(ur_partner_rates($pdo, $vidA, $stayA, date('Y-m-d')), 'state', 'id');
$dormRate = (int) $val('SELECT id FROM stay_rates WHERE room_id = ?', [$dorm]);
same(['live', 'live', 'declined', 'replaced', 'waiting'], [$states[$rateA], $states[$approved], $states[$declined], $states[$old], $states[$dormRate]], 'states: approved, approved for later, declined, replaced by a newer one, waiting');
$r = go($s, $A, 'GET', '/partner/rates/');
ok($r['status'] === 200 && substr_count($r['body'], 'pt-chip--ok">Live') === 2 && str_contains($r['body'], '>Declined<') && str_contains($r['body'], '>Replaced<') && str_contains($r['body'], '>Waiting<') && substr_count($r['body'], 'value="withdraw"') === 1
    && str_contains($r['body'], 'Until ' . ur_partner_day(date('Y-m-d', strtotime($first . ' +59 days')))), 'the list says so in words, offers Withdraw only on the waiting one, and says until when the current price runs');
$r = go($s, $A, 'GET', '/partner/');
ok(str_contains($r['body'], '₹1,150 a night') && str_contains($r['body'], 'Live'), 'home: the live room shows what travellers pay now (₹1,150)');

group('Home: a stay that is live on the site');
$pdo->prepare("UPDATE stays SET status = 'live', verified_on = CURDATE(), public_title = 'Riverside homestay, Old Manali', region = 'Himachal', area_label = 'Old Manali', state = 'Himachal Pradesh' WHERE id = ?")->execute([$stayA]);
$r = go($s, $A, 'GET', '/partner/');
ok(!str_contains($r['body'], 'Live on the site'), 'with no photo of ours yet it is not called live');
$pdo->prepare("INSERT INTO stay_photos (stay_id, file, width, height, created_at) VALUES (?, 'test-partner-a.jpg', 1600, 1067, NOW())")->execute([$stayA]);
$r = go($s, $A, 'GET', '/partner/');
ok(str_contains($r['body'], 'Live on the site') && str_contains($r['body'], 'href="/stays/' . strtolower($codeA) . '/"') && str_contains($r['body'], 'Riverside homestay, Old Manali'), 'it says "Live on the site" and links to its public page');
$pdo->prepare("UPDATE stays SET status = 'paused' WHERE id = ?")->execute([$stayA]);
ok(str_contains(go($s, $A, 'GET', '/partner/')['body'], 'It is not on the site now.'), 'a paused stay says so, with no link');
$pdo->prepare("UPDATE stays SET status = 'live' WHERE id = ?")->execute([$stayA]);

group('Sold-out dates');
$nBlocks = fn() => (int) $val('SELECT COUNT(*) FROM stay_blocks');
$from = date('Y-m-d', strtotime('+10 days'));
$to   = date('Y-m-d', strtotime('+12 days'));
$r = go($s, $A, 'GET', '/partner/dates/');
ok($r['status'] === 200 && str_contains($r['body'], 'No sold-out dates from today on.') && str_contains($r['body'], 'Mark sold-out dates'), 'the page opens empty, with the form');
$r = go($s, $A, 'POST', '/partner/dates/', ['do' => 'add', 'room' => $roomA, 'date_from' => $from, 'date_to' => $to, 'units' => '2']);
$block = $one('SELECT * FROM stay_blocks');
same([303, $roomA, $from, $to, 2], [$r['status'], (int) $block['room_id'], $block['date_from'], $block['date_to'], (int) $block['units']], 'three nights, two rooms: saved');
$r = go($s, $A, 'GET', '/partner/dates/');
ok(str_contains($r['body'], ur_partner_day($from)) && str_contains($r['body'], ur_partner_day($to)) && str_contains($r['body'], '2 rooms') && str_contains($r['body'], 'value="remove"'), 'it is listed with a Remove button');
$cases = [
    'the last night before the first'       => ['date_from' => $to, 'date_to' => $from],
    'a first night in the past'             => ['date_from' => date('Y-m-d', strtotime('-1 day'))],
    'more rooms than there are (3)'         => ['units' => '4'],
    'no rooms'                              => ['units' => '0'],
    'a last night over 18 months ahead'     => ['date_to' => date('Y-m-d', strtotime('+19 months'))],
    'a date that does not exist'            => ['date_from' => '2027-02-30'],
    'no room'                               => ['room' => ''],
];
$missed = [];
foreach ($cases as $what => $over) {
    $r = go($s, $A, 'POST', '/partner/dates/', $over + ['do' => 'add', 'room' => $roomA, 'date_from' => $from, 'date_to' => $to, 'units' => '1']);
    if ($r['status'] !== 422 || $nBlocks() !== 1 || substr_count($r['body'], ' autofocus') !== 1) {
        $missed[] = $what;
    }
}
same([], $missed, count($cases) . ' wrong entries: each 422 with the focus on the wrong field, none saved');
$r = go($s, $A, 'POST', '/partner/dates/', ['do' => 'add', 'room' => $roomA, 'date_from' => $from, 'date_to' => $from, 'units' => '3']);
ok($r['status'] === 303 && $nBlocks() === 2, 'one night, all three rooms: saved');
$r = go($s, $A, 'POST', '/partner/dates/', ['do' => 'remove', 'block' => $block['id']]);
ok($r['status'] === 303 && $nBlocks() === 1 && $val('SELECT COUNT(*) FROM stay_blocks WHERE id = ?', [$block['id']]) == 0, 'Remove takes that one away');
same(403, go($s, $A, 'POST', '/partner/dates/', ['do' => 'remove', 'block' => $block['id']])['status'], 'removing it twice is refused');

// ---------------------------------------------------------------------------------------------
group('Owner A cannot read or change owner B\'s things');
go($s, $c2, 'POST', '/partner/verify/', ['t' => $verifyB]);
$vidB = (int) $val('SELECT id FROM vendors WHERE email = ?', ['owner.b@example.test']);
$pdo->exec("UPDATE vendors SET account_status = 'approved' WHERE id = $vidB");
$stayB = $newStay($vidB, 'hostel');
$codeB = ur_stay_code($stayB);
$B = login($s, $root, 'owner.b@example.test', 'battery staple 2');
go($s, $B, 'POST', '/partner/rooms/', ['do' => 'add', 'name' => 'B-SECRET-DORM', 'unit' => 'bed_night', 'units_total' => '8', 'bathroom' => 'shared']);
$roomB = (int) $val("SELECT id FROM stay_rooms WHERE name = 'B-SECRET-DORM'");
go($s, $B, 'POST', '/partner/rates/', ['do' => 'confirm', 'room' => $roomB, 'valid_from' => $first, 'regular' => '800', 'net' => '700']);
$rateB = (int) $val('SELECT id FROM stay_rates WHERE room_id = ?', [$roomB]);
go($s, $B, 'POST', '/partner/dates/', ['do' => 'add', 'room' => $roomB, 'date_from' => $from, 'date_to' => $to, 'units' => '3']);
$blockB = (int) $val('SELECT id FROM stay_blocks WHERE room_id = ?', [$roomB]);
ok($roomB > 0 && $rateB > 0 && $blockB > 0 && (int) $val('SELECT stay_id FROM stay_rooms WHERE id = ?', [$roomB]) === $stayB, '(B has a stay, a proposed room, a waiting price and sold-out dates of their own)');
$snapshot = fn() => json_encode([$one('SELECT * FROM stay_rooms WHERE id = ?', [$roomB]), $one('SELECT * FROM stay_rates WHERE id = ?', [$rateB]), $one('SELECT * FROM stay_blocks WHERE id = ?', [$blockB]),
    (int) $val('SELECT COUNT(*) FROM stay_rooms WHERE stay_id = ?', [$stayB]), (int) $val('SELECT COUNT(*) FROM stay_rates WHERE room_id = ?', [$roomB]), (int) $val('SELECT COUNT(*) FROM stay_blocks WHERE room_id = ?', [$roomB]), $one('SELECT whatsapp FROM vendors WHERE id = ?', [$vidB])]);
$before = $snapshot();
$attacks = [
    'change B\'s room'                    => ['/partner/rooms/', ['do' => 'save', 'room' => $roomB, 'name' => 'Taken over', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '1', 'bathroom' => 'private'], 403],
    'remove B\'s room'                    => ['/partner/rooms/', ['do' => 'delete', 'room' => $roomB], 403],
    'add a room into B\'s stay'           => ['/partner/rooms/?stay=' . $stayB, ['do' => 'add', 'stay' => $stayB, 'stay_id' => $stayB, 'name' => 'Squatter', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '1', 'bathroom' => 'private'], 303],
    'see a price for B\'s room (step 1)'  => ['/partner/rates/', ['do' => 'preview', 'room' => $roomB, 'valid_from' => $first, 'regular' => '800', 'net' => '100'], 422],
    'propose a price for B\'s room'       => ['/partner/rates/', ['do' => 'confirm', 'room' => $roomB, 'valid_from' => $first, 'regular' => '800', 'net' => '100'], 422],
    'withdraw B\'s price'                 => ['/partner/rates/', ['do' => 'withdraw', 'rate' => $rateB], 403],
    'mark B\'s room sold out'             => ['/partner/dates/', ['do' => 'add', 'room' => $roomB, 'date_from' => $from, 'date_to' => $to, 'units' => '1'], 422],
    'remove B\'s sold-out dates'          => ['/partner/dates/', ['do' => 'remove', 'block' => $blockB], 403],
    'change B\'s WhatsApp number'         => ['/partner/profile/', ['do' => 'whatsapp', 'whatsapp' => '9812300077', 'vendor_id' => $vidB, 'id' => $vidB], 303],
];
foreach ($attacks as $what => [$path, $post, $want]) {
    $r = go($s, $A, 'POST', $path, $post);
    ok($r['status'] === $want && $snapshot() === $before && !str_contains($r['body'], 'B-SECRET-DORM') && !str_contains($r['body'], $codeB), "A tries to $what: B's rows are untouched and nothing of B's is shown ({$r['status']})");
}
same([$stayA, '+919812300077'], [(int) $val("SELECT stay_id FROM stay_rooms WHERE name = 'Squatter'"), $val('SELECT whatsapp FROM vendors WHERE id = ?', [$vidA])], 'the room and the number A sent went to A\'s own stay and A\'s own account');
$pdo->exec("DELETE FROM stay_rooms WHERE name = 'Squatter'");
$pdo->exec("UPDATE vendors SET whatsapp = '+919812300011' WHERE id = $vidA");
$leaks = [];
foreach (['/partner/', '/partner/rooms/?stay=' . $stayB, '/partner/rooms/?edit=' . $roomB, '/partner/rates/?stay=' . $stayB, '/partner/dates/?stay=' . $stayB, '/partner/profile/'] as $path) {
    $r = go($s, $A, 'GET', $path);
    if ($r['status'] !== 200 || str_contains($r['body'], 'B-SECRET-DORM') || str_contains($r['body'], $codeB) || str_contains($r['body'], 'Nomansland') || str_contains($r['body'], 'owner.b@') || str_contains($r['body'], '9812300022')) {
        $leaks[] = $path;
    }
}
same([], $leaks, 'A\'s pages, asked for B\'s stay or room by number, show only A\'s own');
ok(!str_contains(go($s, $A, 'GET', '/partner/rooms/?edit=' . $roomB)['body'], 'Change this room'), '... and B\'s room does not open in A\'s change form');
same(null, ur_partner_own($pdo, $vidA, 'room', $roomB) ?? ur_partner_own($pdo, $vidA, 'rate', $rateB) ?? ur_partner_own($pdo, $vidA, 'block', $blockB), 'the ownership check itself: B\'s room, price and sold-out row are not A\'s');
ok(ur_partner_own($pdo, $vidB, 'room', $roomB) && ur_partner_own($pdo, $vidB, 'rate', $rateB) && ur_partner_own($pdo, $vidB, 'block', $blockB), '... and are B\'s');

group('An owner with two stays');
$stayA2 = $newStay($vidA, 'camp');
$r = go($s, $A, 'GET', '/partner/rooms/');
ok(str_contains($r['body'], 'Which stay?') && str_contains($r['body'], '<option value="' . $stayA . '" selected>') && str_contains($r['body'], 'Deluxe double'), 'a picker appears; the first stay is shown by default');
$r = go($s, $A, 'GET', '/partner/rooms/?stay=' . $stayA2);
ok(str_contains($r['body'], '<option value="' . $stayA2 . '" selected>') && str_contains($r['body'], 'No rooms yet.') && str_contains($r['body'], 'action="/partner/rooms/?stay=' . $stayA2 . '"'), '?stay= shows the second stay, and its form posts back to it');
go($s, $A, 'POST', '/partner/rooms/?stay=' . $stayA2, ['do' => 'add', 'name' => 'Tent for two', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '5', 'bathroom' => 'shared']);
same($stayA2, (int) $val("SELECT stay_id FROM stay_rooms WHERE name = 'Tent for two'"), 'a room added there belongs to the second stay');
ok(substr_count(go($s, $A, 'GET', '/partner/')['body'], 'class="pt-block" aria-labelledby="stay-') === 2, 'home lists both stays');

// ---------------------------------------------------------------------------------------------
group('What an owner must never see');
$pdo->prepare("UPDATE vendors SET red_flags = 'REDFLAG-late-refunds-zq', notes = 'NOTE-owner-is-difficult-zq', pipeline = 'negotiating', google_rating = 3.7, audited_at = '2026-11-05' WHERE id = ?")->execute([$vidA]);
$pdo->prepare("INSERT INTO stay_private (stay_id, property_name, address, pincode, lat, lng, maps_url, contact_name, contact_phone, directions, verified_by, verify_note)
    VALUES (?, 'PRIV-NAME-zq', 'PRIV-ADDRESS-zq', '175199', 32.254321, 77.188765, 'https://maps.example/PRIV-MAP-zq', 'PRIV-CONTACT-zq', '+919800000555', 'PRIV-DIRECTIONS-zq', 'PRIV-VISITOR-zq', 'PRIV-VISIT-NOTE-zq')")->execute([$stayA]);
$planted = ['REDFLAG', 'NOTE-owner', 'negotiating', '3.7', '2026-11-05', '5 Nov 2026', 'PRIV-', '175199', '32.254321', '77.188765', '9800000555', 'red_flags', 'google_rating', 'audited_at', 'stay_private', 'verify_note', 'pipeline'];
$seen = [];
$pages = ['/partner/', '/partner/rooms/', '/partner/rooms/?edit=' . $dorm, '/partner/rates/', '/partner/dates/', '/partner/profile/', '/partner/rooms/?stay=' . $stayA2, '/partner/rates/?stay=' . $stayA2, '/partner/dates/?stay=' . $stayA2];
foreach ($pages as $path) {
    $r = go($s, $A, 'GET', $path);
    foreach ($planted as $word) { // "3.7" is looked for in the words of the page: the icons' drawings are full of such numbers
        if ($r['status'] !== 200 || str_contains($word === '3.7' ? $text($r['body']) : $r['body'], $word)) {
            $seen[] = "$path: $word";
        }
    }
}
$r = go($s, $A, 'POST', '/partner/rates/', ['do' => 'preview', 'room' => $roomA, 'valid_from' => $first, 'regular' => '1200', 'net' => '1000']);
foreach ($planted as $word) {
    if (str_contains($word === '3.7' ? $text($r['body']) : $r['body'], $word)) {
        $seen[] = "price step 2: $word";
    }
}
same([], $seen, count($pages) . ' pages and the price confirm step: none shows our notes, red flags, pipeline, rating, audit date or anything from stay_private');
$src = '';
foreach (array_merge(glob(WEB . '/private_lib/partner/*.php'), [WEB . '/private_lib/partner.php', WEB . '/public_html/partner.php', WEB . '/public_html/partners.php']) as $file) {
    $src .= preg_replace('#/\*.*?\*/|//[^\n]*#s', '', file_get_contents($file)); // code only: the comments name what is forbidden
}
ok(!preg_match('/red_flags|google_rating|audited_at|stay_private|stay_photos|\\bnotes\\b|SELECT\\s+\\*|\\b\\w\\.\\*/i', $src) && !str_contains($src, 'pipeline'),
    'the owner-side code never names those columns or that table and never selects "*" (the pipeline starts at its default, found)');
preg_match_all('/UPDATE\\s+(\\w+)\\s+SET\\s+(.*?)\\s+WHERE/is', $src, $updates, PREG_SET_ORDER);
// The one other write to vendors: an invited hotel fills in its own record, once, and it still waits for us.
$invite = array_filter($updates, fn($u) => $u[1] === 'vendors' && str_contains($u[2], 'implode') && str_ends_with($u[2], 'invite_token_hash = NULL'));
ok(count($invite) === 1 && str_contains($src, "account_status = 'none' AND invite_token_hash = ? AND invite_expires_at > ?") && substr_count($src, "['account_status' => 'pending'") === 1, 'an invitation can only turn "not joined" into "waiting for approval"');
$wrong = array_filter(array_diff_key($updates, $invite), fn($u) => !in_array($u[1], ['vendor_users', 'stay_rooms', 'vendors'], true) || preg_match('/status|public_name|paise|vendor_id|stay_id|email\\s*=/i', $u[2])
    || ($u[1] === 'vendors' && !preg_match('/^whatsapp = \\?$/', $u[2])));
ok(count($updates) >= 5 && !$wrong && !preg_match('/(INSERT INTO|DELETE FROM)\\s+(stays|stay_private|stay_photos|vendors\\s+WHERE)\\b/i', $src) && preg_match_all('/INSERT INTO\\s+(\\w+)/', $src, $ins) && !array_diff($ins[1], ['vendors', 'vendor_users', 'stay_rooms', 'stay_rates', 'stay_blocks']),
    'it writes only: a sign-up, a room, a price proposal, sold-out dates, a WhatsApp number, a password. Never a stay, a status, a public name or a price after it is made', array_column($wrong, 0));

group('Profile');
$r = go($s, $A, 'GET', '/partner/profile/');
$t = $text($r['body']);
ok(str_contains($t, 'Zubeida Testwala') && str_contains($t, 'Testwala Riverside Home') && str_contains($t, 'owner.a@example.test') && str_contains($t, '+919812300011') && str_contains($t, '12 Testing Lane, Old Town, Manali, Kullu, Himachal Pradesh, 175131') && str_contains($t, '27AAPFU0939F1ZV') && str_contains($t, 'HP/HS/2024/118') && str_contains($t, 'Homestay'), 'the sign-up details are shown');
ok(substr_count($r['body'], '<form class="ur-form') === 2 && !str_contains($r['body'], 'name="property_name"') && !str_contains($r['body'], 'name="email"'), 'only the WhatsApp number and the password have a form');
$r = go($s, $A, 'POST', '/partner/profile/', ['do' => 'whatsapp', 'whatsapp' => '12345']);
ok($r['status'] === 422 && str_contains($r['body'], 'Enter a 10-digit Indian mobile number') && str_contains($r['body'], 'value="12345"') && $val('SELECT whatsapp FROM vendors WHERE id = ?', [$vidA]) === '+919812300011', 'a wrong number is refused and kept in the field');
$r = go($s, $A, 'POST', '/partner/profile/', ['do' => 'whatsapp', 'whatsapp' => '098123 00033', 'name' => 'Hacked name', 'email' => 'x@example.test', 'gstin' => '']);
same([303, '+919812300033', 'Testwala Riverside Home', 'owner.a@example.test', '27AAPFU0939F1ZV'], [$r['status'], ...array_values($one('SELECT whatsapp, name, email, gstin FROM vendors WHERE id = ?', [$vidA]))], 'a right one is saved as +91…; other fields sent along change nothing');
$A2 = login($s, $root, 'owner.a@example.test', 'correct horse 1'); // the same owner on a second device
$r = go($s, $A, 'POST', '/partner/profile/', ['do' => 'password', 'current' => 'not my password', 'password' => 'brand new password 3']);
ok($r['status'] === 422 && str_contains($r['body'], 'That is not your current password') && !str_contains($r['body'], 'brand new password 3') && (int) $val('SELECT session_epoch FROM vendor_users WHERE vendor_id = ?', [$vidA]) === 0, 'a wrong current password: refused');
$r = go($s, $A, 'POST', '/partner/profile/', ['do' => 'password', 'current' => 'correct horse 1', 'password' => 'short']);
ok($r['status'] === 422 && str_contains($r['body'], 'Use a password of 10 to 72 characters'), 'a short new password: refused');
$sidBefore = $A['cookie'];
$r = go($s, $A, 'POST', '/partner/profile/', ['do' => 'password', 'current' => 'correct horse 1', 'password' => 'brand new password 3']);
ok($r['status'] === 303 && (int) $val('SELECT session_epoch FROM vendor_users WHERE vendor_id = ?', [$vidA]) === 1 && password_verify('brand new password 3', (string) $val('SELECT password_hash FROM vendor_users WHERE vendor_id = ?', [$vidA])), 'the right current password: the password changes and session_epoch goes up');
ok($A['cookie'] !== $sidBefore && go($s, $A, 'GET', '/partner/profile/')['status'] === 200, 'this browser stays logged in, on a new session number');
same([303, '/partner/login/'], [($r = go($s, $A2, 'GET', '/partner/'))['status'], $r['headers']['location'] ?? ''], 'the other device is logged out');
$stolen = ['cookie' => $sidBefore];
same(303, go($s, $stolen, 'GET', '/partner/')['status'], 'the old session number no longer works');
ok(login($s, $root, 'owner.a@example.test', 'correct horse 1')['status'] === 401 && login($s, $root, 'owner.a@example.test', 'brand new password 3')['status'] === 303, 'the old password is refused, the new one logs in');

group('Forgot and reset');
reset_rate($root);
$c = fresh($s);
$mails = count(outbox($root));
$known = go($s, $c, 'POST', '/partner/forgot/', ['email' => ' Owner.A@example.test']);
$unknown = go($s, $c, 'POST', '/partner/forgot/', ['email' => 'nobody@example.test']);
same([303, '/partner/forgot/?sent=1', 303, '/partner/forgot/?sent=1'], [$known['status'], $known['headers']['location'] ?? '', $unknown['status'], $unknown['headers']['location'] ?? ''], 'a known and an unknown email get the same answer');
$r = go($s, $c, 'GET', '/partner/forgot/?sent=1');
ok($r['status'] === 200 && str_contains($r['body'], 'If that email has a partner account, we have sent it a link') && str_contains($r['body'], '30 minutes'), 'the page says "if that email has an account", and that the link lasts 30 minutes');
[$mail, $reset] = mail_to($root, 'owner.a@example.test');
$u = $one('SELECT * FROM vendor_users WHERE vendor_id = ?', [$vidA]);
ok(count(outbox($root)) === $mails + 1 && $reset !== '' && str_contains($mail, $s['base'] . '/partner/reset/?t=' . $reset) && $u['reset_token_hash'] === hash('sha256', $reset) && $recent($u['reset_expires_at'], 1800), 'one email, to the known address; the table holds the hash of its token and a time 30 minutes away');
$A = login($s, $root, 'owner.a@example.test', 'brand new password 3');
ok(go($s, $A, 'GET', '/partner/')['status'] === 200, '(logged in on one device before the reset)');
ok(go($s, $c, 'GET', '/partner/reset/?t=' . str_repeat('a', 32))['status'] === 404 && go($s, $c, 'GET', '/partner/reset/')['status'] === 404, 'a made-up link, or none: "this link does not work any more"');
$r = go($s, $c, 'GET', '/partner/reset/?t=' . $reset);
ok($r['status'] === 200 && str_contains($r['body'], 'Set a new password') && str_contains($r['body'], 'name="t" value="' . $reset . '"') && (int) $val('SELECT session_epoch FROM vendor_users WHERE vendor_id = ?', [$vidA]) === 1 && go($s, $A, 'GET', '/partner/')['status'] === 200, 'opening the link shows the form and changes nothing');
$r = go($s, $c, 'POST', '/partner/reset/', ['t' => $reset, 'password' => 'short']);
ok($r['status'] === 422 && str_contains($r['body'], 'Use a password of 10 to 72 characters') && $val('SELECT reset_token_hash FROM vendor_users WHERE vendor_id = ?', [$vidA]) !== null, 'a short password is refused and the link still works');
$pdo->exec("UPDATE vendor_users SET reset_expires_at = NOW() - INTERVAL 1 MINUTE WHERE vendor_id = $vidA");
ok(go($s, $c, 'GET', '/partner/reset/?t=' . $reset)['status'] === 404 && go($s, $c, 'POST', '/partner/reset/', ['t' => $reset, 'password' => 'too late password'])['status'] === 404 && login($s, $root, 'owner.a@example.test', 'too late password')['status'] === 401, 'after 30 minutes the link is dead: the form does not open and a password sent to it is not set');
$pdo->exec("UPDATE vendor_users SET reset_expires_at = NOW() + INTERVAL 20 MINUTE WHERE vendor_id = $vidA");
$c = fresh($s);
$r = go($s, $c, 'POST', '/partner/reset/', ['t' => $reset, 'password' => 'after the reset 4']);
$u = $one('SELECT * FROM vendor_users WHERE vendor_id = ?', [$vidA]);
same([303, '/partner/login/', 2, null, null], [$r['status'], $r['headers']['location'] ?? '', (int) $u['session_epoch'], $u['reset_token_hash'], $u['reset_expires_at']], 'a good password: saved, session_epoch raised, the link cleared');
ok(str_contains(go($s, $c, 'GET', '/partner/login/')['body'], 'Your password is changed. Log in with the new one.'), 'the login page says the password is changed');
same([303, '/partner/login/'], [($r = go($s, $A, 'GET', '/partner/rooms/'))['status'], $r['headers']['location'] ?? ''], 'the device that was logged in is logged out');
ok(go($s, $c, 'GET', '/partner/reset/?t=' . $reset)['status'] === 404 && go($s, $c, 'POST', '/partner/reset/', ['t' => $reset, 'password' => 'used twice password'])['status'] === 404, 'the link works once');
ok(login($s, $root, 'owner.a@example.test', 'brand new password 3')['status'] === 401 && ($A = login($s, $root, 'owner.a@example.test', 'after the reset 4'))['status'] === 303, 'the old password is refused, the new one logs in');
// an owner who never got the first email: the reset link proves the address is theirs
reset_rate($root);
$c = client();
go($s, $c, 'GET', '/partners/');
signup($s, $c, ['email' => 'owner.c@example.test', 'whatsapp' => '9812300044', 'password' => 'first password 5']);
go($s, $c, 'POST', '/partner/forgot/', ['email' => 'owner.c@example.test']);
[, $resetC] = mail_to($root, 'owner.c@example.test');
go($s, $c, 'POST', '/partner/reset/', ['t' => $resetC, 'password' => 'second password 6']);
$u = $one('SELECT * FROM vendor_users WHERE email = ?', ['owner.c@example.test']);
ok($recent($u['email_verified_at']) && $u['verify_token_hash'] === null && login($s, $root, 'owner.c@example.test', 'second password 6')['status'] === 303, 'a reset by an owner whose email was not confirmed yet confirms it: they can log in');

group('Requests that are not ours (CSRF)');
$A = login($s, $root, 'owner.a@example.test', 'after the reset 4');
$other = fresh($s);
$nRooms = fn() => (int) $val('SELECT COUNT(*) FROM stay_rooms');
$count = $nRooms();
$post = ['do' => 'add', 'name' => 'Forged room', 'unit' => 'room_night', 'max_guests' => '2', 'units_total' => '1', 'bathroom' => 'private'];
same(403, go($s, $A, 'POST', '/partner/rooms/', $post + ['csrf' => ''])['status'], 'a POST with no token: 403');
same(403, go($s, $A, 'POST', '/partner/rooms/', $post + ['csrf' => tok($other)])['status'], 'with another session\'s token: 403');
same(403, go($s, $A, 'POST', '/partner/rooms/', $post + ['csrf' => ['x']])['status'], 'with a token sent as a list: 403');
same(403, go($s, $A, 'POST', '/partner/rooms/', $post, ['origin' => 'https://evil.example'])['status'], 'with the right token but from another site: 403');
same(403, go($s, $A, 'POST', '/partner/rooms/', $post, ['origin' => false])['status'], 'with the right token but no Origin or Referer: 403');
same($count, $nRooms(), 'none of them added a room');
$missed = [];
foreach ([['/partner/rates/', ['do' => 'confirm', 'room' => $roomA, 'valid_from' => $first, 'regular' => '1200', 'net' => '1000']], ['/partner/rates/', ['do' => 'withdraw', 'rate' => $dormRate]], ['/partner/dates/', ['do' => 'add', 'room' => $roomA, 'date_from' => $from, 'date_to' => $to, 'units' => '1']],
    ['/partner/profile/', ['do' => 'whatsapp', 'whatsapp' => '9812300088']], ['/partner/profile/', ['do' => 'password', 'current' => 'after the reset 4', 'password' => 'forged password 7']], ['/partner/logout/', []],
    ['/partner/login/', ['email' => 'owner.a@example.test', 'password' => 'after the reset 4']], ['/partner/forgot/', ['email' => 'owner.a@example.test']], ['/partner/reset/', ['t' => 'x', 'password' => 'forged password 7']]] as [$path, $form]) {
    if (go($s, $A, 'POST', $path, $form + ['csrf' => tok($other)])['status'] !== 403) {
        $missed[] = $path . ' ' . ($form['do'] ?? '');
    }
}
same([], $missed, 'every other form under /partner/ refuses a foreign token the same way');
ok(go($s, $A, 'GET', '/partner/')['status'] === 200 && login($s, $root, 'owner.a@example.test', 'after the reset 4')['status'] === 303, '... and the owner is still logged in, with the same password');
$r = go($s, $A, 'GET', '/partner/logout/');
ok($r['status'] === 303 && go($s, $A, 'GET', '/partner/')['status'] === 200, 'opening /partner/logout/ as a link does not log out (GET changes nothing)');
$gets = [(int) $val('SELECT COUNT(*) FROM stay_rooms'), $nRates(), $nBlocks()];
foreach (['/partner/rooms/?do=delete&room=' . $dorm, '/partner/rates/?do=withdraw&rate=' . $dormRate, '/partner/dates/?do=remove&block=' . (int) $val('SELECT id FROM stay_blocks WHERE room_id = ?', [$roomA])] as $path) {
    go($s, $A, 'GET', $path);
}
same($gets, [(int) $val('SELECT COUNT(*) FROM stay_rooms'), $nRates(), $nBlocks()], 'the same actions sent as GET do nothing');

group('The JSON API of the dashboard, and what the bell says');
$json = fn(array $r) => json_decode($r['body'], true);
$api  = '/api/partner.php?r=';
$bad  = [];
foreach (['rooms', 'notices', 'unread', 'read', 'soldout-add', 'soldout-remove', 'nope'] as $call) {
    foreach (['GET', 'POST'] as $how) {
        $x = fresh($s);
        $r = go($s, $x, $how, $api . $call);
        if ($r['status'] !== 401) {
            $bad[] = "$how $call {$r['status']}";
        }
    }
}
same([], $bad, 'logged out: 401 for every call');
$vB = $run("INSERT INTO vendors (name, kind, region, town, account_status) VALUES ('Second Owner', 'hotel', 'Goa', 'Anjuna', 'approved')");
$run('INSERT INTO vendor_users (vendor_id, email, password_hash, email_verified_at, created_at) VALUES (?, ?, ?, NOW(), NOW())', [$vB, 'api.b@example.test', ur_auth_hash('api b password')]);
$sB = $run("INSERT INTO stays (vendor_id, code, kind, created_at) VALUES (?, 'UR-S-API', 'hotel', NOW())", [$vB]);
$rB = $run("INSERT INTO stay_rooms (stay_id, name, unit, units_total, created_at) VALUES (?, 'Garden rooms', 'room_night', 2, NOW())", [$sB]);
$B  = login($s, $root, 'api.b@example.test', 'api b password');
$n1 = date('Y-m-d', strtotime('+40 days'));
$n2 = date('Y-m-d', strtotime('+41 days'));
$r  = go($s, $B, 'GET', $api . 'rooms&from=' . $n1 . '&days=3');
$d  = $json($r);
ok($r['status'] === 200 && array_column($d['rooms'], 'room_id') === [$rB] && str_contains($r['headers']['cache-control'] ?? '', 'no-store') && !str_contains($r['body'], 'vendor_id') && !str_contains($r['body'], 'hotel'), 'rooms: their own only, never stored, nothing of ours in it', $r['body']);
$sA = (int) $val('SELECT id FROM stays WHERE vendor_id = ? LIMIT 1', [$vidA]);
$rA = (int) $val('SELECT id FROM stay_rooms WHERE stay_id = ? LIMIT 1', [$sA]);
$bA = (int) $val('SELECT b.id FROM stay_blocks b JOIN stay_rooms r ON r.id = b.room_id JOIN stays x ON x.id = r.stay_id WHERE x.vendor_id = ? LIMIT 1', [$vidA]);
ok($sA > 0 && $rA > 0 && $bA > 0, 'owner A has a stay, a room and sold-out dates to try');
same([404, 404], [go($s, $B, 'GET', $api . 'rooms&stay=' . $sA)['status'], go($s, $B, 'GET', $api . 'rooms&stay=999999')['status']], 'another owner’s stay answers like one that does not exist');
$cnt  = fn(): array => [(int) $val('SELECT COUNT(*) FROM stay_blocks'), (int) $val('SELECT COUNT(*) FROM notices')];
$was  = $cnt();
$sell = ['room' => $rB, 'date_from' => $n1, 'date_to' => $n2, 'units' => '1'];
same([422, 404, 405, 403, 422, 404], [go($s, $B, 'POST', $api . 'soldout-add', ['room' => $rA] + $sell)['status'], go($s, $B, 'POST', $api . 'soldout-remove', ['block' => $bA])['status'], go($s, $B, 'GET', $api . 'soldout-add')['status'],
    go($s, $B, 'POST', $api . 'soldout-add', ['csrf' => 'x'] + $sell)['status'], go($s, $B, 'POST', $api . 'soldout-add', ['units' => '3'] + $sell)['status'], go($s, $B, 'GET', $api . 'overview')['status']],
    'another owner’s room and dates, a GET, no token, more rooms than there are, and our own figures: all refused');
same($was, $cnt(), '... and nothing changed');
same(200, go($s, $B, 'POST', $api . 'soldout-add', $sell)['status'], 'one of two rooms sold out');
$kinds = fn(string $who): array => $pdo->query("SELECT kind FROM notices WHERE recipient = '$who' AND link LIKE '%stay=$sB&%' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);
same([['soldout'], []], [$kinds('founder'), $kinds('owner:' . $vB)], 'we are told; one room is still free, so nobody hears "fully sold out"');
go($s, $B, 'POST', '/partner/dates/', ['do' => 'add', 'date_to' => $n1] + $sell);
same([['soldout', 'soldout', 'full'], ['full']], [$kinds('founder'), $kinds('owner:' . $vB)], 'the last one, by the plain form: both sides hear that it is full');
go($s, $B, 'POST', $api . 'soldout-add', ['date_to' => $n1] + $sell);
same(['full'], $kinds('owner:' . $vB), 'a night that was full already is not announced again');
$d = $json(go($s, $B, 'GET', $api . 'rooms&from=' . $n1 . '&days=3'))['rooms'][0]['nights'];
same([0, 1, 2], array_column($d, 'free'), 'three rows over one night of two rooms: 0 free, then 1, then 2');
$cal = go($s, $B, 'GET', '/partner/dates/?month=' . substr($n1, 0, 7))['body'];
ok(preg_match('~pt-day is-full" data-day="' . $n1 . '" href="[^"]*[?]night=' . $n1 . '&amp;[^"]*#date-form"~', $cal) === 1, 'the calendar shows that night as full, and each day is a link that fills the form');
ok(str_contains(go($s, $B, 'GET', '/partner/dates/?night=' . $n2)['body'], 'value="' . $n2 . '"'), '... which it does without JavaScript');
same(200, go($s, $B, 'POST', $api . 'soldout-remove', ['block' => (int) $val('SELECT MAX(id) FROM stay_blocks WHERE room_id = ?', [$rB])])['status'], 'removed');
same('open', $val("SELECT kind FROM notices WHERE recipient = 'founder' ORDER BY id DESC LIMIT 1"), '... and we are told');
$tell = fn(): int => (int) $val("SELECT COUNT(*) FROM notices WHERE recipient = 'founder' AND dedupe_key LIKE ?", ["room:$rB:%"]);
$rows = $cnt()[0];
for ($i = 0; $i < 12; $i++) {
    go($s, $B, 'POST', $api . 'soldout-add', $sell);
    $last = go($s, $B, 'POST', $api . 'soldout-remove', ['block' => (int) $val('SELECT MAX(id) FROM stay_blocks WHERE room_id = ?', [$rB])])['status'];
}
same([200, $rows, UR_ROOMS_NEWS], [$last, $cnt()[0], $tell()], 'adding and removing all day: every change is saved, but the team hears of one room ' . UR_ROOMS_NEWS . ' times a day at most');
$nA = $run("INSERT INTO notices (recipient, kind, title, link, dedupe_key, created_at) VALUES (?, 'test', 'For A', '/partner/', 'a1', NOW())", ['owner:' . $vidA]);
same([404, 404], [go($s, $B, 'POST', $api . 'read', ['id' => $nA])['status'], go($s, $B, 'POST', '/partner/notices/', ['do' => 'one', 'id' => $nA])['status']], 'owner B cannot mark owner A’s as read');
same([['unread' => 0], null], [$json(go($s, $B, 'POST', $api . 'read', ['all' => '1'])), $val('SELECT read_at FROM notices WHERE id = ?', [$nA])], '... not even with "all"');
ok(!str_contains(go($s, $B, 'GET', '/partner/notices/')['body'], 'For A') && !str_contains(go($s, $B, 'GET', $api . 'notices')['body'], 'For A'), '... nor read them');
same(401, go($s, $B, 'GET', '/api/ops.php?r=overview')['status'], 'an owner’s login opens nothing of our own API');
$pdo->exec("UPDATE vendors SET account_status = 'pending' WHERE id = $vB");
same([403, 403, 200, 200], [go($s, $B, 'GET', $api . 'rooms')['status'], go($s, $B, 'POST', $api . 'soldout-add', $sell)['status'], go($s, $B, 'GET', $api . 'unread')['status'], go($s, $B, 'GET', '/partner/notices/')['status']], 'not approved: no rooms and no changes, but their notifications');
$pdo->exec("UPDATE vendors SET account_status = 'suspended' WHERE id = $vB");
same([200, 403], [go($s, $B, 'GET', $api . 'rooms')['status'], go($s, $B, 'POST', $api . 'soldout-add', $sell)['status']], 'paused: reading only');
$k = $pdo->query("SELECT DISTINCT kind FROM notices WHERE recipient = 'founder'")->fetchAll(PDO::FETCH_COLUMN);
same([], array_values(array_diff(['application', 'confirmed', 'room', 'price', 'soldout', 'full', 'open'], $k)), 'in this whole run we were told of applications, confirmed emails, rooms, prices and sold-out dates');

group('A paused (suspended) owner');
$pdo->exec("UPDATE vendors SET account_status = 'suspended' WHERE id = $vidA");
$A = login($s, $root, 'owner.a@example.test', 'after the reset 4');
same(303, $A['status'], 'they can still log in');
$r = go($s, $A, 'GET', '/partner/');
ok($r['status'] === 200 && str_contains($r['body'], 'Paused') && str_contains($r['body'], 'you cannot change anything'), 'home says the account is paused');
$forms = [];
foreach (['/partner/rooms/', '/partner/rates/', '/partner/dates/', '/partner/profile/', '/partner/rooms/?edit=' . $dorm] as $path) {
    $r = go($s, $A, 'GET', $path);
    if ($r['status'] !== 200 || str_contains($r['body'], 'name="do"') || !str_contains($r['body'], 'Your account is paused')) {
        $forms[] = $path;
    }
}
same([], $forms, 'every page can be read, says why nothing can be changed, and has no form but Log out');
ok(str_contains(go($s, $A, 'GET', '/partner/rooms/')['body'], 'Deluxe double') && str_contains(go($s, $A, 'GET', '/partner/rates/')['body'], '₹1,150'), '... their rooms and prices are still listed');
$state = fn() => json_encode([$pdo->query('SELECT id, name, status FROM stay_rooms ORDER BY id')->fetchAll(), $pdo->query('SELECT id, status FROM stay_rates ORDER BY id')->fetchAll(), $pdo->query('SELECT id FROM stay_blocks ORDER BY id')->fetchAll(),
    $one('SELECT whatsapp FROM vendors WHERE id = ?', [$vidA]), $one('SELECT password_hash, session_epoch FROM vendor_users WHERE vendor_id = ?', [$vidA])]);
$before = $state();
$missed = [];
$blockA = (int) $val('SELECT id FROM stay_blocks WHERE room_id = ?', [$roomA]);
foreach ([['/partner/rooms/', $post], ['/partner/rooms/', ['do' => 'save', 'room' => $dorm, 'name' => 'Renamed', 'unit' => 'bed_night', 'units_total' => '6', 'bathroom' => 'shared']], ['/partner/rooms/', ['do' => 'delete', 'room' => $dorm]],
    ['/partner/rates/', ['do' => 'preview', 'room' => $roomA, 'valid_from' => $first, 'regular' => '1200', 'net' => '1000']], ['/partner/rates/', ['do' => 'confirm', 'room' => $roomA, 'valid_from' => $first, 'regular' => '1200', 'net' => '1000']],
    ['/partner/rates/', ['do' => 'withdraw', 'rate' => $dormRate]], ['/partner/dates/', ['do' => 'add', 'room' => $roomA, 'date_from' => $from, 'date_to' => $to, 'units' => '1']], ['/partner/dates/', ['do' => 'remove', 'block' => $blockA]],
    ['/partner/profile/', ['do' => 'whatsapp', 'whatsapp' => '9812300088']], ['/partner/profile/', ['do' => 'password', 'current' => 'after the reset 4', 'password' => 'paused password 8']]] as [$path, $form]) {
    $r = go($s, $A, 'POST', $path, $form);
    if ($r['status'] !== 403 || !str_contains($r['body'], 'Your account is paused.')) {
        $missed[] = $path . ' ' . $form['do'] . ' ' . $r['status'];
    }
}
same([], $missed, 'ten changes sent anyway: each is 403 with the reason');
same($before, $state(), '... and nothing changed');
$r = go($s, $A, 'POST', '/partner/logout/');
same([303, '/partner/login/', 303], [$r['status'], $r['headers']['location'] ?? '', go($s, $A, 'GET', '/partner/')['status']], 'they can log out');
$pdo->exec("UPDATE vendors SET account_status = 'approved' WHERE id = $vidA");

group('A login that is removed');
$A = login($s, $root, 'owner.c@example.test', 'second password 6');
$pdo->exec("DELETE FROM vendor_users WHERE email = 'owner.c@example.test'");
same(303, go($s, $A, 'GET', '/partner/')['status'], 'the session stops working on the next request');

group('The database is not reachable');
$down = new_root(['secret' => 'partner-test-secret-0123456789abcdef', 'mail' => ['transport' => 'file'], 'db' => ['port' => '1'] + $dbc]);
$s2 = routed_server($down);
$c = client();
$r = go($s2, $c, 'GET', '/partner/login/');
ok($r['status'] === 503 && str_contains($r['body'], 'cannot be reached right now'), '/partner/ pages answer 503 with a plain line');
$r = go($s2, $c, 'GET', '/partners/');
same(200, $r['status'], '/partners/ still opens');
$r = signup($s2, $c, ['email' => 'down@example.test']);
ok($r['status'] === 503 && str_contains($r['body'], 'Nothing was saved.') && str_contains($r['body'], 'value="down@example.test"'), 'a sign-up says it was not saved, and keeps what was typed');
$log2 = (string) @file_get_contents($down . '/php-error.log');
ok(!str_contains($log2, 'down@example.test') && !str_contains($log2, $dbc['pass']) && !preg_match('/PHP (Warning|Fatal|Deprecated|Notice)/', $log2), 'the log names the failure, with no email or password in it', $log2);
stop_server($s2);
use_root($root);

group('Nothing personal in the logs, nothing went wrong on the way');
$log = (string) @file_get_contents($root . '/php-error.log');
ok(!preg_match('/PHP (Warning|Fatal|Deprecated|Notice|Parse)|Uncaught|ur-partner:|ur-stays:/', $log), 'no PHP warning or error, and no failure logged by the partner pages', $log);
$personal = [];
foreach (['example.test', 'Zubeida', 'Testwala', 'Farrukh', 'Nomansland', '98123', 'correct horse', 'battery staple', 'after the reset', 'Testing Lane', '27AAPFU0939F1ZV', $verifyA, $reset, '127.0.0.1'] as $word) {
    if (str_contains($log, $word)) {
        $personal[] = $word;
    }
}
same([], $personal, 'no name, email, phone number, address, GST number, password, link token or IP address in the PHP error log');
stop_server($s);
finish();
