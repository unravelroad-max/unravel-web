<?php
/* Tests for the enquiry endpoint. From web/:   php tests/run.php

   Everything happens in throwaway folders (UR_TEST_ROOT): the real private_leads/ and config.php
   are never read or written. No email leaves the machine: the tests use the file transport, a
   pretend SMTP server on 127.0.0.1, and a php -S whose mail() writes to a file.
   Every name and number below is made up.

   The database code runs here against a stand-in that records the statements, and the
   statements are compared with "new DOCS/schema.sql" column by column. To run it against a real
   MariaDB or MySQL as well (tests/db.php), give one that has schema.sql imported and may be emptied:
     UR_TEST_DB='host=127.0.0.1;port=33061;name=ur_test;user=root;pass=...' php tests/run.php
   .htaccess and the deny files are checked here as text only; tests/apache.sh runs them on a real Apache. */
declare(strict_types=1);

require __DIR__ . '/lib.php';
require WEB . '/private_lib/leads.php';
date_default_timezone_set('Asia/Kolkata');

$NOW = strtotime('2026-12-23 12:00:00'); // a fixed "now" for the rules that depend on the date
$AT  = '2026-12-23 12:00:00';
$CATALOG = ['goa-couple-getaway' => 'Goa Couple Getaway', 'jaisalmer-desert-camp' => 'Jaisalmer Desert Camp', 'meghalaya' => 'Meghalaya'];
$NAME_MSG = "Enter your name in 2 to 60 characters: letters, numbers, spaces and . , ' - & ( )";
$PERSONAL = ['Zubeida', 'Testwala', '9812300011', '98123 00011', 'Farrukh', 'Nomansland', '9812300022', '9812300033', '9812300044', '9812300055', '9812300066', 'Quillon'];

function quote(array $over = []): array
{
    return $over + [
        'type' => 'quote', 'package_slug' => 'goa-couple-getaway', 'name' => 'Zubeida Testwala',
        'whatsapp' => '98123 00011', 'travel_month' => '2027-02', 'pax' => '2', 'hub' => 'delhi',
        'budget_band' => '15_25', 'stay_category' => '3star', 'note' => '', 'consent' => '1', 'hp_website' => '',
    ];
}
function waitlist(array $over = []): array
{
    return $over + ['type' => 'waitlist', 'package_slug' => 'meghalaya', 'name' => 'Farrukh Nomansland',
        'whatsapp' => '9812300022', 'preferred_month' => 'feb', 'party' => 'couple', 'consent' => '1'];
}
/** The same fields with a form token that is $age seconds old, and a month that is valid today. */
function signed(array $in, int $age = 5): array
{
    if (isset($in['travel_month']) && $in['travel_month'] === '2027-02') {
        $in['travel_month'] = date('Y-m', strtotime('first day of +2 months'));
    }
    $t = ur_form_token(time() - $age);
    return $in + ['form_ts' => (string) $t['ts'], 'form_sig' => $t['sig']];
}
/** The row a validated form becomes, ready to save. */
function lead_row(array $in, array $catalog, int $now): array
{
    $v = ur_lead_validate($in, $catalog, $now);
    if ($v['errors']) {
        throw new LogicException('test data is not valid: ' . json_encode($v['errors']));
    }
    return $v['lead'] + ['consent_at' => date('Y-m-d H:i:s', $now), 'consent_version' => 'v1', 'ip_hash' => str_repeat('a', 64)];
}

$root = new_root(['secret' => 'unit-test-secret-0123456789', 'mail' => ['transport' => 'file']]);

// ---------------------------------------------------------------------------------------------
group('Validation: a good quote');
$v = ur_lead_validate(quote(), $CATALOG, $NOW);
same([], $v['errors'], 'no errors');
same('+919812300011', $v['lead']['whatsapp'], 'WhatsApp number is stored as +91XXXXXXXXXX');
same(['quote', 'web_form', 'goa-couple-getaway', 2, 'delhi', '15_25', '3star', '2027-02', null],
    [$v['lead']['type'], $v['lead']['source'], $v['lead']['package_slug'], $v['lead']['pax'], $v['lead']['hub'],
     $v['lead']['budget_band'], $v['lead']['stay_category'], $v['lead']['travel_month'], $v['lead']['note']], 'fields map to the leads columns');

group('Validation: every rule and its message');
$cases = [
    // what, changed fields, field with the error, the message
    ['unknown type', ['type' => 'booking'], 'type', 'This form is out of date. Reload the page and try again.'],
    ['trip not in the catalogue', ['package_slug' => 'atlantis'], 'package_slug', 'Choose a trip from our list'],
    ['name too short', ['name' => 'Z'], 'name', $NAME_MSG],
    ['name too long', ['name' => str_repeat('a', 61)], 'name', $NAME_MSG],
    ['name with a sign that is not allowed', ['name' => 'Asha @ Ravi'], 'name', $NAME_MSG],
    ['name that starts like a formula', ['name' => '=Asha'], 'name', $NAME_MSG],
    ['name with a tag', ['name' => '<b>Zubeida</b>'], 'name', $NAME_MSG],
    ['name sent as a list', ['name' => ['Zubeida']], 'name', $NAME_MSG],
    ['no WhatsApp number', ['whatsapp' => ''], 'whatsapp', 'Enter a 10-digit Indian mobile number'],
    ['number starting with 5', ['whatsapp' => '5812300011'], 'whatsapp', 'Enter a 10-digit Indian mobile number'],
    ['9 digits', ['whatsapp' => '981230001'], 'whatsapp', 'Enter a 10-digit Indian mobile number'],
    ['11 digits', ['whatsapp' => '98123000111'], 'whatsapp', 'Enter a 10-digit Indian mobile number'],
    ['another country code', ['whatsapp' => '+1 9812300011'], 'whatsapp', 'Enter a 10-digit Indian mobile number'],
    ['letters in the number', ['whatsapp' => '98123x0011'], 'whatsapp', 'Enter a 10-digit Indian mobile number'],
    ['no month and no dates', ['travel_month' => ''], 'travel_month', 'Choose a month or exact dates'],
    ['a month that has passed', ['travel_month' => '2026-11'], 'travel_month', 'Choose a month between December 2026 and December 2027'],
    ['a month over 12 months away', ['travel_month' => '2028-01'], 'travel_month', 'Choose a month between December 2026 and December 2027'],
    ['month 13', ['travel_month' => '2027-13'], 'travel_month', 'Choose a month between December 2026 and December 2027'],
    ['a month as a word', ['travel_month' => 'Feb'], 'travel_month', 'Choose a month between December 2026 and December 2027'],
    ['start date yesterday', ['travel_month' => '', 'date_from' => '2026-12-22'], 'date_from', 'Enter a start date from today onwards'],
    ['start date that does not exist', ['travel_month' => '', 'date_from' => '2027-02-30'], 'date_from', 'Enter a start date from today onwards'],
    ['start date over 12 months away', ['travel_month' => '', 'date_from' => '2028-01-05'], 'date_from', 'Choose a start date within the next 12 months'],
    ['end date with no start date', ['travel_month' => '', 'date_to' => '2027-02-15'], 'date_from', 'Enter a start date from today onwards'],
    ['end before start', ['travel_month' => '', 'date_from' => '2027-02-12', 'date_to' => '2027-02-10'], 'date_to', 'Enter an end date on or after the start date'],
    ['no travellers', ['pax' => ''], 'pax', 'Enter the number of travellers, from 1 to 20'],
    ['0 travellers', ['pax' => '0'], 'pax', 'Enter the number of travellers, from 1 to 20'],
    ['21 travellers', ['pax' => '21'], 'pax', 'Enter the number of travellers, from 1 to 20'],
    ['2.5 travellers', ['pax' => '2.5'], 'pax', 'Enter the number of travellers, from 1 to 20'],
    ['travellers as a word', ['pax' => 'two'], 'pax', 'Enter the number of travellers, from 1 to 20'],
    ['-1 travellers', ['pax' => '-1'], 'pax', 'Enter the number of travellers, from 1 to 20'],
    ['no starting city', ['hub' => ''], 'hub', 'Choose where you start from'],
    ['unknown starting city', ['hub' => 'mumbai'], 'hub', 'Choose where you start from'],
    ['no budget', ['budget_band' => ''], 'budget_band', 'Choose a budget range'],
    ['unknown budget', ['budget_band' => '10k'], 'budget_band', 'Choose a budget range'],
    ['unknown stay', ['stay_category' => 'palace'], 'stay_category', 'Choose a stay type'],
    ['note of 501 characters', ['note' => str_repeat('n', 501)], 'note', 'Keep the note to 500 characters or fewer'],
    ['consent not ticked', ['consent' => ''], 'consent', 'Tick the box so we can contact you on WhatsApp'],
    ['consent = 0', ['consent' => '0'], 'consent', 'Tick the box so we can contact you on WhatsApp'],
    ['custom: place of 121 characters', ['type' => 'custom', 'destination_idea' => str_repeat('p', 121)], 'destination_idea', 'Keep the place to 120 characters or fewer'],
    ['custom: unknown kind of trip', ['type' => 'custom', 'vibe' => 'casino'], 'vibe', 'Choose from the kinds of trip shown'],
    ['waitlist: no trip', ['type' => 'waitlist', 'package_slug' => '', 'preferred_month' => 'feb', 'party' => 'couple'], 'package_slug', 'Choose a trip'],
    ['waitlist: no month', ['type' => 'waitlist', 'package_slug' => 'meghalaya', 'party' => 'couple'], 'preferred_month', 'Choose a month: Feb, Mar, Apr or Later'],
    ['waitlist: unknown month', ['type' => 'waitlist', 'package_slug' => 'meghalaya', 'preferred_month' => 'may', 'party' => 'couple'], 'preferred_month', 'Choose a month: Feb, Mar, Apr or Later'],
    ['waitlist: no party', ['type' => 'waitlist', 'package_slug' => 'meghalaya', 'preferred_month' => 'feb'], 'party', 'Choose couple or group'],
    ['waitlist: unknown party', ['type' => 'waitlist', 'package_slug' => 'meghalaya', 'preferred_month' => 'feb', 'party' => 'family'], 'party', 'Choose couple or group'],
];
foreach ($cases as [$what, $over, $field, $message]) {
    $errors = ur_lead_validate(quote($over), $CATALOG, $NOW)['errors'];
    ok(($errors[$field] ?? null) === $message && count($errors) === 1, "$what -> $field: \"$message\"", $errors);
}
$errors = ur_lead_validate([], $CATALOG, $NOW)['errors'];
same(['type', 'name', 'whatsapp', 'consent', 'travel_month', 'pax', 'hub', 'budget_band'], array_keys($errors), 'an empty form reports every required field at once');

