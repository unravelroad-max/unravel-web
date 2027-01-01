<?php
/* Tests for Bunny, the AI guide. From web/:  php tests/bunny.php
   No real AI and no database: the pretend service is tools/dev/bunny-fake.php. Every name and number is made up. */
declare(strict_types=1);

require __DIR__ . '/lib.php';
require WEB . '/private_lib/bunny.php';

$port = free_port();
$CFG  = [
    'secret' => str_repeat('s', 32), 'mail' => ['transport' => 'file'],
    'bunny'  => ['on' => true, 'key' => 'k', 'url' => "http://127.0.0.1:$port/", 'person_per_day' => 6, 'address_per_day' => 50, 'site_per_day' => 100, 'usd_per_month' => 100],
];
$root = new_root($CFG);
mkdir($root . '/private_data/bunny');
file_put_contents($root . '/private_data/bunny/spiti.md', 'Spiti: 2 nights cost ₹12,500 per person.');
file_put_contents($root . '/private_data/bunny/_draft.md', 'SECRET DRAFT');
$log = $root . '/fake.log';
$null = ['file', '/dev/null', 'a'];
$GLOBALS['ur_test']['procs'][] = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", WEB . '/tools/dev/bunny-fake.php'], [['file', '/dev/null', 'r'], $null, $null], $p, null, ['UR_FAKE_LOG' => $log, 'PATH' => (string) getenv('PATH')]);
wait_port($port);
$srv = start_server($root);

group('Money and data');
same([1700, 15000, 200000, 1700, 25000, 1700], ur_bunny_amounts('₹1,700, Rs 15k, 2 lakh, 1700 rupees, 25k aur 1700/-'), 'amounts are read in every usual spelling');
same([], ur_bunny_amounts('Day 2: 10 km trek, 4 nights, 2027, 5 kg'), 'distances, nights and years are not money');
$data = ur_bunny_data([]);
ok(str_contains($data, '₹12,500') && !str_contains($data, 'SECRET DRAFT'), 'a file is read, one starting with _ is not');
$g = fn(array $a, string $said = '') => ur_bunny_guard($a + ['reply' => 'ok', 'emote' => 'yes', 'stays' => [], 'trips' => [], 'quick' => [], 'handoff' => false], $data, $said, ['ur-s-0001'], ['goa']);
same('Spiti ₹12,500 per person', $g(['reply' => 'Spiti ₹12,500 per person'])['reply'], 'a price from our data passes');
same(UR_BUNNY_NO_PRICE, $g(['reply' => 'Spiti ₹12,000 per person'])['reply'], 'a price that is not in our data is replaced');
same('₹20k tak theek hai', $g(['reply' => '₹20k tak theek hai'], 'budget 20000 rupees')['reply'], 'the traveller’s own budget may be repeated');
foreach (array_keys(UR_BUNNY_EMOTES) as $name) {
    if (!is_file(WEB . "/public_html/assets/img/bunny/$name.webp")) {
        ok(false, "the picture for $name exists");
    }
}
same(count(UR_BUNNY_EMOTES) + 3, count(glob(WEB . '/public_html/assets/img/bunny/*.webp')), 'every emote has its picture, and there is the full figure, the wave and its still');

group('Opening a chat');
$token = ur_form_token(time() - 10);
$start = ['do' => 'start', 'form_ts' => $token['ts'], 'form_sig' => $token['sig'], 'hp_website' => '', 'name' => 'Zubeida Testwala', 'whatsapp' => '9812300011', 'consent' => '1',
          'date_from' => date('Y-m-d', time() + 86400 * 60), 'date_to' => date('Y-m-d', time() + 86400 * 64), 'city' => 'New Delhi', 'vibe' => ['hills', 'slow'], 'pax' => '2', 'budget_band' => '15_25'];
$cookie = '';
$post = function (array $body, array $opts = []) use ($srv, &$cookie): array {
    return http($srv, 'POST', '/api/bunny.php', ['json' => $body, 'headers' => $cookie ? ['Cookie: ' . $cookie] : []] + $opts);
};
same(401, $post(['do' => 'say', 'text' => 'hi'])['status'], 'no chat before the details are given: nothing reaches the AI');
same(403, $post($start, ['origin' => 'https://evil.example'])['status'], 'another site cannot use it');
same(422, $post(['form_sig' => 'x'] + $start)['status'], 'a forged form is refused');
$old = ur_form_token(time() - 8000);
$r   = $post(['form_ts' => $old['ts'], 'form_sig' => $old['sig']] + $start)['json'];
same(null, ur_form_token_problem($r['form_ts'], $r['form_sig'], time() + 5), 'a page left open for hours gets a fresh token');
same(422, $post(['hp_website' => 'x'] + $start)['status'], 'a bot that fills the hidden field is refused');
reset_rate($root);
$bad = $post(['whatsapp' => '12', 'city' => '<b>', 'vibe' => [], 'consent' => ''] + $start);
ok($bad['status'] === 422 && !array_diff(['whatsapp', 'city', 'vibe', 'consent'], array_keys($bad['json']['errors'] ?? [])), 'missing answers are named', $bad['body']);
$good = $post($start);
same(200, $good['status'], 'good answers open the chat');
$cookie = strtok($good['headers']['set-cookie'] ?? '', ';');
$rows = csv_rows($root);
ok(count($rows) === 1 && str_contains($rows[0]['note'], 'New Delhi') && $rows[0]['hub'] === 'delhi' && $rows[0]['pax'] === '2', 'they are saved as one enquiry', $rows);
same(1, count(outbox($root)), 'and emailed');
ok(!is_file($log), 'the AI has not been called yet');

