<?php
/* The checks tests/apache.sh runs against a real Apache serving a copy of the site.
   Every name and number is made up. */
declare(strict_types=1);

require __DIR__ . '/lib.php';

$s   = ['base' => (string) getenv('UR_TEST_APACHE')];
$dir = (string) getenv('UR_TEST_APACHE_DIR');
if ($s['base'] === '' || !is_dir($dir . '/site')) {
    exit("run this through tests/apache.sh\n");
}
if (!wait_port((int) parse_url($s['base'], PHP_URL_PORT))) {
    exit("Apache did not start\n");
}
$get  = fn(string $path, array $headers = []) => http($s, 'GET', $path, ['origin' => false, 'headers' => $headers]);
$site = fn(string $proto = '') => array_merge(['Host: unraveledroad.com'], $proto === '' ? [] : ['X-Forwarded-Proto: ' . $proto]);

group('Apache: clean URLs');
foreach (['/', '/trips/', '/trips/goa-couple-getaway/', '/trips/meghalaya/', '/custom-trip/', '/how-it-works/', '/about/', '/cancellation-policy/', '/payment-terms/', '/privacy/', '/thank-you/', '/robots.txt', '/sitemap.xml', '/assets/css/base.css', '/favicon.ico'] as $path) {
    same(200, $get($path)['status'], "$path -> 200");
}
foreach (['/about' => '/about/', '/trips' => '/trips/', '/trips/goa-couple-getaway' => '/trips/goa-couple-getaway/'] as $path => $to) {
    $r = $get($path);
    ok($r['status'] === 301 && str_ends_with($r['headers']['location'] ?? '', $to), "$path -> 301 to $to", $r['headers']);
}
$r = $get('/nope/');
ok($r['status'] === 404 && str_contains($r['body'], 'Page not found'), 'an unknown address -> 404 with our own page');

group('Apache: a .php address is a 404, as on the local server (item 12)');
foreach (['/about.php', '/index.php', '/trips.php', '/trip.php?slug=goa-couple-getaway', '/thank-you.php?ref=UR-2701-0042', '/router.php', '/api/nope.php', '/ABOUT.PHP'] as $path) {
    $r = $get($path);
    ok($r['status'] === 404 && str_contains($r['body'], 'Page not found') && !str_contains($r['body'], 'Additionally'), "$path -> 404 with our own page (no error inside the error page)", [$r['status'], substr($r['body'], 0, 200)]);
}
same(404, $get('/404.php')['status'], '/404.php asked for directly still answers 404');
same(404, $get('/.htaccess')['status'], '/.htaccess -> 404');
$r = $get('/api/lead.php?health=1');
ok($r['status'] === 200 && ($r['json']['ok'] ?? null) === true, '/api/lead.php is the one .php address that answers', $r['body']);
same('mail', $r['json']['mail'] ?? null, "under a web server the 'file' transport is ignored: health reports mail() (item 2)");
same(['no-store'], array_values(array_unique(array_map('trim', explode(',', $r['headers']['cache-control'] ?? '')))), 'the endpoint is no-store and nothing else');

group('Apache: the slug in the path wins (item 11)');
$title = fn(array $r) => preg_match('#<title>([^<]*)#', $r['body'], $m) ? $m[1] : '';
$r = $get('/trips/meghalaya/?slug=goa-couple-getaway');
ok($r['status'] === 200 && str_contains($title($r), 'Meghalaya') && !str_contains($title($r), 'Goa'), '/trips/meghalaya/?slug=goa-couple-getaway shows Meghalaya', $title($r));
$r = $get('/trips/goa-couple-getaway/?slug[]=x&utm_source=ig');
ok($r['status'] === 200 && str_contains($title($r), 'Goa'), '/trips/goa-couple-getaway/?slug[]=x shows Goa', [$r['status'], $title($r)]);
same(404, $get('/trips/atlantis/?slug=goa-couple-getaway')['status'], '/trips/atlantis/?slug=goa-couple-getaway -> 404');