group('Validation: what is accepted');
foreach (["Asha O'Neil-Rao", 'Asha O’Neil', 'Dr. A P Singh', 'रीना शर्मा', 'Jo', 'Asha & Ravi', 'Asha, Ravi', 'Asha (Ravi)', 'R2 D2', "क्\u{200D}ष रीना", str_repeat('a', 60)] as $name) {
    same([], ur_lead_validate(quote(['name' => $name]), $CATALOG, $NOW)['errors'], "name \"$name\"");
}
foreach (['1', 1, true, 'on'] as $c) {
    same([], ur_lead_validate(quote(['consent' => $c]), $CATALOG, $NOW)['errors'], 'consent ' . var_export($c, true));
}
foreach (['2026-12', '2027-12'] as $m) {
    same([], ur_lead_validate(quote(['travel_month' => $m]), $CATALOG, $NOW)['errors'], "month $m (the first and the last allowed)");
}
foreach (['1', '20', 2, ' 4 '] as $p) {
    same([], ur_lead_validate(quote(['pax' => $p]), $CATALOG, $NOW)['errors'], 'travellers ' . var_export($p, true));
}
same(null, ur_lead_validate(quote(['stay_category' => '']), $CATALOG, $NOW)['lead']['stay_category'], 'stay is optional');
$v = ur_lead_validate(quote(['travel_month' => '', 'date_from' => '2027-02-12', 'date_to' => '2027-02-15']), $CATALOG, $NOW);
same([[], '2027-02-12', '2027-02-15', '2027-02'], [$v['errors'], $v['lead']['date_from'], $v['lead']['date_to'], $v['lead']['travel_month']], 'exact dates instead of a month; the month is worked out from them');
$v = ur_lead_validate(quote(['note' => "<b>Window</b> seat <script>alert(1)</script>\r\nplease"]), $CATALOG, $NOW);
same("<b>Window</b> seat <script>alert(1)</script>\nplease", $v['lead']['note'], 'the note is kept as typed, tags and all (every output escapes it)');
$v = ur_lead_validate(quote(['note' => 'Budget <40k per person, veg food']), $CATALOG, $NOW);
same([[], 'Budget <40k per person, veg food', 'Budget <40k per person, veg food'], [$v['errors'], $v['lead']['note'], $v['extra']['note']], 'a note with "<" in it is not cut there');
$v = ur_lead_validate(quote(['type' => 'custom', 'package_slug' => '', 'destination_idea' => 'Spiti <June']), $CATALOG, $NOW);
same([[], 'Spiti <June'], [$v['errors'], $v['lead']['destination_idea']], 'a place with "<" in it is not cut there');
$v = ur_lead_validate(quote(['utm_source' => str_repeat('u', 200), 'referrer' => 'https://instagram.com/', 'landing_path' => '/trips/goa-couple-getaway/']), $CATALOG, $NOW);
same([[], 120, 'https://instagram.com/'], [$v['errors'], strlen((string) $v['lead']['utm_source']), $v['lead']['referrer']], 'tracking fields are cut to 120 characters, never an error');
$v = ur_lead_validate(quote(['package_slug' => '']), $CATALOG, $NOW);
same([[], 'custom', null], [$v['errors'], $v['lead']['type'], $v['lead']['package_slug']], 'a quote with no trip chosen is saved as a custom request');
same([], ur_lead_validate(quote(['package_slug' => 'some-new-trip']), null, $NOW)['errors'], 'catalogue unreadable: a slug-shaped trip is still accepted');
ok(isset(ur_lead_validate(quote(['package_slug' => 'Not A Slug!']), null, $NOW)['errors']['package_slug']), 'catalogue unreadable: a trip that is not slug-shaped is refused');

group('Validation: custom trip and waitlist answers');
$v = ur_lead_validate(quote(['type' => 'custom', 'package_slug' => '', 'destination_idea' => 'Spiti Valley', 'vibe' => ['snow', 'desert'], 'note' => 'slow pace']), $CATALOG, $NOW);
same([[], 'Spiti Valley', '[Vibe: snow, desert] slow pace', ['snow', 'desert'], 'slow pace'],
    [$v['errors'], $v['lead']['destination_idea'], $v['lead']['note'], $v['extra']['vibe'], $v['extra']['note']],
    'destination_idea has its column; vibe goes in front of the note with a label');
same('[Vibe: snow, hills]', ur_lead_validate(quote(['type' => 'custom', 'vibe' => 'snow, hills']), $CATALOG, $NOW)['lead']['note'], 'vibe as a comma list');
$v = ur_lead_validate(quote(['type' => 'custom', 'vibe' => 'snow', 'note' => str_repeat('n', 500)]), $CATALOG, $NOW);
same([[], 500, true, 500], [$v['errors'], mb_strlen($v['lead']['note']), str_starts_with($v['lead']['note'], '[Vibe: snow] nnn'), mb_strlen($v['extra']['note'])],
    'label + a 500-character note: the column gets 500 characters, the email gets the whole note');
$v = ur_lead_validate(waitlist(), $CATALOG, $NOW);
same([[], 'waitlist', 'waitlist', 'meghalaya', '2027-02', 'couple', '[Preferred month: Feb] [Party: couple]', null],
    [$v['errors'], $v['lead']['type'], $v['lead']['source'], $v['lead']['package_slug'], $v['lead']['travel_month'], $v['lead']['traveller_type'], $v['lead']['note'], $v['lead']['pax']],
    'waitlist: Feb + couple -> travel_month 2027-02, traveller_type couple, both labelled in the note');
$v = ur_lead_validate(waitlist(['preferred_month' => 'Later', 'party' => 'Group']), $CATALOG, $NOW);
same([[], null, 'unknown', '[Preferred month: Later] [Party: group]'], [$v['errors'], $v['lead']['travel_month'], $v['lead']['traveller_type'], $v['lead']['note']],
    'waitlist: Later + group -> no travel_month, traveller_type unknown');
same('2028-02', ur_lead_validate(waitlist(), $CATALOG, strtotime('2027-03-10 12:00:00'))['lead']['travel_month'], 'waitlist: "Feb" chosen in March 2027 means February 2028');

group('Phone normalisation');
foreach (['9812300011', '98123 00011', '+91 98123 00011', '+919812300011', '919812300011', '91 98123-00011', '09812300011', '(+91) 98123.00011', '  9812300011  '] as $raw) {
    same('+919812300011', ur_lead_phone(trim($raw)), "\"$raw\" -> +919812300011");
}
same('+919123456789', ur_lead_phone('9123456789'), 'a 10-digit number that itself starts with 91 keeps its 91');
same('+916000000000', ur_lead_phone('6000000000'), 'numbers may start with 6');
foreach (['5812300011', '981230001', '98123000111', '0919812300011', '+1 9812300011', '98123x0011', ''] as $raw) {
    same(null, ur_lead_phone($raw), "\"$raw\" is refused");
}

// ---------------------------------------------------------------------------------------------
group('Form token: ur_form_token() and its limits');
$t = ur_form_token();
ok(is_int($t['ts']) && abs($t['ts'] - time()) <= 1 && preg_match('/^[0-9a-f]{64}$/', $t['sig']) === 1 && array_keys($t) === ['ts', 'sig'], "returns ['ts' => int, 'sig' => 64 hex characters]");
$t = ur_form_token(1000000);
same('young', ur_form_token_problem('1000000', $t['sig'], 1000000), 'sent the same second: refused as too quick');
same('young', ur_form_token_problem('1000000', $t['sig'], 1000002), '2 seconds old: refused');
same(null, ur_form_token_problem('1000000', $t['sig'], 1000003), '3 seconds old: accepted');
same(null, ur_form_token_problem(1000000, $t['sig'], 1000003), 'the timestamp may arrive as a number (JSON)');
same(null, ur_form_token_problem('1000000', $t['sig'], 1007200), 'exactly 2 hours old: accepted');
same('old', ur_form_token_problem('1000000', $t['sig'], 1007201), '2 hours and 1 second old: refused');
same('young', ur_form_token_problem('1000000', $t['sig'], 999990), 'a timestamp from the future: refused');
same('bad', ur_form_token_problem('1000001', $t['sig'], 1000010), 'timestamp changed after signing: refused');
same('bad', ur_form_token_problem('1000000', str_repeat('0', 64), 1000010), 'wrong signature: refused');
same('bad', ur_form_token_problem(null, null, 1000010), 'no token: refused');
same('bad', ur_form_token_problem(['1000000'], [$t['sig']], 1000010), 'token sent as lists: refused, no crash');
same('bad', ur_form_token_problem('1e6', $t['sig'], 1000010), 'timestamp that is not plain digits: refused');

group('Flash cookie: sealing');
$sealed = ur_form_seal(['ok' => false, 'old' => ['name' => 'Zubeida Testwala', 'whatsapp' => '9812300011']]);
ok(!str_contains($sealed, 'Zubeida') && !str_contains(base64_decode(strtr($sealed, '-_', '+/')), 'Zubeida') && !str_contains($sealed, '9812300011'), 'the sealed value does not show the name or number');
same('Zubeida Testwala', ur_form_unseal($sealed)['old']['name'] ?? null, 'it opens again with the same secret');
$tampered = $sealed;
$tampered[20] = $tampered[20] === 'A' ? 'B' : 'A';
same(null, ur_form_unseal($tampered), 'a changed value is refused');
same(null, ur_form_unseal(ur_form_seal(['ok' => true], -1)), 'an expired value is refused');
same(null, ur_form_unseal('not-a-cookie'), 'rubbish is refused');
$other = new_root(['secret' => 'another-secret-0123456789abcdef']);
same(null, ur_form_unseal($sealed), 'a value sealed with another secret is refused');
use_root($root);

group('UR_TEST_ROOT is for tests only');
same([$root, realpath(WEB), realpath(WEB), realpath(WEB)], [ur_root('cli'), ur_root('litespeed'), ur_root('apache2handler'), ur_root('fpm-fcgi')], 'read on the command line and the preview server, ignored under a web server');