group('Talking');
$r = $post(['do' => 'say', 'text' => 'Mera number 98123 00011 hai, plan do']);
ok($r['status'] === 200 && $r['json']['emote'] === 'yes' && $r['json']['cards'][0]['title'] === 'Jaisalmer Desert Camp', 'a reply with an emote and a card', $r['body']);
$sent = (string) file_get_contents($log);
ok(!preg_match('/Zubeida|98123/', $sent) && str_contains($sent, '[number]') && str_contains($sent, 'New Delhi'), 'the AI gets the trip, never the name or the number');
ok(str_contains($sent, '"data_collection":"deny"'), 'only services that do not keep chats');
same(UR_BUNNY_NO_PRICE, $post(['do' => 'say', 'text' => 'TEST-PRICE'])['json']['reply'], 'an invented price never reaches the visitor');
same(UR_BUNNY_WHO, $post(['do' => 'say', 'text' => 'TEST-MODEL'])['json']['reply'], 'it says it is Bunny, an AI, and names no company');
$r = $post(['do' => 'say', 'text' => 'TEST-UNKNOWN'])['json'];
ok($r['cards'] === [] && $r['emote'] === 'good-vibes', 'made-up codes and emotes are dropped', $r);
same(503, $post(['do' => 'say', 'text' => 'TEST-DOWN'])['status'], 'the AI being down is a plain message');
same(422, $post(['do' => 'say', 'text' => str_repeat('a', 601)])['status'], 'a very long message is refused');
$h = http($srv, 'GET', '/api/bunny.php', ['headers' => ['Cookie: ' . $cookie]])['json']['chat'];
ok(count($h) === 8 && $h[0]['who'] === 'you', 'a reload gets the chat back, without the failed one', count($h));

group('Limits');
same(200, $post(['do' => 'say', 'text' => 'six'])['status'], 'message 6 of 6 passes');
same(429, $post(['do' => 'say', 'text' => 'seven'])['status'], 'message 7 is refused for this number');
$cookie = '';
reset_rate($root);
$cookie = strtok($post($start)['headers']['set-cookie'] ?? '', ';');
same(429, $post(['do' => 'say', 'text' => 'again'])['status'], 'opening a new chat with the same number does not help');
$u = json_decode((string) file_get_contents($root . '/private_leads/bunny-usage.json'), true);
ok(abs($u['usd'] - 1.25) < 0.001 && !str_contains(json_encode($u), '98123'), 'spending is counted, with no number in the file', $u);
$cfg = ur_config();
$cfg['bunny']['usd_per_month'] = 1;
same('all', ur_bunny_take($cfg, []), 'the month’s money is spent: nobody gets through');
$cfg['bunny'] = ['usd_per_month' => 99, 'site_per_day' => 6] + $cfg['bunny'];
same('all', ur_bunny_take($cfg, []), 'the site’s daily limit');
same(null, ur_bunny_take($cfg, [], time() + 86400), 'and a fresh start the next day');
$last = 0;
reset_rate($root);
for ($i = 0; $i < 9; $i++) {
    $last = $post($start)['status'];
}
same(429, $last, 'opening chats over and over is stopped');

group('Switched off');
$off = new_root(['bunny' => ['on' => true, 'key' => '']]);
$srv2 = start_server($off);
same(503, http($srv2, 'POST', '/api/bunny.php', ['json' => $start])['status'], 'no key: no chat');
same(404, http($srv2, 'GET', '/plan-my-trip.php')['status'], 'and no page');
$home = http($srv2, 'GET', '/index.php')['body'];
ok(!str_contains($home, 'plan-my-trip') && str_contains($home, 'id="bunny"') && str_contains($home, 'adi answers it'), 'the home page still has Bunny, sends questions to WhatsApp and says so');
ok(str_contains(http($srv, 'GET', '/index.php')['body'], 'action="/plan-my-trip/"'), 'switched on, the home page sends questions to the chat');
finish();