group('Apache: Cache-Control (item 10)');
same('no-cache', $get('/about/')['headers']['cache-control'] ?? '', 'a page -> no-cache');
same('public, max-age=2592000', $get('/assets/css/base.css')['headers']['cache-control'] ?? '', 'a file under assets/ -> 30 days');
same('public, max-age=86400', $get('/robots.txt')['headers']['cache-control'] ?? '', 'robots.txt -> 1 day');
$origin = ['Origin: ' . $s['base'], 'Referer: ' . $s['base'] . '/custom-trip/'];
$t = json_decode((string) shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg('putenv("UR_TEST_ROOT=" . $argv[1]); require $argv[2]; echo json_encode(ur_form_token(time() - 5));') . ' -- ' . escapeshellarg($dir . '/site') . ' ' . escapeshellarg(WEB . '/private_lib/formtoken.php')), true);
$form = ['type' => 'custom', 'name' => 'Quillon Testwala', 'whatsapp' => '98123', 'note' => 'Budget <40k', 'consent' => '1', 'form_ts' => (string) $t['ts'], 'form_sig' => $t['sig']];
$r = http($s, 'POST', '/api/lead.php', ['origin' => false, 'form' => $form, 'headers' => $origin]);
ok($r['status'] === 303 && ($r['headers']['location'] ?? '') === '/custom-trip/?form=err', 'a refused form post without JavaScript -> back to the page', $r['headers']);
$r = $get('/custom-trip/?form=err', ['Cookie: ' . explode(';', $r['headers']['set-cookie'] ?? '')[0]]);
ok($r['status'] === 200 && str_contains($r['body'], 'Budget &lt;40k'), '(that page shows what the visitor typed, escaped)', $r['status']);
// Under mod_php this is exactly "no-store". Under PHP-FPM Apache keeps a script's headers in a
// second table that a plain Header line cannot see, so "no-cache" is sent beside it: a browser
// reads the two together, and no-store still holds.
ok(in_array('no-store', array_map('trim', explode(',', $r['headers']['cache-control'] ?? '')), true), "the page that shows one visitor's own answers keeps PHP's no-store (" . ($r['headers']['cache-control'] ?? 'none') . ')', $r['headers']);

group('Apache: a lead, end to end');
$r = http($s, 'POST', '/api/lead.php', ['origin' => false, 'headers' => $origin, 'json' => ['type' => 'custom', 'name' => 'Asha & Ravi', 'whatsapp' => '9812300077', 'travel_month' => date('Y-m', strtotime('first day of +2 months')), 'pax' => 2, 'hub' => 'jaipur', 'budget_band' => '25_40', 'note' => 'Budget <40k per person, veg food', 'destination_idea' => 'Spiti <June', 'consent' => 1, 'form_ts' => $t['ts'], 'form_sig' => $t['sig']]]);
$csv = (string) @file_get_contents($dir . '/site/private_leads/leads.csv');
ok($r['status'] === 200 && preg_match('/^UR-\d{4}-C/', $r['json']['lead_ref'] ?? '') === 1 && str_contains($csv, 'Asha & Ravi') && str_contains($csv, '"Budget <40k per person, veg food"') && str_contains($csv, 'Spiti <June'),
    "saved in the site's own private_leads/ (UR_TEST_ROOT, set in this server's environment, is ignored: item 18)", $r['body']);
ok(!file_exists($dir . '/must-not-be-used') && !is_dir($dir . '/site/private_leads/outbox'), '... nothing went to the test root or to an outbox');
ok(str_contains((string) @file_get_contents($dir . '/sendmail.out'), 'Subject: New lead ' . ($r['json']['lead_ref'] ?? '?')), '... and the email went to mail() (caught in a file here)');

group('Apache: one host, always HTTPS, no loop behind a proxy (item 19)');
$r = $get('/about/?x=1', $site());
same([301, 'https://unraveledroad.com/about/?x=1'], [$r['status'], $r['headers']['location'] ?? ''], 'http://unraveledroad.com -> https');
same(200, $get('/about/', $site('https'))['status'], 'unraveledroad.com behind a proxy that says X-Forwarded-Proto: https -> served, no redirect');
same(301, $get('/about/', $site('http'))['status'], '... and X-Forwarded-Proto: http is still redirected');
foreach (['www.unraveledroad.com', 'unraveledroad.in', 'www.unraveledroad.in', 'WWW.UnraveledRoad.com'] as $host) {
    $r = $get('/trips/', ['Host: ' . $host, 'X-Forwarded-Proto: https']);
    same([301, 'https://unraveledroad.com/trips/'], [$r['status'], $r['headers']['location'] ?? ''], "$host -> https://unraveledroad.com, proxy or not");
}
same(200, $get('/about/', ['Host: staging.example.test'])['status'], 'any other host name (a local copy, a staging name) is left alone');

group('Apache: the deny files (item 16)');
foreach (['/__private_lib/site.php', '/__private_lib/partials/head.php', '/__private_data/packages.json', '/__private_config/config.php', '/__private_config/'] as $path) {
    $r = $get($path);
    ok($r['status'] === 403 && !str_contains($r['body'], 'secret') && !str_contains($r['body'], 'slug'), "$path -> 403, nothing shown", [$r['status'], substr($r['body'], 0, 120)]);
}

$log = (string) @file_get_contents($dir . '/php-error.log');
ok(!preg_match('/PHP (Warning|Fatal|Deprecated|Notice)|php error/', $log), 'no PHP warning, notice or deprecation in all of that', $log);

finish();