// ---------------------------------------------------------------------------------------------
group('Catalogue: packages.json and its last good copy (site.php)');
$site = sys_get_temp_dir() . '/ur-test-site-' . bin2hex(random_bytes(5));
mkdir($site . '/private_lib', 0700, true);
mkdir($site . '/private_data', 0700);
copy(WEB . '/private_lib/site.php', $site . '/private_lib/site.php'); // site.php finds private_data/ beside its own folder
$GLOBALS['ur_test']['tmp'][] = $site;
$pk = $site . '/private_data/packages.json';
$slugs = function (string $json, int $age) use ($site, $pk): string {
    file_put_contents($pk, $json);
    touch($pk, time() + $age); // each new file is newer than the cache
    return (string) shell_exec(escapeshellarg(PHP_BINARY) . ' -d date.timezone=UTC -d display_errors=1 -r ' . escapeshellarg('require $argv[1]; echo implode(",", array_column(ur_packages(), "slug")), "|", date_default_timezone_get();') . ' -- ' . escapeshellarg($site . '/private_lib/site.php') . ' 2>&1');
};
$good = '[{"slug":"goa","status":"enquiry_only"},{"slug":"secret-draft","status":"draft"},{"slug":"megh","status":"waitlist"}]';
same('goa,megh|Asia/Kolkata', $slugs($good, 10), 'a good file: the public trips are listed (and site.php sets Jaipur time, whatever the server says)');
same($good, (string) @file_get_contents($site . '/private_data/packages.cache.json'), '... and it becomes the last good copy');
foreach ([
    'valid JSON, every trip a draft' => '[{"slug":"x","status":"draft"}]',
    'valid JSON, the wrong shape'    => '[{"foo":1}]',
    'valid JSON, an empty list'      => '{"packages":[]}',
    'broken JSON'                    => '[{"slug":',
] as $what => $json) {
    $age = ($age ?? 10) + 10;
    same(['goa,megh|Asia/Kolkata', $good], [$slugs($json, $age), (string) @file_get_contents($site . '/private_data/packages.cache.json')], "$what: the last good copy is still served, and is not overwritten");
}
$better = '[{"slug":"goa","status":"enquiry_only"},{"slug":"spiti","status":"enquiry_only"}]';
same(['goa,spiti|Asia/Kolkata', $better], [$slugs($better, 100), (string) @file_get_contents($site . '/private_data/packages.cache.json')], 'the next good file is served and replaces the copy');

// ---------------------------------------------------------------------------------------------
group('Rate limit and flood guard');
$ip = str_repeat('1', 64);
$results = [];
for ($i = 0; $i < 6; $i++) {
    $results[] = ur_lead_rate($ip, 'k' . $i, 5000 + $i);
}
same([[], [], [], [], [], ['limited' => true]], $results, '5 sends in 10 minutes pass, the 6th is limited');
same([], ur_lead_rate(str_repeat('2', 64), 'k', 5006), 'another address is not affected');
same(['limited' => true], ur_lead_rate($ip, 'k', 5000 + 599), 'still limited 9 minutes 59 seconds after the first send');
same([], ur_lead_rate($ip, 'k', 5000 + 600), 'free again 10 minutes after the first send');
$ip = str_repeat('3', 64);
ur_lead_rate($ip, 'form-a', 9000);
ur_lead_rate_saved($ip, 'form-a', 'UR-2612-CTEST', 9000);
same(['replay' => 'UR-2612-CTEST'], ur_lead_rate($ip, 'form-a', 9004), 'flood guard: the same form again within 10 seconds (double tap) gets the same reference');
same([], ur_lead_rate($ip, 'form-b', 9009), 'flood guard: a different form within 10 seconds is not held back (the 5-in-10-minutes rule covers it)');
same([], ur_lead_rate($ip, 'form-a', 9010), 'flood guard: 10 seconds after the saved lead, the same form may be saved again');
$state = (string) file_get_contents($root . '/private_leads/ratelimit.json');
ok(preg_match('/^[\[\]{}",:0-9a-zA-Z_-]+$/', $state) === 1 && !str_contains($state, '127.0.0.1'), 'ratelimit.json holds hashes, times and references only');
$a = ur_lead_ip_hash(ur_config(), ['REMOTE_ADDR' => '203.0.113.7']);
ok(preg_match('/^[0-9a-f]{64}$/', $a) === 1 && $a !== hash('sha256', '203.0.113.7') && $a !== ur_lead_ip_hash(ur_config(), ['REMOTE_ADDR' => '203.0.113.8']), 'IP addresses are stored as a salted SHA-256, never raw');
same($a, ur_lead_ip_hash(['client_ip_header' => 'HTTP_CF_CONNECTING_IP'] + ur_config(), ['REMOTE_ADDR' => '10.0.0.1', 'HTTP_CF_CONNECTING_IP' => '203.0.113.7']), 'client_ip_header: the visitor address is taken from the proxy header');
$broken = new_root(['secret' => 'unit-test-secret-0123456789'], false);
same([], ur_lead_rate($ip, 'k', 9100), 'when the limiter cannot write its file, nobody is limited');
use_root($root);
foreach (['[1]', '{"' . $ip . '":{"hits":5}}', '{"' . $ip . '":"x"}', '{"' . $ip . '":{"hits":[1],"ok_at":"soon"}}', 'not json'] as $bad) {
    file_put_contents($root . '/private_leads/ratelimit.json', $bad);
    $got = 'threw';
    try {
        $got = ur_lead_rate($ip, 'k', 9200);
    } catch (Throwable $e) {
    }
    same([], $got, "a malformed ratelimit.json ($bad) limits nobody and is replaced");
}
ok(is_array(json_decode((string) file_get_contents($root . '/private_leads/ratelimit.json'), true)[$ip]['hits'] ?? null), 'after that the file is well-formed again');
reset_rate($root);

// ---------------------------------------------------------------------------------------------
group('CSV fallback: writing and the formula guard');
foreach (['=1+1' => "'=1+1", '+919812300011' => "'+919812300011", '-2+3' => "'-2+3", '@SUM(A1)' => "'@SUM(A1)", "\tx" => "'\tx", "\rx" => "'\rx", 'plain' => 'plain', '' => '', '2027-02' => '2027-02', 'a=b' => 'a=b'] as $in => $out) {
    same($out, ur_lead_csv_cell($in), 'cell ' . json_encode($in) . ' -> ' . json_encode($out));
}
$lead = lead_row(quote(['note' => "=HYPERLINK(\"http://x\",\"y\"), with a comma\nand a second line", 'utm_source' => '@cmd', 'utm_medium' => '-1+1', 'utm_campaign' => '+x']), $CATALOG, $NOW);
$first = ur_lead_save_csv($lead, $AT);
ok(preg_match('/^UR-2612-C[2-9A-HJ-NP-Z]{4}$/', $first['ref']) === 1 && $first['updated'] === false, 'no database id: the reference is UR-{YYMM}-C + 4 characters (' . $first['ref'] . ')');
$lines = file($root . '/private_leads/leads.csv');
same(implode(',', UR_CSV_COLUMNS), trim($lines[0]), 'the first line is the header');
$rows = csv_rows($root);
same(1, count($rows), 'one row for one lead');
same([$first['ref'], 'created', $AT, $AT, 'quote', 'goa-couple-getaway', 'Zubeida Testwala', "'+919812300011", '2', 'delhi', str_repeat('a', 64)],
    [$rows[0]['lead_ref'], $rows[0]['event'], $rows[0]['saved_at'], $rows[0]['created_at'], $rows[0]['type'], $rows[0]['package_slug'], $rows[0]['name'], $rows[0]['whatsapp'], $rows[0]['pax'], $rows[0]['hub'], $rows[0]['ip_hash']],
    'the row holds the lead');
same(["'=HYPERLINK(\"http://x\",\"y\"), with a comma\nand a second line", "'@cmd", "'-1+1", "'+x"],
    [$rows[0]['note'], $rows[0]['utm_source'], $rows[0]['utm_medium'], $rows[0]['utm_campaign']],
    'cells starting with = @ - + get an apostrophe; commas, quotes and line breaks survive');
same('0600', substr(sprintf('%o', fileperms($root . '/private_leads/leads.csv')), -4), 'the file is readable by its owner only');

group('CSV fallback: dedupe');
$again = ur_lead_save_csv(lead_row(quote(['pax' => '4', 'whatsapp' => '+91 98123 00011']), $CATALOG, $NOW + 3600), '2026-12-23 13:00:00');
$rows = csv_rows($root);
same([$first['ref'], true, 2, 'updated', '4', $AT, '2026-12-23 13:00:00'],
    [$again['ref'], $again['updated'], count($rows), $rows[1]['event'], $rows[1]['pax'], $rows[1]['created_at'], $rows[1]['saved_at']],
    'same number + same trip an hour later: same reference, a second row marked "updated" with the new answers');
$other = ur_lead_save_csv(lead_row(quote(['package_slug' => 'jaisalmer-desert-camp']), $CATALOG, $NOW), '2026-12-23 13:05:00');
ok($other['ref'] !== $first['ref'] && $other['updated'] === false, 'same number, another trip: a new lead');
$other = ur_lead_save_csv(lead_row(quote(['whatsapp' => '9812300033']), $CATALOG, $NOW), '2026-12-23 13:06:00');
ok($other['ref'] !== $first['ref'] && $other['updated'] === false, 'same trip, another number: a new lead');
$late = ur_lead_save_csv(lead_row(quote(), $CATALOG, $NOW), '2026-12-24 12:00:01');
ok($late['ref'] !== $first['ref'] && $late['updated'] === false, 'same number + trip 24 hours and 1 second later: a new lead');
$c1 = ur_lead_save_csv(lead_row(quote(['type' => 'custom', 'package_slug' => '', 'whatsapp' => '9812300044']), $CATALOG, $NOW), $AT);
$c2 = ur_lead_save_csv(lead_row(quote(['type' => 'custom', 'package_slug' => '', 'whatsapp' => '9812300044', 'destination_idea' => 'Spiti']), $CATALOG, $NOW), '2026-12-23 12:30:00');
ok($c1['ref'] !== $c2['ref'] && $c2['updated'] === false, 'two custom requests (no trip) from one number within 24 hours are two leads: one must not replace the other');

group('CSV fallback: honeypot hits are kept, marked spam');
$n = count(csv_rows($root));
$sp = ur_lead_save_csv(lead_row(quote(), $CATALOG, $NOW), '2026-12-23 13:10:00', true);
$rows = csv_rows($root);
ok($sp['ref'] !== $first['ref'] && $sp['updated'] === false && count($rows) === $n + 1 && end($rows)['event'] === 'spam' && end($rows)['name'] === 'Zubeida Testwala', 'a spam save is its own row with event "spam", never an update of a real lead');
$real = ur_lead_save_csv(lead_row(quote(['whatsapp' => '9812300055', 'package_slug' => 'meghalaya', 'type' => 'waitlist', 'preferred_month' => 'feb', 'party' => 'couple']), $CATALOG, $NOW), '2026-12-23 13:11:00', true);
$next = ur_lead_save_csv(lead_row(quote(['whatsapp' => '9812300055', 'package_slug' => 'meghalaya', 'type' => 'waitlist', 'preferred_month' => 'feb', 'party' => 'couple']), $CATALOG, $NOW), '2026-12-23 13:12:00');
ok($next['ref'] !== $real['ref'] && $next['updated'] === false, 'a real lead after a spam row with the same number and trip is a new lead, not an update of the spam row');

$legacy = new_root(['secret' => 'unit-test-secret-0123456789']);
file_put_contents($legacy . '/private_leads/leads.csv', "time,contact\n2026-12-01 10:00,someone@example.com\n");
$r = ur_lead_save_csv($lead, $AT);
same("time,contact\n2026-12-01 10:00,someone@example.com\n", (string) file_get_contents($legacy . '/private_leads/leads.csv'), 'an older leads.csv with other columns (the Coming Soon page) is left exactly as it is');
$v2 = file($legacy . '/private_leads/leads-v2.csv') ?: [];
ok(count($v2) >= 2 && trim($v2[0]) === implode(',', UR_CSV_COLUMNS) && str_starts_with($v2[1], $r['ref'] . ',created,'), '... and the new lead goes to leads-v2.csv under our own header');
$r2 = ur_lead_save_csv($lead, '2026-12-23 12:20:00');
same([$r['ref'], true], [$r2['ref'], $r2['updated']], '... where dedupe still works');
same($legacy . '/private_leads/leads-v2.csv', ur_lead_csv_file(), 'ur_lead_csv_file() names the file in use');
use_root($root);
same($root . '/private_leads/leads.csv', ur_lead_csv_file(), 'with our own leads.csv it stays leads.csv');

// ---------------------------------------------------------------------------------------------
group('Choosing where to save');
$lead = lead_row(quote(['whatsapp' => '9812300033', 'package_slug' => 'jaisalmer-desert-camp']), $CATALOG, $NOW);
$r = ur_lead_store(ur_config(), $lead, $AT);
same('csv', $r['store'], 'no database configured -> CSV');
$down = new_root(['secret' => 'unit-test-secret-0123456789', 'db' => ['host' => '127.0.0.1', 'port' => 1, 'name' => 'ur', 'user' => 'ur', 'pass' => 'wrong']]);
$r = ur_lead_store(ur_config(), $lead, $AT);
same(['csv', 1], [$r['store'], count(csv_rows($down))], 'database configured but unreachable -> the lead lands in the CSV');
$log = (string) @file_get_contents($down . '/php-error.log');
ok(str_contains($log, 'ur-lead: database failed: PDOException') && !str_contains($log, '9812300033') && !str_contains($log, 'Zubeida'), 'the failure is logged as a class and a place, with no personal data', $log);
// A database that takes the connection and then never answers (frozen, overloaded). Run in a child
// process with a time limit, so that a hang fails this check instead of stopping the whole run.
$port = free_port();
$mute = proc_open([PHP_BINARY, '-r', '$s = stream_socket_server("tcp://127.0.0.1:" . $argv[1]); $held = []; while (true) { $held[] = @stream_socket_accept($s, 600); }', '--', (string) $port],
    [0 => ['file', '/dev/null', 'r'], 1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
$GLOBALS['ur_test']['procs'][] = $mute;
wait_port($port);
$frozen = new_root(['secret' => 'unit-test-secret-0123456789', 'db' => ['host' => '127.0.0.1', 'port' => $port, 'name' => 'ur', 'user' => 'ur', 'pass' => 'x']]);
$got = json_decode((string) shell_exec('timeout 25 ' . escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg(
    'putenv("UR_TEST_ROOT=" . $argv[1]); ini_set("error_log", $argv[1] . "/php-error.log"); require $argv[2]; $t = microtime(true);'
    . '$r = ur_lead_store(ur_config(), json_decode($argv[3], true), $argv[4]); echo json_encode([$r["store"], microtime(true) - $t]);'
) . ' -- ' . escapeshellarg($frozen) . ' ' . escapeshellarg(WEB . '/private_lib/leads.php') . ' ' . escapeshellarg((string) json_encode($lead)) . ' ' . escapeshellarg($AT) . ' 2>&1'), true);
ok(is_array($got) && $got[0] === 'csv' && $got[1] < 10 && count(csv_rows($frozen)) === 1, 'database that accepts the connection and then says nothing -> given up on within seconds, and the lead lands in the CSV', $got ?? 'no answer in 25 seconds: the request would hang');
proc_terminate($mute);
$nowhere = new_root(['secret' => 'unit-test-secret-0123456789'], false);
$r = ur_lead_store(ur_config(), $lead, $AT);
ok($r['store'] === null && preg_match('/^UR-2612-C/', $r['ref']) === 1, 'database and CSV both fail -> store is null (the caller must not claim success unless the email goes)');
use_root($root);

// ---------------------------------------------------------------------------------------------
group('Database code against a stand-in (the SQL itself is NOT RUN on a real server)');

class FakeStatement extends PDOStatement
{
    public function __construct(private FakePDO $db, private string $sql)
    {
    }
    public function execute(?array $params = null): bool
    {
        $this->db->log[] = [preg_replace('/\s+/', ' ', trim($this->sql)), $params ?? []];
        if ($this->db->failOn !== '' && str_contains($this->sql, $this->db->failOn)) {
            throw new PDOException('Incorrect string value for Zubeida 9812300011'); // a message that quotes personal data
        }
        return true;
    }
    public function fetch(int $mode = PDO::FETCH_DEFAULT, int $cursorOrientation = PDO::FETCH_ORI_NEXT, int $cursorOffset = 0): mixed
    {
        return $this->db->found;
    }
}
class FakePDO extends PDO
{
    public array $log = [];
    public array|false $found = false;
    public string $failOn = '';
    public array $tx = [];
    public function __construct()
    {
    }
    public function prepare(string $query, array $options = []): PDOStatement|false
    {
        return new FakeStatement($this, $query);
    }
    public function beginTransaction(): bool
    {
        $this->tx[] = 'begin';
        return true;
    }
    public function commit(): bool
    {
        $this->tx[] = 'commit';
        return true;
    }
    public function rollBack(): bool
    {
        $this->tx[] = 'rollback';
        return true;
    }
    public function inTransaction(): bool
    {
        return end($this->tx) === 'begin';
    }
    public function lastInsertId(?string $name = null): string|false
    {
        return '42';
    }
}

/** Column names and ENUM values of one table, read from schema.sql. */
function schema_table(string $table): array
{
    $sql = (string) file_get_contents(WEB . '/../new DOCS/schema.sql');
    preg_match('/CREATE TABLE IF NOT EXISTS ' . $table . ' \((.*?)\n\) ENGINE/s', $sql, $m);
    $cols = [];
    foreach (explode("\n", $m[1] ?? '') as $line) {
        if (preg_match('/^\s+([a-z_]+)\s+([A-Z]+)(\(([^)]*)\))?/', $line, $c)) {
            $cols[$c[1]] = $c[2] === 'ENUM' ? str_getcsv(str_replace("'", '', $c[4]), ',', '"', '') : $c[2] . ($c[3] ?? '');
        }
    }
    return $cols;
}
$leadsCols  = schema_table('leads');
$eventsCols = schema_table('lead_events');
ok(count($leadsCols) === 33 && isset($leadsCols['lead_ref'], $leadsCols['ip_hash']) && count($eventsCols) === 8, 'schema.sql was read: 33 columns in leads, 8 in lead_events', [count($leadsCols), count($eventsCols)]);

$lead = lead_row(quote(), $CATALOG, $NOW);
$db = new FakePDO();
$r = ur_db_save_lead($db, $lead, $AT);
same(['ref' => 'UR-2612-0042', 'updated' => false], $r, 'new lead with id 42 -> reference UR-2612-0042');
same(['begin', 'commit'], $db->tx, 'one transaction, committed');
same(['SELECT', 'INSERT INTO leads', 'UPDATE leads SET lead_ref', 'INSERT INTO lead_events'], array_map(fn($s) => preg_match('/^(SELECT|INSERT INTO \w+|UPDATE leads SET lead_ref)/', $s[0], $m) ? $m[1] : $s[0], $db->log), 'order: look for a duplicate, insert, set the reference, log the event');
same([$lead['whatsapp'], $lead['package_slug'], '2026-12-22 12:00:00'], $db->log[0][1], 'the duplicate search uses the number, the trip and "24 hours ago"');
same([42, 'created', null, 'new', null, 'system', $AT], $db->log[3][1], "lead_events row: 'created', to_status 'new'");
ok(preg_match('/^T[0-9a-f]{14}$/', $db->log[1][1][0]) === 1, 'the throwaway reference fits VARCHAR(16) and cannot look like a real one');

$db = new FakePDO();
$db->found = ['id' => 7, 'lead_ref' => 'UR-2612-0007', 'status' => 'contacted'];
$r = ur_db_save_lead($db, $lead, $AT);
same(['ref' => 'UR-2612-0007', 'updated' => true], $r, 'duplicate found -> the old reference comes back');
same(['SELECT', 'UPDATE leads SET type', 'INSERT INTO lead_events'], array_map(fn($s) => preg_match('/^(SELECT|INSERT INTO \w+|UPDATE leads SET \w+)/', $s[0], $m) ? $m[1] : $s[0], $db->log), 'order: find, update the lead, log the event');
same([7, 'updated', 'contacted', 'contacted', 'Form sent again within 24 hours', 'system', $AT], $db->log[2][1], "lead_events row: 'updated', status left as it was");
ok(!preg_match('/\b(status|lead_ref|created_at|utm_source|consent_at|ip_hash)\s*=/', $db->log[1][0]), 'the update leaves status, reference, first consent and first-touch tracking alone');

$db = new FakePDO();
$db->failOn = 'INSERT INTO lead_events';
$thrown = null;
try {
    ur_db_save_lead($db, $lead, $AT);
} catch (Throwable $e) {
    $thrown = $e;
}
ok($thrown instanceof PDOException && $db->tx === ['begin', 'rollback'], 'a failure part-way rolls the transaction back and is passed on');

$db = new FakePDO();
$db->found = ['id' => 7, 'lead_ref' => 'UR-2612-0007', 'status' => 'new']; // what a search would find, if one were made
$r = ur_db_save_lead($db, lead_row(quote(['type' => 'custom', 'package_slug' => '', 'destination_idea' => 'Spiti']), $CATALOG, $NOW), $AT);
ok($r === ['ref' => 'UR-2612-0042', 'updated' => false] && !array_filter($db->log, fn($s) => str_starts_with($s[0], 'SELECT') || str_starts_with($s[0], 'UPDATE leads SET type')),
    'a custom request (no trip) is never merged into an earlier one: no duplicate search, always a new row', $db->log);

$db = new FakePDO();
$db->found = ['id' => 7, 'lead_ref' => 'UR-2612-0007', 'status' => 'new'];
$r = ur_db_save_lead($db, $lead, $AT, true);
$spamInsert = $db->log[0] ?? ['', []];
preg_match('/\(([^)]*)\)/', $spamInsert[0], $m);
$spamRow = @array_combine(array_map('trim', explode(',', $m[1] ?? '')), $spamInsert[1]) ?: [];
ok($r['updated'] === false && str_starts_with($spamInsert[0], 'INSERT INTO leads') && ($spamRow['status'] ?? null) === 'spam' && ($spamRow['name'] ?? null) === $lead['name'],
    'a honeypot hit is inserted as its own row with status "spam", never as an update', $db->log);
same([42, 'spam', null, 'spam', 'The hidden form field was filled', 'system', $AT], end($db->log)[1], "... with a lead_events row 'spam'");
$db = new FakePDO();
ur_db_save_lead($db, $lead, $AT);
ok(str_contains($db->log[0][0], "status <> 'spam'"), 'the duplicate search never picks a spam row, so a real lead cannot vanish into one');
same('new', (function () use ($db) {
    preg_match('/\(([^)]*)\)/', $db->log[1][0], $m);
    return array_combine(array_map('trim', explode(',', $m[1])), $db->log[1][1])['status'] ?? null;
})(), "an ordinary lead is inserted with status 'new'");

// Every statement, checked against schema.sql.
$all = [];
foreach ([[false, false], [['id' => 7, 'lead_ref' => 'UR-2612-0007', 'status' => 'new'], false], [false, true]] as [$found, $spam]) {
    $db = new FakePDO();
    $db->found = $found;
    ur_db_save_lead($db, $lead, $AT, $spam);
    $all = array_merge($all, $db->log);
}
$badCols = [];
$badCount = [];
foreach ($all as [$sql, $params]) {
    if (substr_count($sql, '?') !== count($params)) {
        $badCount[] = $sql;
    }
    $table = str_contains($sql, 'lead_events') ? $eventsCols : $leadsCols;
    if (preg_match('/^INSERT INTO \w+ \(([^)]*)\)/', $sql, $m)) {
        $used = array_map('trim', explode(',', $m[1]));
    } elseif (preg_match('/^UPDATE leads SET (.*) WHERE (.*)$/', $sql, $m)) {
        preg_match_all('/([a-z_]+)\s*=\s*\?/', $m[1] . ' ' . $m[2], $mm);
        $used = $mm[1];
    } else {
        preg_match_all('/\b([a-z_]+)\s*(?:<=>|>=|=)\s*\?/', $sql, $mm);
        $used = array_merge($mm[1], ['id', 'lead_ref', 'status']);
    }
    $badCols = array_merge($badCols, array_diff($used, array_keys($table)));
}
same([], $badCount, 'every statement has as many ? as values');
same([], array_values($badCols), 'every column named in the SQL exists in schema.sql');
$insert = $all[1];
preg_match('/\(([^)]*)\)/', $insert[0], $m);
$named = array_map('trim', explode(',', $m[1]));
$notNull = ['lead_ref', 'type', 'name', 'consent_at'];
same([], array_values(array_diff($notNull, $named)), 'the insert fills every NOT NULL column that has no default');
$row = array_combine($named, $insert[1]);
same([$lead['name'], $lead['whatsapp'], $lead['consent_at'], $AT, $lead['ip_hash']], [$row['name'], $row['whatsapp'], $row['consent_at'], $row['created_at'], $row['ip_hash']], 'insert values line up with their columns');
foreach ([
    'type' => UR_LEAD_TYPES, 'hub' => array_keys(UR_LEAD_HUBS), 'budget_band' => array_map('strval', array_keys(UR_LEAD_BUDGETS)),
    'stay_category' => array_keys(UR_LEAD_STAYS),
] as $col => $allowed) {
    same($leadsCols[$col], $allowed, "the values the form may send for $col are exactly the ENUM in schema.sql");
}
ok(!array_diff(['web_form', 'waitlist'], $leadsCols['source']) && !array_diff(['couple', 'unknown'], $leadsCols['traveller_type']) && !array_diff(['created', 'updated', 'spam'], $eventsCols['event']) && !array_diff(['new', 'spam'], $leadsCols['status']),
    'source, traveller_type, event and status values used by the code are in their ENUMs');
same(['VARCHAR(60)', 'VARCHAR(16)', 'CHAR(7)', 'VARCHAR(120)', 'VARCHAR(500)', 'VARCHAR(120)', 'VARCHAR(255)', 'CHAR(64)', 'VARCHAR(16)'],
    [$leadsCols['name'], $leadsCols['whatsapp'], $leadsCols['travel_month'], $leadsCols['destination_idea'], $leadsCols['note'], $leadsCols['utm_source'], $leadsCols['referrer'], $leadsCols['ip_hash'], $leadsCols['lead_ref']],
    'column sizes are the ones the validator cuts to (name 60, note 500, place 120, tracking 120, hash 64)');

// ---------------------------------------------------------------------------------------------
group('WhatsApp message and link');
$v = ur_lead_validate(quote(), $CATALOG, $NOW);
$text = ur_lead_wa_text($v['lead'], $v['extra'], 'UR-2701-0042', 'Goa Couple Getaway');
same("Hi Unraveled Road, I'm Zubeida Testwala. Quote request UR-2701-0042: Goa Couple Getaway · Feb 2027 · 2 pax · from Delhi · ₹15–25k.", $text, 'the quote message of PRD 6.1');
$url = ur_lead_wa_url($text);
ok(str_starts_with($url, 'https://wa.me/919509155179?text=Hi%20Unraveled%20Road') && rawurldecode(substr($url, strlen('https://wa.me/919509155179?text='))) === $text, 'the link goes to 919509155179 and carries the message');
$v = ur_lead_validate(quote(['travel_month' => '', 'date_from' => '2027-02-12', 'date_to' => '2027-02-15', 'hub' => 'self']), $CATALOG, $NOW);
same("Hi Unraveled Road, I'm Zubeida Testwala. Quote request UR-2701-0042: Goa Couple Getaway · 12 Feb 2027 to 15 Feb 2027 · 2 pax · reaching on my own · ₹15–25k.", ur_lead_wa_text($v['lead'], $v['extra'], 'UR-2701-0042', 'Goa Couple Getaway'), 'exact dates and own travel');
$v = ur_lead_validate(waitlist(), $CATALOG, $NOW);
same("Hi Unraveled Road, I'm Farrukh Nomansland. Waitlist UR-2701-0043: Meghalaya · Feb · couple.", ur_lead_wa_text($v['lead'], $v['extra'], 'UR-2701-0043', 'Meghalaya'), 'the waitlist message');
$v = ur_lead_validate(quote(['type' => 'custom', 'package_slug' => '', 'destination_idea' => 'Spiti Valley']), $CATALOG, $NOW);
same("Hi Unraveled Road, I'm Zubeida Testwala. Custom trip request: Spiti Valley · Feb 2027 · 2 pax · from Delhi · ₹15–25k.", ur_lead_wa_text($v['lead'], $v['extra'], '', ''), 'the custom message, and no reference when nothing was saved');

// ---------------------------------------------------------------------------------------------
group('Email: text, file transport, SMTP');
$v = ur_lead_validate(quote(['note' => 'Vegetarian food please', 'utm_source' => 'instagram']), $CATALOG, $NOW);
$lead = $v['lead'] + ['consent_at' => $AT, 'consent_version' => 'v1', 'ip_hash' => 'x'];
[$subject, $body] = ur_mail_lead_text($lead, $v['extra'], 'UR-2701-0042', false, 'db', 'Goa Couple Getaway');
same('New lead UR-2701-0042 · Goa Couple Getaway · 2 pax · Feb 2027 · Delhi', $subject, 'subject as in the TRD, with no name or number in it');
foreach (['https://wa.me/919812300011', 'Zubeida Testwala', '+919812300011', 'Goa Couple Getaway (goa-couple-getaway)', 'Feb 2027', '₹15–25k per person', '3★', 'Vegetarian food please', 'instagram', '2026-12-23 12:00:00 IST, policy v1', 'Saved to: the database.'] as $part) {
    ok(str_contains($body, $part), "body has \"$part\"");
}
[$subject, $body] = ur_mail_lead_text($lead, $v['extra'], 'UR-2701-C7K2Q', true, 'csv', 'Goa Couple Getaway');
ok(str_starts_with($subject, 'Updated lead UR-2701-C7K2Q') && str_contains($body, 'Saved to: private_leads/leads.csv'), 'an update and a CSV save are said plainly');
ok(str_contains(ur_mail_lead_text($lead, $v['extra'], 'UR-2701-C7K2Q', false, null, 'Goa Couple Getaway')[1], 'NOT SAVED'), 'when nothing could be saved the email says it is the only copy');
$w = ur_lead_validate(waitlist(), $CATALOG, $NOW);
same('New lead UR-2701-0043 · Meghalaya · couple · Feb 2027', ur_mail_lead_text($w['lead'] + ['consent_at' => $AT, 'consent_version' => 'v1'], $w['extra'], 'UR-2701-0043', false, 'db', 'Meghalaya')[0], 'waitlist subject');

ok(ur_mail_send(ur_config(), "New lead UR-2701-0042 · Goa\r\nBcc: someone@example.com", "Body line\nName: Zubeida Testwala\n") === true, 'file transport reports success');
$mails = outbox($root);
ok(count($mails) === 1 && str_contains($mails[0], 'X-Transport: file (not sent)') && str_contains($mails[0], "Subject: New lead UR-2701-0042 · Goa Bcc: someone@example.com\n") && str_contains($mails[0], 'To: adi@unraveledroad.com') && str_contains($mails[0], "\n\nBody line\nName: Zubeida Testwala\n"),
    'the message is written to private_leads/outbox/ and a line break in the subject cannot add a header', $mails[0] ?? null);

$fileCfg = ur_config();
same(['file', 'file'], [ur_mail_transport($fileCfg, 'cli'), ur_mail_transport($fileCfg, 'cli-server')], "transport 'file' is honoured on the command line and the local preview server");
same(['mail', 'mail', 'mail'], [ur_mail_transport($fileCfg, 'litespeed'), ur_mail_transport($fileCfg, 'apache2handler'), ur_mail_transport($fileCfg, 'fpm-fcgi')], "... and ignored on a web host, where it would report success and send nothing: mail() is used");
same('smtp', ur_mail_transport(array_replace_recursive($fileCfg, ['mail' => ['smtp' => ['host' => 'smtp.example.test']]]), 'litespeed'), "... or SMTP when a host is set");
same(['smtp', 'mail'], [ur_mail_transport(array_replace_recursive($fileCfg, ['mail' => ['transport' => '', 'smtp' => ['host' => 'smtp.example.test']]])), ur_mail_transport(array_replace_recursive($fileCfg, ['mail' => ['transport' => '']]))], "transport '' means SMTP when a host is set, otherwise mail()");

$port  = free_port();
$heard = $root . '/smtp-heard.txt';
$smtp  = proc_open([PHP_BINARY, __DIR__ . '/fake_smtp.php', (string) $port, $heard], [0 => ['file', '/dev/null', 'r'], 1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
$GLOBALS['ur_test']['procs'][] = $smtp;
wait_port($port);
$cfg = array_replace_recursive(ur_config(), ['mail' => ['transport' => 'smtp', 'smtp' => ['host' => '127.0.0.1', 'port' => $port, 'secure' => 'none', 'user' => 'leads@example.test', 'pass' => 'not-a-real-password']]]);
$sent = ur_mail_send($cfg, 'New lead UR-2701-0042 · Goa Couple Getaway', "First line\n.\nA line after a lone dot\nName: Zubeida Testwala ₹\n");
proc_close($smtp);
$talk = (string) @file_get_contents($heard);
same(true, $sent, 'SMTP: the pretend server accepted the message');
ok(preg_match('/^EHLO .+\r\nAUTH LOGIN\r\n' . preg_quote(base64_encode('leads@example.test'), '/') . '\r\n' . preg_quote(base64_encode('not-a-real-password'), '/') . '\r\nMAIL FROM:<adi@unraveledroad\.com>\r\nRCPT TO:<adi@unraveledroad\.com>\r\nDATA\r\n/', $talk) === 1, 'SMTP: EHLO, AUTH LOGIN, MAIL FROM, RCPT TO, DATA in order');
preg_match('/\r\n\r\n(.*?)\r\n\.\r\nQUIT/s', $talk, $m);
same("First line\n.\nA line after a lone dot\nName: Zubeida Testwala ₹\n", base64_decode($m[1] ?? ''), 'SMTP: the body arrives whole (base64), headers first');
ok(preg_match('/^Subject: New lead UR-2701-0042 =\?UTF-8\?B\?[A-Za-z0-9+\/=]+\?=\r$/m', $talk) === 1 && str_contains($talk, 'Content-Type: text/plain; charset=UTF-8'), 'SMTP: the non-ASCII part of the subject is encoded', $talk);
$cfg['mail']['smtp']['port'] = free_port();
same(false, ur_mail_smtp($cfg['mail']['smtp'], 'a@example.test', 'b@example.test', 'x'), 'SMTP: a server that is not there gives false, not an error');

// ---------------------------------------------------------------------------------------------
group('Same-origin check and the way back');
$cfg = ['allowed_hosts' => ['unraveledroad.com']] + ur_config();
foreach ([
    ['own origin', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_ORIGIN' => 'https://unraveledroad.com'], true],
    ['own origin with a port', ['HTTP_HOST' => '127.0.0.1:8011', 'HTTP_ORIGIN' => 'http://127.0.0.1:8011'], true],
    ['another port', ['HTTP_HOST' => '127.0.0.1:8011', 'HTTP_ORIGIN' => 'http://127.0.0.1:9999'], false],
    ['another site', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_ORIGIN' => 'https://evil.example'], false],
    ['a look-alike host', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_ORIGIN' => 'https://unraveledroad.com.evil.example'], false],
    ['another site, with our page as Referer', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_ORIGIN' => 'https://evil.example', 'HTTP_REFERER' => 'https://unraveledroad.com/'], false],
    ['no Origin, own Referer', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_REFERER' => 'https://unraveledroad.com/trips/'], true],
    ['Origin "null", own Referer', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_ORIGIN' => 'null', 'HTTP_REFERER' => 'https://unraveledroad.com/trips/'], true],
    ['no Origin, foreign Referer', ['HTTP_HOST' => 'unraveledroad.com', 'HTTP_REFERER' => 'https://evil.example/unraveledroad.com'], false],
    ['neither header', ['HTTP_HOST' => 'unraveledroad.com'], false],
    ['a host listed in allowed_hosts', ['HTTP_HOST' => 'internal-name', 'HTTP_ORIGIN' => 'https://unraveledroad.com'], true],
] as [$what, $server, $want]) {
    same($want, ur_lead_same_origin($cfg, $server), $what . ($want ? ' is accepted' : ' is refused'));
}
$host = ['HTTP_HOST' => 'unraveledroad.com'];
same('/trips/goa-couple-getaway/?utm_source=ig&form=err', ur_lead_back_path($cfg, $host + ['HTTP_REFERER' => 'https://unraveledroad.com/trips/goa-couple-getaway/?utm_source=ig&form=err&ref=UR-1']), 'back to the page the form was on, its own query kept');
same('/?form=err', ur_lead_back_path($cfg, $host + ['HTTP_REFERER' => 'https://evil.example/phish/']), 'never back to another site');
same('/?form=err', ur_lead_back_path($cfg, $host + ['HTTP_REFERER' => 'https://unraveledroad.com//evil.example/']), 'never to a //host path');
same('/?form=err', ur_lead_back_path($cfg, $host), 'no Referer: the home page');

// ---------------------------------------------------------------------------------------------
// The running endpoint.
// ---------------------------------------------------------------------------------------------
$root = new_root(['secret' => 'http-test-secret-0123456789', 'mail' => ['transport' => 'file']]);
$s = start_server($root);

group('HTTP: health and method');
$r = http($s, 'GET', '/api/lead.php?health=1');
same([200, ['ok' => true, 'db' => 'off', 'csv' => 'writable', 'mail' => 'file']], [$r['status'], $r['json']], '?health=1 -> 200, database off, CSV writable, and the mail transport by name');
ok(!str_contains($r['body'], '@'), '... with no address in it');
$r = http($s, 'GET', '/api/lead.php');
ok($r['status'] === 405 && ($r['json']['ok'] ?? null) === false, 'GET without ?health -> 405');

group('HTTP: JSON request');
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['pax' => 2, 'consent' => true]))]);
$ref = $r['json']['lead_ref'] ?? '';
ok($r['status'] === 200 && ($r['json']['ok'] ?? null) === true && preg_match('/^UR-\d{4}-C[2-9A-HJ-NP-Z]{4}$/', $ref) === 1 && array_keys($r['json']) === ['ok', 'lead_ref', 'wa_url'], '200 {"ok":true,"lead_ref":"UR-YYMM-C....","wa_url":...}', $r['body']);
$waText = rawurldecode((string) substr((string) ($r['json']['wa_url'] ?? ''), strlen('https://wa.me/919509155179?text=')));
ok(str_starts_with($waText, "Hi Unraveled Road, I'm Zubeida Testwala. Quote request $ref: Goa Couple Getaway · ") && str_ends_with($waText, ' · 2 pax · from Delhi · ₹15–25k.'), 'wa_url carries the PRD message with the reference', $waText);
ok(str_starts_with($r['headers']['content-type'] ?? '', 'application/json') && ($r['headers']['cache-control'] ?? '') === 'no-store' && ($r['headers']['x-content-type-options'] ?? '') === 'nosniff', 'JSON content type, no-store, nosniff');
$rows = csv_rows($root);
ok(count($rows) === 1 && $rows[0]['lead_ref'] === $ref && $rows[0]['name'] === 'Zubeida Testwala' && $rows[0]['whatsapp'] === "'+919812300011" && strlen($rows[0]['ip_hash']) === 64 && $rows[0]['consent_version'] === 'v1' && $rows[0]['consent_at'] !== '', 'the lead is in leads.csv with consent time and a hashed IP');
$mails = outbox($root);
ok(count($mails) === 1 && str_contains($mails[0], "Subject: New lead $ref · Goa Couple Getaway · 2 pax · ") && str_contains($mails[0], 'https://wa.me/919812300011') && str_contains($mails[0], 'Saved to: private_leads/leads.csv'), 'one email in the outbox, with the reply link');

$r2 = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['pax' => 2, 'consent' => true]))]);
ok($r2['status'] === 200 && ($r2['json']['lead_ref'] ?? '') === $ref && count(csv_rows($root)) === 1 && count(outbox($root)) === 1, 'double tap (same form within 10 seconds): 200, same reference, nothing saved or emailed twice', $r2['body']);
$r3 = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['whatsapp' => '9812300033']))]);
ok($r3['status'] === 200 && preg_match('/^UR-\d{4}-C/', $r3['json']['lead_ref'] ?? '') === 1 && $r3['json']['lead_ref'] !== $ref && count(csv_rows($root)) === 2 && count(outbox($root)) === 2, 'a different lead from the same address within 10 seconds is saved (two people on one wifi)', $r3['body']);

reset_rate($root);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['pax' => 5]))]);
$rows = csv_rows($root);
ok($r['status'] === 200 && ($r['json']['lead_ref'] ?? '') === $ref && count($rows) === 3 && $rows[2]['event'] === 'updated' && $rows[2]['pax'] === '5' && str_contains(outbox($root)[2] ?? '', "Subject: Updated lead $ref"), 'dedupe: same number + trip later -> same reference, an "updated" row, an "Updated lead" email');

reset_rate($root);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['whatsapp' => '12345', 'pax' => '40', 'consent' => '']))]);
same([422, ['ok' => false, 'errors' => ['whatsapp' => 'Enter a 10-digit Indian mobile number', 'consent' => 'Tick the box so we can contact you on WhatsApp', 'pax' => 'Enter the number of travellers, from 1 to 20']]], [$r['status'], $r['json']], '422 with one instruction per field');

group('HTTP: rate limit');
reset_rate($root);
$codes = [];
for ($i = 0; $i < 6; $i++) {
    $codes[] = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['name' => 'Z']))])['status'];
}
same([422, 422, 422, 422, 422, 429], $codes, 'the 6th send in 10 minutes -> 429');
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(quote()), 'headers' => ['Referer: ' . $s['base'] . '/trips/goa-couple-getaway/']]);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/trips/goa-couple-getaway/?form=err', 'rate limited without JavaScript -> back to the page', $r['headers']);
$flash = ur_form_unseal(explode(';', substr($r['headers']['set-cookie'] ?? '', strlen('ur_flash=')))[0]);
ok(($flash['error'] ?? '') === 'Too many attempts. Message us on WhatsApp instead.' && str_starts_with($flash['wa_url'] ?? '', 'https://wa.me/919509155179') && ($flash['old']['name'] ?? '') === 'Zubeida Testwala', '... with the message, the WhatsApp link and what was typed in the flash', $flash);

group('HTTP: form post');
reset_rate($root);
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(waitlist()), 'headers' => ['Accept: application/json']]);
$wref = $r['json']['lead_ref'] ?? '';
ok($r['status'] === 200 && ($r['json']['ok'] ?? null) === true && str_contains(rawurldecode($r['json']['wa_url'] ?? ''), "I'm Farrukh Nomansland. Waitlist $wref: Meghalaya · Feb · couple."), 'a form post that asks for JSON gets JSON (waitlist)', $r['body']);
$rows = csv_rows($root);
$last = end($rows);
same(['waitlist', 'waitlist', 'meghalaya', 'couple', '[Preferred month: Feb] [Party: couple]', ''], [$last['type'], $last['source'], $last['package_slug'], $last['traveller_type'], $last['note'], $last['pax']], 'the waitlist lead is saved with its labelled answers');

reset_rate($root);
$before = count(csv_rows($root));
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(quote(['whatsapp' => '9812300044', 'name' => 'Quillon Testwala'])), 'headers' => ['Referer: ' . $s['base'] . '/trips/goa-couple-getaway/']]);
$loc = $r['headers']['location'] ?? '';
ok($r['status'] === 303 && preg_match('#^/thank-you/\?ref=UR-\d{4}-C[2-9A-HJ-NP-Z]{4}$#', $loc) === 1 && $r['body'] === '' && count(csv_rows($root)) === $before + 1, 'plain form post (no JavaScript), saved -> 303 to /thank-you/?ref=...', $r['headers']);
$cookie = $r['headers']['set-cookie'] ?? '';
ok(str_starts_with($cookie, 'ur_flash=') && stripos($cookie, 'HttpOnly') !== false && stripos($cookie, 'SameSite=Lax') !== false && stripos($cookie, 'path=/') !== false && stripos($cookie, 'Max-Age=600') !== false, 'the flash cookie is HttpOnly, SameSite=Lax, 10 minutes', $cookie);
$flash = ur_form_unseal(explode(';', substr($cookie, strlen('ur_flash=')))[0]);
$fref = substr($loc, strlen('/thank-you/?ref='));
ok(($flash['ok'] ?? null) === true && ($flash['lead_ref'] ?? '') === $fref && ($flash['name'] ?? '') === 'Quillon Testwala' && str_contains(rawurldecode($flash['wa_url'] ?? ''), "Quote request $fref:"), 'the flash gives the thank-you page the reference, the name and the WhatsApp link', $flash);

$_COOKIE['ur_flash'] = explode(';', substr($cookie, strlen('ur_flash=')))[0];
$_GET = ['ref' => $fref];
same('Quillon Testwala', @ur_form_flash()['name'] ?? null, 'ur_form_flash() on /thank-you/?ref={that reference} returns it');
$_GET = ['ref' => 'UR-0000-0000'];
same(null, @ur_form_flash(), 'ur_form_flash() with another reference in the URL returns nothing');

reset_rate($root);
$before = count(csv_rows($root));
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(quote(['whatsapp' => '98123', 'name' => 'Quillon Testwala', 'note' => 'Window seat'])), 'headers' => ['Referer: ' . $s['base'] . '/trips/goa-couple-getaway/?utm_source=ig']]);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/trips/goa-couple-getaway/?utm_source=ig&form=err' && count(csv_rows($root)) === $before, 'plain form post with a mistake -> 303 back to the page, ?form=err, nothing saved', $r['headers']);
$cookie = explode(';', substr($r['headers']['set-cookie'] ?? '', strlen('ur_flash=')))[0];
$flash = ur_form_unseal($cookie);
ok(($flash['ok'] ?? null) === false && ($flash['errors'] ?? null) === ['whatsapp' => 'Enter a 10-digit Indian mobile number'] && ($flash['old']['name'] ?? '') === 'Quillon Testwala' && ($flash['old']['whatsapp'] ?? '') === '98123' && ($flash['old']['note'] ?? '') === 'Window seat' && ($flash['old']['hub'] ?? '') === 'delhi' && !isset($flash['old']['form_sig']) && str_starts_with($flash['wa_url'] ?? '', 'https://wa.me/'),
    'the errors and everything typed come back in the flash', $flash);
ok(!str_contains($cookie, 'Quillon') && !str_contains($cookie, '98123'), 'the cookie itself is unreadable');
$_COOKIE['ur_flash'] = $cookie;
$_GET = ['form' => 'err'];
same('Enter a 10-digit Indian mobile number', @ur_form_flash()['errors']['whatsapp'] ?? null, 'ur_form_flash() on ...?form=err returns the errors');
$_GET = [];
same(null, @ur_form_flash(), 'ur_form_flash() on a page without ?form=err returns nothing');
$_COOKIE = [];

reset_rate($root);
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(quote(['whatsapp' => '98123', 'note' => str_repeat('ञ', 500), 'destination_idea' => str_repeat('ञ', 300), 'utm_source' => str_repeat('ञ', 120)]))]);
$sent = explode(';', substr($r['headers']['set-cookie'] ?? '', strlen('ur_flash=')))[0];
$flash = ur_form_unseal($sent);
ok(strlen($sent) <= 3800 && isset($flash['errors']['whatsapp'], $flash['old']['name']) && !isset($flash['old']['note']), 'a form too big for a cookie (500 Hindi characters in the note): the note is left out of the flash, the rest arrives (' . strlen($sent) . ' bytes)', $flash);

group('HTTP: honeypot');
reset_rate($root);
$before = [count(csv_rows($root)), count(outbox($root))];
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['hp_website' => 'http://spam.example', 'whatsapp' => '9812300066', 'package_slug' => 'jaisalmer-desert-camp']))]);
ok($r['status'] === 200 && $r['json'] === ['ok' => true, 'lead_ref' => 'UR-' . date('ym') . '-0000', 'wa_url' => $r['json']['wa_url'] ?? ''] && !str_contains(rawurldecode($r['json']['wa_url'] ?? ''), 'Zubeida'), 'honeypot filled -> the same answer as before: it looks like success, reference ...-0000', $r['body']);
$rows = csv_rows($root);
$last = end($rows);
ok(count($rows) === $before[0] + 1 && $last['event'] === 'spam' && $last['name'] === 'Zubeida Testwala' && $last['whatsapp'] === "'+919812300066" && $last['package_slug'] === 'jaisalmer-desert-camp' && preg_match('/^UR-\d{4}-C/', $last['lead_ref']) === 1,
    '... but the lead is not lost: it is in leads.csv with event "spam" (autofill can fill the hidden field for a real person)', $last);
same($before[1], count(outbox($root)), '... and no email is sent for it');
$r = http($s, 'POST', '/api/lead.php', ['form' => ['hp_website' => 'x', 'name' => 'Q', 'whatsapp' => 'call 9812300066 after 6', 'type' => 'quote', 'note' => 'no token, not valid']]);
$rows = csv_rows($root);
$last = end($rows);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/thank-you/?ref=UR-' . date('ym') . '-0000' && !isset($r['headers']['set-cookie']) && count($rows) === $before[0] + 2 && $last['event'] === 'spam' && $last['whatsapp'] === 'call 9812300066 after 6' && $last['note'] === 'no token, not valid' && $before[1] === count(outbox($root)),
    'honeypot filled, no JavaScript, a form that is not even valid -> thank-you redirect, and what was typed is still kept as a spam row', $last);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['whatsapp' => '9812300066', 'package_slug' => 'jaisalmer-desert-camp']))]);
$rows = csv_rows($root);
ok($r['status'] === 200 && end($rows)['event'] === 'created' && end($rows)['lead_ref'] === ($r['json']['lead_ref'] ?? '') && count(outbox($root)) === $before[1] + 1, 'the same person sending again without the hidden field is a new, real lead with its email', $r['body']);
reset_rate($root);
$n = count(csv_rows($root));
for ($i = 0; $i < 7; $i++) {
    http($s, 'POST', '/api/lead.php', ['json' => ['hp_website' => 'x', 'name' => 'Bot ' . $i]]);
}
same($n + 5, count(csv_rows($root)), 'a script hammering the honeypot can add 5 rows in 10 minutes, no more');

group('HTTP: signed timestamp');
reset_rate($root);
$before = count(csv_rows($root));
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(), 0)]);
same([422, ['ok' => false, 'errors' => ['form' => 'That was quick. Wait a moment, then send it again.']]], [$r['status'], $r['json']], 'sent under 3 seconds after the page was made -> 422');
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(), 7201)]);
ok($r['status'] === 422 && ($r['json']['errors']['form'] ?? '') === 'This form expired while the page was open. Wait a moment, then send it again.' && ur_form_token_problem($r['json']['form_ts'] ?? null, $r['json']['form_sig'] ?? null, time() + 3) === null, 'over 2 hours old -> 422, with a fresh form_ts and form_sig to retry with', $r['body']);
$r = http($s, 'POST', '/api/lead.php', ['json' => ['form_ts' => (string) (time() - 5), 'form_sig' => str_repeat('a', 64)] + quote()]);
same([422, ['ok' => false, 'errors' => ['form' => "We couldn't read the form. Reload the page and try again."]]], [$r['status'], $r['json']], 'forged signature -> 422, told to reload, and NOT handed a fresh token');
$r = http($s, 'POST', '/api/lead.php', ['json' => quote()]);
same([422, ['ok' => false, 'errors' => ['form' => "We couldn't read the form. Reload the page and try again."]]], [$r['status'], $r['json']], 'no token -> the same, no fresh token');
same($before, count(csv_rows($root)), 'none of these was saved');
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(), 7190)]);
same(200, $r['status'], 'just under 2 hours old -> accepted');

group('HTTP: same origin, bad bodies');
reset_rate($root);
$before = count(csv_rows($root));
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote()), 'origin' => 'https://evil.example']);
ok($r['status'] === 403 && ($r['json']['ok'] ?? null) === false && isset($r['json']['error'], $r['json']['wa_url']), 'sent from another site -> 403', $r['body']);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote()), 'origin' => false]);
same(403, $r['status'], 'no Origin and no Referer -> 403');
$r = http($s, 'POST', '/api/lead.php', ['raw' => '{"type":"quote",', 'type' => 'application/json']);
ok($r['status'] === 422 && isset($r['json']['errors']['form']), 'broken JSON -> 422, not a 500', $r['body']);
$r = http($s, 'POST', '/api/lead.php', ['raw' => '"just a string"', 'type' => 'application/json']);
ok($r['status'] === 422 && isset($r['json']['errors']['form']), 'JSON that is not an object -> 422');
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['note' => str_repeat('x', 20000)]))]);
ok($r['status'] === 422 && isset($r['json']['errors']['form']), 'a body over 16 KB -> 422');
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(['name' => ['a' => ['b']], 'whatsapp' => ['x'], 'pax' => ['1'], 'vibe' => [['x']], 'type' => ['custom'], 'note' => "\xff\xfe"]), 'headers' => ['Accept: application/json']]);
ok($r['status'] === 422 && isset($r['json']['errors']['name']), 'fields sent as nested lists and broken UTF-8 -> 422, not a 500', $r['body']);
same($before, count(csv_rows($root)), 'none of these was saved');
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote(['whatsapp' => '9812300022', 'package_slug' => 'jaisalmer-desert-camp'])), 'origin' => false, 'headers' => ['Referer: ' . $s['base'] . '/trips/jaisalmer-desert-camp/']]);
same(200, $r['status'], 'no Origin but our own page as Referer -> accepted');

group('HTTP: pages (long-cached files carry a version stamp; what was typed comes back escaped)');
$r = http($s, 'GET', '/index.php');
$stamp = '\?v=[0-9a-z]+"';
ok($r['status'] === 200 && preg_match('#src="/assets/brand/horizontal-colour\.svg' . $stamp . '#', $r['body']) === 1 && preg_match('#src="/assets/brand/horizontal-colour-on-dark\.svg' . $stamp . '#', $r['body']) === 1,
    'the header and footer logos are printed through ur_asset(), with ?v=', $r['status']);
preg_match_all('#<link rel="preload" href="([^"]+)" as="font"#', $r['body'], $m);
$css = (string) file_get_contents(WEB . '/public_html/assets/css/base.css');
ok($m[1] && !array_filter($m[1], fn($href) => !str_contains($css, 'url(' . html_entity_decode($href) . ')')),
    'every preloaded font URL is exactly the URL base.css asks for (a preload under another URL is downloaded twice)', $m[1]);
reset_rate($root);
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(quote(['type' => 'custom', 'package_slug' => '', 'whatsapp' => '98123', 'name' => 'Quillon Testwala', 'note' => 'Budget <40k <script>alert(1)</script>', 'destination_idea' => 'Spiti <June'])), 'headers' => ['Referer: ' . $s['base'] . '/custom-trip.php']]);
$cookie = explode(';', $r['headers']['set-cookie'] ?? '')[0];
$r = http($s, 'GET', '/custom-trip.php?form=err', ['headers' => ['Cookie: ' . $cookie]]);
ok($r['status'] === 200 && str_contains($r['body'], 'Budget &lt;40k &lt;script&gt;alert(1)&lt;/script&gt;') && str_contains($r['body'], 'Spiti &lt;June') && !str_contains($r['body'], '<script>alert(1)'),
    'a note and a place with "<" in them are put back into the form escaped, never as markup', $r['status']);
$r = http($s, 'GET', '/trip.php?slug[]=goa-couple-getaway');
same(404, $r['status'], 'trip.php with a slug that is not a string -> 404, no warning');

stop_server($s);

group('Static files: .htaccess, deny files, robots.txt, sitemap.xml (their text; tests/apache.sh runs them on a real Apache)');
$ht = (string) file_get_contents(WEB . '/public_html/.htaccess');
ok(preg_match('/^Header setifempty Cache-Control "no-cache"$/m', $ht) === 1 && preg_match('/^Header set Cache-Control "no-cache"/m', $ht) === 0, '.htaccess: "no-cache" is only set when PHP sent no Cache-Control (so no-store on personalised pages survives)');
ok(preg_match('/^RewriteRule \^trips\/\(\[a-z0-9-\]\+\)\/\$ trip\.php\?%\{QUERY_STRING\}&slug=\$1 \[L\]$/m', $ht) === 1, '.htaccess: the slug in the path is written last, so it wins over ?slug= in the query');
ok(preg_match('/^RewriteCond %\{THE_REQUEST\} .*\\\.php.*\n(RewriteCond .*\n)*RewriteRule \^ - \[R=404,L\]$/m', $ht) === 1 && str_contains($ht, 'api/lead'), '.htaccess: a request line ending in .php is a 404, except /api/lead.php');
ok(preg_match('/^RewriteCond %\{HTTPS\} !=on\nRewriteCond %\{HTTP:X-Forwarded-Proto\} !=https\nRewriteRule \^ https:\/\/unraveledroad\.com%\{REQUEST_URI\} \[R=301,L\]$/m', $ht) === 1, '.htaccess: no HTTPS redirect when a proxy says the visitor already came over https');
$deny = (string) @file_get_contents(WEB . '/private_config/.htaccess');
ok(str_contains($deny, 'Require all denied') && str_contains($deny, 'Deny from all') && str_contains($deny, '[F]'), 'the deny file speaks Apache 2.4, the older syntax and mod_rewrite');
foreach (['private_lib', 'private_data'] as $dir) {
    same($deny, (string) @file_get_contents(WEB . "/$dir/.htaccess"), "$dir/ has the same deny file as private_config/");
}
$robots = (string) @file_get_contents(WEB . '/public_html/robots.txt');
ok(str_contains($robots, "User-agent: *\n") && str_contains($robots, "Disallow: /api/\n") && str_contains($robots, "Sitemap: https://unraveledroad.com/sitemap.xml\n"), 'robots.txt: everyone, not /api/, and where the sitemap is');
preg_match_all('#<loc>([^<]+)</loc>#', (string) @file_get_contents(WEB . '/public_html/sitemap.xml'), $m);
$want = ['/', '/trips/', '/custom-trip/', '/how-it-works/', '/about/', '/cancellation-policy/', '/payment-terms/', '/privacy/'];
foreach (json_decode((string) file_get_contents(WEB . '/private_data/packages.json'), true) as $p) {
    if (in_array($p['status'] ?? '', ['enquiry_only', 'waitlist', 'bookable'], true)) {
        $want[] = '/trips/' . $p['slug'] . '/';
    }
}
$want = array_map(fn($path) => 'https://unraveledroad.com' . $path, $want);
sort($want);
$have = $m[1];
sort($have);
same($want, $have, 'sitemap.xml lists exactly the public pages and the trips packages.json shows (edit it when a trip is added), no thank-you, no api');
ok(preg_match('#^<\?xml version="1\.0" encoding="UTF-8"\?>\n(<!--.*?-->\n)?<urlset xmlns="http://www\.sitemaps\.org/schemas/sitemap/0\.9">\n(\s*<url><loc>https://unraveledroad\.com/[a-z0-9/-]*</loc></url>\n)+</urlset>\n$#s', (string) @file_get_contents(WEB . '/public_html/sitemap.xml')) === 1, 'sitemap.xml has the sitemap shape and nothing else');

group('Privacy: where the made-up names and numbers ended up');
$leaks = [];
foreach (files_under($root, ['/private_leads/leads.csv', '/private_leads/outbox/', '/private_config/config.php']) as $file) {
    foreach ($PERSONAL as $needle) {
        if (str_contains((string) file_get_contents($file), $needle)) {
            $leaks[] = basename($file) . ' has ' . $needle;
        }
    }
}
same([], $leaks, 'nothing outside leads.csv and the outbox: not the PHP error log, the server log or ratelimit.json');
ok(is_file($root . '/server.log') && filesize($root . '/server.log') > 0, '(the server log was written, so the check above had something to read)');
ok(str_contains((string) file_get_contents($root . '/private_leads/leads.csv'), 'Zubeida') && str_contains(implode('', outbox($root)), '9812300011'), '(and leads.csv and the outbox do hold them, so the search works)');
$leaks = array_filter($GLOBALS['ur_test']['locations'], fn($l) => (bool) array_filter($PERSONAL, fn($n) => str_contains(rawurldecode($l), $n)));
same([], array_values($leaks), 'no redirect URL carried a name or number');
$log = (string) @file_get_contents($root . '/php-error.log');
ok(!preg_match('/PHP (Warning|Fatal|Deprecated|Notice)|php error/', $log), 'the endpoint raised no PHP warning, notice or deprecation', $log);

// ---------------------------------------------------------------------------------------------
group('HTTP: no config.php at all');
$root = new_root(null);
$s = start_server($root);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote())]);
$rows = csv_rows($root);
ok($r['status'] === 200 && preg_match('/^UR-\d{4}-C/', $r['json']['lead_ref'] ?? '') === 1 && count($rows) === 1 && $rows[0]['name'] === 'Zubeida Testwala', 'the lead is taken into leads.csv', $r['body']);
ok(strlen((string) @file_get_contents($root . '/private_leads/.secret')) === 64 && substr(sprintf('%o', fileperms($root . '/private_leads/.secret')), -4) === '0600', 'a secret was made and kept in private_leads/.secret, owner-only');
$mail = (string) @file_get_contents($root . '/sendmail.out');
ok(str_contains($mail, 'To: adi@unraveledroad.com') && preg_match('/^Subject: New lead UR-\d{4}-C\w{4} =\?UTF-8\?B\?/m', $mail) === 1 && str_contains(mail_body($mail), 'Reply on WhatsApp: https://wa.me/919812300011'), 'the email went to PHP mail() (caught in a file here, not sent)', $mail);
same(200, http($s, 'GET', '/api/lead.php?health=1')['status'], 'health is 200');
stop_server($s);
same([], array_values(array_filter(files_under($root, ['/private_leads/leads.csv', 'sendmail.out']), fn($f) => str_contains((string) file_get_contents($f), 'Zubeida') || str_contains((string) file_get_contents($f), '9812300011'))), 'no personal data in any other file');

group('HTTP: database configured but unreachable');
$root = new_root(['secret' => 'http-test-secret-0123456789', 'mail' => ['transport' => 'file'], 'db' => ['host' => '127.0.0.1', 'port' => 1, 'name' => 'ur', 'user' => 'ur', 'pass' => 'wrong']]);
$s = start_server($root);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote())]);
ok($r['status'] === 200 && preg_match('/^UR-\d{4}-C/', $r['json']['lead_ref'] ?? '') === 1 && count(csv_rows($root)) === 1, '200 with a reference, and the lead is in leads.csv', $r['body']);
ok(str_contains(outbox($root)[0] ?? '', 'Saved to: private_leads/leads.csv. The database is not set up or was not reachable.'), 'the email still goes and says where the lead was saved');
$r = http($s, 'GET', '/api/lead.php?health=1');
same([200, 'down'], [$r['status'], $r['json']['db'] ?? null], 'health: 200 (the CSV can take leads), database "down"');
stop_server($s);
$log = (string) @file_get_contents($root . '/php-error.log');
ok(str_contains($log, 'ur-lead: database failed: PDOException') && !str_contains($log, 'Zubeida') && !str_contains($log, '9812300011') && !str_contains($log, 'wrong'), 'the PHP error log names the failure and holds no name, number or password', $log);

group('HTTP: database and CSV both unusable');
$root = new_root(['secret' => 'http-test-secret-0123456789', 'mail' => ['transport' => 'mail']], false);
$s = start_server($root);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote())]);
$mail = (string) @file_get_contents($root . '/sendmail.out');
ok($r['status'] === 200 && preg_match('/^UR-\d{4}-C/', $r['json']['lead_ref'] ?? '') === 1 && str_contains(mail_body($mail), 'NOT SAVED'), 'the email is the last place: 200 with a reference, and the email says it is the only copy', $r['body']);
same(503, http($s, 'GET', '/api/lead.php?health=1')['status'], 'health is 503');
stop_server($s);

$root = new_root(['secret' => 'http-test-secret-0123456789', 'mail' => ['transport' => 'file']], false);
$s = start_server($root);
$r = http($s, 'POST', '/api/lead.php', ['json' => signed(quote())]);
ok($r['status'] === 503 && ($r['json']['ok'] ?? null) === false && !isset($r['json']['lead_ref']) && str_contains(rawurldecode($r['json']['wa_url'] ?? ''), "I'm Zubeida Testwala. Quote request: Goa Couple Getaway"), 'database, CSV and email all fail -> 503, no false success, and a WhatsApp link that carries the whole request', $r['body']);
$r = http($s, 'POST', '/api/lead.php', ['form' => signed(quote())]);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/?form=err' && str_contains(ur_form_unseal(explode(';', substr($r['headers']['set-cookie'] ?? '', strlen('ur_flash=')))[0])['error'] ?? '', "couldn't save"), 'the same without JavaScript -> back with the message in the flash');
stop_server($s);
$log = (string) @file_get_contents($root . '/php-error.log');
ok(!str_contains($log, 'Zubeida') && !str_contains($log, '9812300011'), 'still no personal data in the PHP error log', $log);

if (getenv('UR_TEST_DB')) {
    require __DIR__ . '/db.php';
} else {
    echo "\n(skipped: the real-database run in tests/db.php. Set UR_TEST_DB to run it.)\n";
}

finish();
