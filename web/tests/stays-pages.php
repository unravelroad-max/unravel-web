<?php
/* Tests for the public stays pages, /stays/ and /stays/{slug}/, against a real MariaDB or MySQL. From web/:

     UR_TEST_DB='host=127.0.0.1;port=33062;name=ur_test_public;user=root;pass=...' php tests/stays-pages.php

   The database must have "new DOCS/schema.sql" and db/stays.sql imported and "test" in its name: this file
   EMPTIES the stay tables and removes its own vendors. It writes the demo stays of tools/dev/seed-stays.php
   plus a few stays that must never show, then reads the pages from a local server whose clock is fixed.
   Expected prices come from ur_stay_from_price() and ur_stay_quote(), never from the page's own helpers.
   Every name and number is made up. */
declare(strict_types=1);

require __DIR__ . '/lib.php';
require WEB . '/tools/dev/seed-stays.php'; // brings private_lib/stays.php
require WEB . '/private_lib/site.php';     // e()
date_default_timezone_set('Asia/Kolkata');

const NOW = '2026-12-24 12:00:00';

/** A local server for $root with extra environment (the fixed clock). */
function serve(string $root, array $env = []): array
{
    $port = free_port();
    $log  = fopen($root . '/server.log', 'a');
    $proc = proc_open(
        [PHP_BINARY, '-d', 'error_log=' . $root . '/php-error.log', '-d', 'log_errors=1', '-d', 'display_errors=0', '-S', '127.0.0.1:' . $port, '-t', WEB . '/public_html', WEB . '/public_html/router.php'],
        [0 => ['file', '/dev/null', 'r'], 1 => $log, 2 => $log], $pipes, WEB, $env + ['UR_TEST_ROOT' => $root, 'PATH' => (string) getenv('PATH')]
    );
    if (!wait_port($port)) {
        exit("could not start the test server\n");
    }
    $GLOBALS['ur_test']['procs'][] = $proc;
    return ['proc' => $proc, 'base' => 'http://127.0.0.1:' . $port, 'root' => $root];
}

/** The cards of a /stays/ page: slug => [shown, price, total, rooms]. In page order. */
function cards(string $html): array
{
    $out = [];
    foreach (array_slice(explode('<li class="st-card"', $html), 1) as $chunk) {
        $m = fn(string $re): string => preg_match($re, $chunk, $x) ? html_entity_decode($x[1]) : '';
        $out[$m('#href="/stays/([a-z0-9-]+)/#')] = [
            'shown' => !preg_match('/^[^>]* hidden>/', $chunk), 'price' => $m('/data-st-price>([^<]*)</'), 'per' => $m('/data-st-per>([^<]*)</'),
            'total' => $m('/data-st-total>([^<]*)</'), 'rooms' => $m('/data-rooms="([^"]*)"/'), 'href' => $m('#href="(/stays/[^"]+)"#'),
            'lazy'  => str_contains($chunk, 'loading="lazy"'), 'img' => $m('/<img[^>]* src="([^"]+)"/'),
        ];
    }
    return $out;
}
$shown = fn(string $html): array => array_keys(array_filter(cards($html), fn($c) => $c['shown']));
$text  = fn(string $html): string => html_entity_decode(trim(preg_replace('/\s+/', ' ', strip_tags(preg_replace('#<(script|style|svg)\b.*?</\1>#s', ' ', $html)))));
$clean = fn(array $r): bool => !preg_match('/Fatal error|Warning:|Notice:|Deprecated:|Stack trace|PDOException|SQLSTATE|on line \d/', $r['body']);

parse_str(str_replace(';', '&', (string) getenv('UR_TEST_DB')), $dbc);
$dbc += ['host' => '127.0.0.1', 'port' => '3306', 'name' => '', 'user' => '', 'pass' => ''];
$cfg = ['secret' => 'stays-pages-secret-0123456789abcdef', 'mail' => ['transport' => 'file'], 'stays_nav' => true];

group('No database: the pages say so');
foreach ([
    'the database is not set up' => $cfg,
    'the database cannot be reached' => $cfg + ['db' => ['host' => '127.0.0.1', 'port' => free_port(), 'name' => 'ur_test_gone', 'user' => 'nobody', 'pass' => 'x']],
] as $case => $config) {
    $s = serve(new_root($config), ['UR_TEST_NOW' => NOW]);
    foreach (['/stays/', '/stays/ur-s-0001/', '/stays/?budget=900&checkin=2027-02-05'] as $path) {
        $r = http($s, 'GET', $path);
        ok($r['status'] === 503 && str_contains($r['body'], 'Stays cannot be shown right now') && str_contains($r['body'], 'https://wa.me/') && str_contains($r['body'], 'data-quote-open') && $clean($r),
            "$case: $path answers 503 with the plain page, the WhatsApp link and the enquiry form, and no PHP error", $r['status']);
    }
    ok(str_contains($r['body'], '<meta name="robots" content="noindex">') && isset($r['headers']['retry-after']), "$case: the 503 page is not indexed and says when to retry");
    stop_server($s);
}

if (!getenv('UR_TEST_DB')) {
    echo "\n(skipped: everything that needs the database. Set UR_TEST_DB to run it.)\n";
    finish();
}
group('Real database: setup');
if (!str_contains($dbc['name'], 'test')) {
    ok(false, 'UR_TEST_DB names a database with "test" in its name (this run empties tables)', $dbc['name']);
    finish();
}
$root = new_root($cfg + ['db' => $dbc]);
copy(WEB . '/private_data/packages.json', $root . '/private_data/packages.json'); // the real trips, so the other pages are the real pages
$pdo = ur_db(['db' => $dbc]);
foreach (['stay_photos', 'stay_blocks', 'stay_rates', 'stay_rooms', 'stay_private', 'stays', 'vendor_users'] as $t) {
    $pdo->exec('DELETE FROM ' . $t);
}
$pdo->exec("DELETE FROM vendors WHERE notes IN ('DEMO seed', 'stays-pages-test')");
$s = serve($root, ['UR_TEST_NOW' => NOW]);

group('Real database: no stays yet');
$r = http($s, 'GET', '/stays/');
ok($r['status'] === 200 && str_contains($r['body'], 'We have not listed any stays yet. We only list places someone from our team has visited.'), 'the empty list says so honestly, with 200', $r['status']);
ok(str_contains($r['body'], 'data-quote-open') && str_contains($r['body'], 'https://wa.me/'), '... with the enquiry form and WhatsApp as the way to ask');
ok(!str_contains($r['body'], 'type="range"') && !cards($r['body']) && $clean($r), '... and no slider, no cards, no PHP error');
same(404, http($s, 'GET', '/stays/ur-s-0001/')['status'], 'a stay that does not exist answers 404');

group('Real database: the demo stays and the ones that must never show');
$seed = ur_seed_stays($pdo, NOW);
same(12, count($seed), 'the seed writes 12 demo stays');
$again = ur_seed_stays($pdo, NOW);
same([12, 12], [(int) $pdo->query('SELECT COUNT(*) FROM stays')->fetchColumn(), (int) $pdo->query("SELECT COUNT(*) FROM vendors WHERE notes = 'DEMO seed'")->fetchColumn()], 'a second run replaces them: still 12 stays and 12 vendors');
$seed = $again;
try {
    $other = new PDO(sprintf('mysql:host=%s;port=%d;dbname=mysql', $dbc['host'], $dbc['port']), $dbc['user'], $dbc['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    ur_seed_stays($other, NOW);
    ok(false, 'the seed refuses a database that is not dev or test');
} catch (RuntimeException $e) {
    ok(str_contains($e->getMessage(), 'Refused'), 'the seed refuses a database that is not dev or test');
}
$ins = function (string $table, array $row) use ($pdo): int {
    $pdo->prepare('INSERT INTO ' . $table . ' (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    return (int) $pdo->lastInsertId();
};
$HOSTILE = '<script>alert(1)</script> & "Fort" <b>view</b>';
$never   = []; // code => hidden strings
$extra   = function (string $token, array $stay, bool $priced = true, bool $photo = true) use ($ins, $pdo, &$never): string {
    $vendor = $ins('vendors', ['name' => $token . ' Lodgings', 'kind' => 'hotel', 'region' => 'Himachal', 'contact_name' => $token . ' Ownerson', 'notes' => 'stays-pages-test']);
    $id = $ins('stays', $stay + ['vendor_id' => $vendor, 'code' => 'X' . bin2hex(random_bytes(4)), 'kind' => 'hotel', 'public_title' => 'Hotel ' . $token . 'public, Somewhere',
        'region' => 'Himachal', 'area_label' => 'Somewhere', 'state' => 'Himachal Pradesh', 'status' => 'live', 'verified_on' => '2026-11-20', 'created_at' => NOW]);
    $code = ur_stay_code($id);
    $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([$code, $id]);
    $ins('stay_private', ['stay_id' => $id, 'property_name' => $token . ' Palace', 'address' => '9 ' . $token . ' Road', 'contact_name' => $token . ' Ownerson', 'verify_note' => $token . ' note']);
    $room = $ins('stay_rooms', ['stay_id' => $id, 'name' => $token . ' Suite', 'public_name' => 'Double room', 'unit' => 'room_night', 'max_guests' => 2, 'units_total' => 177, 'status' => 'live', 'created_at' => NOW]);
    if ($priced) {
        $ins('stay_rates', ['room_id' => $room, 'valid_from' => '2026-12-01', 'regular_paise' => 120000, 'net_paise' => 90000, 'sell_paise' => 100000,
            'status' => 'approved', 'auto_live_at' => NOW, 'created_at' => NOW]);
    }
    if ($photo) {
        $ins('stay_photos', ['stay_id' => $id, 'file' => 'test-' . $id . '.jpg', 'width' => 1600, 'height' => 1067, 'alt_text' => 'A room', 'created_at' => NOW]);
    }
    $never[$code] = [$token . ' Palace', $token . ' Road', $token . ' Ownerson', $token . ' note', $token . ' Suite', $token . ' Lodgings', $token];
    return $code;
};
$draft   = $extra('Draftonia', ['status' => 'draft']);
$paused  = $extra('Pausewick', ['status' => 'paused']);
$stale   = $extra('Stalemoor', ['verified_on' => '2025-12-23']);        // visited over 12 months ago
$unpriced = $extra('Nopricia', [], false);
$nophoto = $extra('Nophotia', [], true, false);           // priced and visited, but no photo of ours yet
$hostile = $extra('Hostilia', ['public_title' => $HOSTILE, 'area_label' => '<i>Fort</i> & "Lane"', 'description' => "<img src=x onerror=alert(2)>\nSecond line",
    'nearby' => '<a href="//evil.example">market</a>', 'house_rules' => "<u>No</u> parties\n\"Quiet\" & calm"]);
$hidden = array_map(fn($x) => array_values($x['hidden']), $seed) + $never;
$public = [];
foreach (ur_stays_public($pdo, NOW) as $st) {
    $public[$st['slug']] = $st;
}
same(13, count($public), 'the contract lists 13 public stays: the 12 demo stays and the one with a hostile title');
$slugOf = fn(string $title): string => array_search($title, array_column($public, 'title', 'slug'), true);
$quote  = function (array $st, int $guests, string $checkin, int $nights) use ($pdo): ?array { // the cheapest room for a party and dates, by the contract
    $rates = ur_stay_live_rates($pdo, array_column($st['rooms'], 'id'), NOW);
    $best  = null;
    foreach ($st['rooms'] as $room) {
        $q = ur_stay_quote($room, $rates[$room['id']] ?? [], $checkin, $nights, $guests);
        if ($q && (!$best || $q['per_person_night'] < $best['per_person_night'])) {
            $best = $q;
        }
    }
    return $best;
};

group('The list: every public stay, cheapest first, priced by the contract');
$r    = http($s, 'GET', '/stays/');
$list = cards($r['body']);
ok($r['status'] === 200 && $clean($r), '/stays/ answers 200 with no PHP error', $r['status']);
same([], array_diff(array_keys($public), array_keys($list)) + array_diff(array_keys($list), array_keys($public)), 'the page has a card for each of the 13 public stays and for nothing else');
same(13, count(array_filter($list, fn($c) => $c['shown'])), 'with no choices made, every card is shown');
foreach ([1, 2, 3, 5, 10] as $g) {
    $got  = cards(http($s, 'GET', '/stays/?guests=' . $g)['body']);
    $want = array_map(fn($st) => ur_stay_money(ur_stay_from_price($st, $g)), $public);
    ksort($want);
    $have = array_map(fn($c) => $c['price'], $got);
    ksort($have);
    same($want, $have, "for $g " . ($g === 1 ? 'person' : 'people') . ', every card shows ur_stay_from_price()');
    $order = array_map(fn($slug) => ur_stay_from_price($public[$slug], $g), array_keys($got));
    $sorted = $order;
    sort($sorted);
    same($sorted, $order, '... and the cards run from the cheapest up');
}
same('a person a night for 2 people', $list[$slugOf('Riverside homestay, Old Manali')]['per'], 'the price says what it is for: a person, a night, 2 people');
same('a night for 1 person', cards(http($s, 'GET', '/stays/?guests=1')['body'])[$slugOf('Riverside homestay, Old Manali')]['per'], '... and for one person: a night');
$demo = $list[$slugOf('Backpacker hostel, Old Manali')];
same('1:1:50000 0:2:140000', $demo['rooms'], 'a card carries the rooms anyone can book: bed or room, how many it sleeps, the price. Not the women-only dorm, nothing else');
ok(str_starts_with($demo['img'], '/assets/stays/demo-') && is_file(WEB . '/public_html' . $demo['img']), 'the card photo is a file that exists', $demo['img']);
same([false, false, false, true], array_column(array_slice($list, 0, 4), 'lazy'), 'the first three photos load at once, the rest when they come near');
ok(preg_match('/<img class="st-card__img"[^>]* alt="Demo photo: [^"]+" width="1600" height="1067"/', $r['body']) === 1, 'photos carry their alt text and real width and height');
ok(str_contains($r['body'], 'Visited by our team · ' . date('M Y', strtotime($public[$slugOf('Small hotel, Candolim')]['visited'] . '-01'))), 'the badge names the month of the visit');
ok(str_contains($r['body'], 'We show the area, not the name. The name and exact address are shared after your booking is confirmed. Every stay here was visited by our team.'), 'one plain line says how this works');
ok(preg_match('/<input class="st-range" id="st-budget" name="budget" type="range" min="450" max="3600" step="50" value="3600"\s+aria-valuetext="₹3,600 a person a night"/', $r['body']) === 1,
    'the slider is a native range from the lowest to the highest price, in ₹50 steps, with its value in words');
ok(str_contains($r['body'], '<label class="ur-label" for="st-budget">Budget per person, per night</label>'), '... and has a label');
ok(str_contains($text($r['body']), '13 of 13 stays fit ₹3,600 a person a night for 2 people.'), 'the count line reads "13 of 13 stays fit ₹3,600 a person a night for 2 people."');

group('The list: the choices work on the server, with no JavaScript');
$fits = fn(int $budget, int $g, callable $pool) => array_keys(array_filter($public, fn($st) => $pool($st) && ur_stay_from_price($st, $g) <= $budget * 100));
$any  = fn($st) => true;
$sortd = function (array $a): array { sort($a); return $a; };
foreach ([[900, 2], [450, 2], [600, 1], [1500, 4], [3600, 1]] as [$b, $g]) {
    $r = http($s, 'GET', "/stays/?budget=$b&guests=$g");
    same($sortd($fits($b, $g, $any)), $sortd($shown($r['body'])), "budget ₹$b for $g: exactly the stays at or under it are shown (" . count($fits($b, $g, $any)) . ')');
    ok(str_contains($text($r['body']), count($fits($b, $g, $any)) . ' of 13 stays fit ₹' . number_format($b) . ' a person a night for ' . ($g === 1 ? '1 person' : "$g people") . '.'), '... and the count line agrees');
}
$r = http($s, 'GET', '/stays/?kind=hostel');
same($sortd($fits(99999, 2, fn($st) => $st['kind'] === 'hostel')), $sortd($shown($r['body'])), 'kind: only hostels');
ok(preg_match('/name="kind" value="hostel" checked/', $r['body']) === 1, '... and the chip is chosen');
$r = http($s, 'GET', '/stays/?region=Goa&budget=1000');
same($sortd($fits(1000, 2, fn($st) => $st['region'] === 'Goa')), $sortd($shown($r['body'])), 'region and budget together');
ok(str_contains($r['body'], '<option value="Goa" selected>'), '... and the region is chosen');
same(13, count($shown(http($s, 'GET', '/stays/?kind=castle&region=Atlantis&budget=abc&guests=x&nights=99')['body'])), 'choices that do not exist are ignored');
same(cards(http($s, 'GET', '/stays/?guests=10')['body']), cards(http($s, 'GET', '/stays/?guests=4000')['body']), 'more than 10 people is read as 10');
same(450, (int) (preg_match('/type="range"[^>]* value="(\d+)"/', http($s, 'GET', '/stays/?budget=7')['body'], $m) ? $m[1] : 0), 'a budget under the slider\'s lowest becomes the lowest');
same(900, (int) (preg_match('/type="range"[^>]* value="(\d+)"/', http($s, 'GET', '/stays/?budget=880')['body'], $m) ? $m[1] : 0), 'a budget between steps moves to the nearest ₹50');
ok(str_contains(cards(http($s, 'GET', '/stays/?guests=3')['body'])[$slugOf('Riverside homestay, Old Manali')]['href'], '?guests=3'), 'the link to a stay carries the number of people');
$r = http($s, 'GET', '/stays/?kind=hotel&budget=450');
$low = min(array_map(fn($st) => ur_stay_from_price($st, 2), array_filter($public, fn($st) => $st['kind'] === 'hotel')));
ok(!$shown($r['body']) && str_contains($text($r['body']), 'No stay fits ₹450 a person a night for 2 people. The lowest price is ' . ur_stay_money($low) . '.'), 'nothing fits: the page says the lowest price there is');
ok(str_contains($r['body'], 'href="/stays/?budget=' . intdiv($low, 100) . '&amp;kind=hotel"') && str_contains($r['body'], 'Show stays from ' . ur_stay_money($low)), '... with a button that sets the budget there');
$r = http($s, 'GET', '/stays/?kind=camp&region=Goa');
ok(!$shown($r['body']) && str_contains($text($r['body']), 'No stay of this kind in this region yet.') && str_contains($r['body'], 'Show every kind and region'), 'a kind that a region does not have: said plainly, with a way back');

group('The list: dates are priced night by night');
$late = $slugOf('Village homestay, Palolem'); // its price starts on 2 February 2027
foreach ([['2027-02-04', 3, 2, 'Thursday to Sunday: two weekend nights'], ['2027-02-08', 2, 3, 'Monday and Tuesday: weekday nights'], ['2027-02-05', 1, 1, 'one Friday night, one person'], ['2027-02-01', 2, 2, 'from the first bookable night']] as [$in, $n, $g, $what]) {
    $got  = cards(http($s, 'GET', "/stays/?checkin=$in&nights=$n&guests=$g")['body']);
    $want = array_filter(array_map(fn($st) => $quote($st, $g, $in, $n), $public));
    same($sortd(array_keys($want)), $sortd(array_keys($got)), "$what: a card for every stay that has a price for each night (" . count($want) . ')');
    $bad = [];
    foreach ($want as $slug => $q) {
        if (($got[$slug]['price'] ?? '') !== ur_stay_money($q['per_person_night']) || ($got[$slug]['total'] ?? '') !== ur_stay_money($q['total'])) {
            $bad[$slug] = [$got[$slug] ?? null, $q];
        }
    }
    same([], $bad, '... each with the per-person price and the total of ur_stay_quote()');
}
$wk = $public[$slugOf('Riverside homestay, Old Manali')];
ok($quote($wk, 2, '2027-02-05', 1)['total'] === 130000 && $quote($wk, 2, '2027-02-08', 1)['total'] === 115000, 'the test data has a weekend price: ₹1,300 on a Friday, ₹1,150 on a Monday');
$r = http($s, 'GET', '/stays/?checkin=2027-02-01&nights=2');
ok(!isset(cards($r['body'])[$late]) && str_contains($text($r['body']), '1 stay has no price for these dates yet, so it is not shown.'), 'a stay with an unpriced night is left out, and the page says one was');
ok(isset(cards(http($s, 'GET', '/stays/?checkin=2027-02-02&nights=2')['body'])[$late]), '... and is back one night later');
foreach (['2027-01-31', '2026-12-25', '2028-02-02', '2027-02-30', 'tomorrow', '2027-2-5'] as $bad) {
    $r = http($s, 'GET', '/stays/?nights=3&checkin=' . $bad);
    ok(count(cards($r['body'])) === 13 && !str_contains($r['body'], 'data-st-total') && $clean($r), "check-in \"$bad\" (too early, too far or not a date) is ignored: weekday prices, no totals");
}
ok(str_contains(http($s, 'GET', '/stays/')['body'], 'min="2027-02-01" max="2028-02-01"'), 'the date field does not offer a check-in before 1 February 2027');

group('One stay');
$g3 = fn(array $room, int $g) => ur_stay_units($room, $g);
foreach ($public as $slug => $st) {
    if ($st['title'] === $HOSTILE) {
        continue;
    }
    $r = http($s, 'GET', "/stays/$slug/");
    $t = $text($r['body']);
    $miss = [];
    foreach ($st['rooms'] as $room) {
        $bed = $room['unit'] === 'bed_night';
        foreach ([
            $room['name'], ur_stay_money($room['price']) . ' a ' . ($bed ? 'bed a ' : '') . 'night',
            $room['weekend_price'] !== null ? ur_stay_money($room['weekend_price']) . ' on Friday and Saturday nights' : '',
            $bed ? 'One bed, for one person' : 'Sleeps ' . $room['max_guests'], $room['bathroom'] === 'shared' ? 'Shared bathroom' : 'Private bathroom', $room['women_only'] ? 'Women only' : '',
            'For 2 people: ' . $g3($room, 2) . ($bed ? ' bed' : ' room') . ($g3($room, 2) === 1 ? '' : 's') . ', ' . ur_stay_money($g3($room, 2) * $room['price']) . ' a night. That is ' . ur_stay_money((int) ceil($g3($room, 2) * $room['price'] / 2)) . ' a person.',
        ] as $want) {
            if ($want !== '' && !str_contains($t, $want)) {
                $miss[] = $want;
            }
        }
    }
    foreach (array_merge([$st['title'], $st['kind_label'], $st['area'], $st['state'], $st['code'], $st['meal_label'], 'from 1:00 PM', 'by 11:00 AM', 'Quiet after 10 PM.', 'About 10 minutes on foot to the market.',
        'from ' . ur_stay_money(ur_stay_from_price($st, 2)) . ' a person a night for 2 people',
        'Visited by our team · ' . date('M Y', strtotime($st['visited'] . '-01')),
        'Someone from our team visited in ' . date('F Y', strtotime($st['visited'] . '-01')) . ' and checked the rooms, the photos and the listed amenities.',
        'The name and exact address are shared after your booking is confirmed.',
        'Valid government photo ID for every adult at check-in; passport and visa for foreign nationals.',
        'Cancellation terms are written in plain % on your quote before you pay.',
        'Prices are for stays from 1 February 2027. Check-in cannot be earlier.', 'Request this stay'], array_values($st['amenities'])) as $want) {
        if (!str_contains($t, $want)) {
            $miss[] = $want;
        }
    }
    $where = 'Stay ' . $st['code'] . ' · ' . $st['title'] . ' · 2 people';
    if (!str_contains($r['body'], 'name="destination_idea" type="text" maxlength="120" autocomplete="off" value="' . e($where) . '"') || !preg_match('/id="quote-form-pax" name="pax"[^>]* value="2"/', $r['body'])) {
        $miss[] = 'the enquiry form filled in: ' . $where;
    }
    if (substr_count($r['body'], '<img class="st-gal__img"') !== count($st['photos']) || substr_count($r['body'], 'loading="lazy"') < count($st['photos']) - 1) {
        $miss[] = 'every photo, lazy after the first';
    }
    same([200, []], [$r['status'], $miss], "$slug: title, place, badge and what it means, rooms with weekday and weekend prices and the price for 2, amenities, meals, times, rules, nearby, ID and cancellation lines, the statement, the request filled in");
}
$slug = $slugOf('Backpacker hostel, Old Manali');
$st   = $public[$slug];
$t    = $text(http($s, 'GET', "/stays/$slug/?guests=1")['body']);
ok(str_contains($t, 'For 1 person: 1 room, ₹1,400 a night. One person pays for the whole room.') && str_contains($t, 'For 1 person: 1 bed, ₹500 a night.') && str_contains($t, 'from ₹500 a night for 1 person'),
    'one person: a bed costs a bed; a double room costs the room, and the page says so');
$t = $text(http($s, 'GET', "/stays/$slug/?guests=3")['body']);
ok(str_contains($t, 'For 3 people: 2 rooms, ₹2,800 a night. That is ₹934 a person.') && str_contains($t, 'For 3 people: 3 beds, ₹1,500 a night. That is ₹500 a person.'), 'three people: two double rooms, or three beds');
$wkSlug = $slugOf('Riverside homestay, Old Manali');
$r = http($s, 'GET', "/stays/$wkSlug/?guests=2&checkin=2027-02-04&nights=3");
$q = $quote($public[$wkSlug], 2, '2027-02-04', 3);
$t = $text($r['body']);
ok($q['total'] === 115000 + 130000 * 2 && str_contains($t, ur_stay_money($q['total']) . ' in total for 3 nights from 4 Feb 2027.') && str_contains($t, 'from ' . ur_stay_money($q['per_person_night']) . ' a person a night for 2 people'),
    'with dates: the total for those nights by ur_stay_quote() (one weekday night and two weekend nights)', $q);
ok(str_contains($t, 'For 2 people, 3 nights from 4 Feb 2027: 1 room, ₹3,750 in total. That is ₹625 a person a night.'), '... and each room says its total for the party');
ok(str_contains($r['body'], 'value="Stay ' . $public[$wkSlug]['code'] . ' · Riverside homestay, Old Manali · 2 people"') && str_contains($r['body'], '<option value="2027-02" selected>')
    && str_contains($r['body'], '>Check-in 4 Feb 2027, 3 nights.</textarea>'), '... and the request carries the month and the dates');
$t = $text(http($s, 'GET', "/stays/$late/?checkin=2027-02-01&nights=2")['body']);
ok(str_contains($t, 'No price yet for these dates.') && !str_contains($t, 'in total for 2 nights'), 'a stay opened for dates with an unpriced night says so and shows no total');
foreach (['draft' => $draft, 'paused' => $paused, 'visited over 12 months ago' => $stale, 'not priced' => $unpriced, 'without a photo' => $nophoto] as $what => $code) {
    $r = http($s, 'GET', '/stays/' . strtolower($code) . '/');
    ok($r['status'] === 404 && !isset($list[strtolower($code)]) && str_contains($r['body'], 'This road isn’t on our map.'), "a stay that is $what is not in the list and its address answers 404", $r['status']);
}
same([404, 404], [http($s, 'GET', '/stays/ur-s-9999/')['status'], http($s, 'GET', '/stays/x/?code[]=1')['status']], 'an unknown slug answers 404');
same(301, http($s, 'GET', "/stays/$slug")['status'], 'the address without its last slash moves to the one with it');
$r = http($s, 'GET', "/stays/$slug/");
ok(!preg_match('/LodgingBusiness|"Hotel"|"Hostel"|application\/ld\+json|maps\.google|goo\.gl|<iframe|<del\b|<s\b|line-through|only \d+ left|\breviews?\b/i', $r['body']), 'no hotel markup for search engines, no map, no reviews, no struck-through price, no "only 2 left"');
ok(str_contains($r['body'], '<link rel="canonical" href="https://unraveledroad.com/stays/' . $slug . '/">'), 'the canonical address is the stay\'s own, without the choices');

group('THE LEAK TEST: nothing hidden reaches any public page');
$pages = ['/stays/', '/stays/?guests=1', '/stays/?guests=7&budget=900&kind=hostel', '/stays/?checkin=2027-02-05&nights=3', '/', '/trips/', '/trips/goa-couple-getaway/', '/trips/meghalaya/', '/custom-trip/',
    '/how-it-works/', '/about/', '/cancellation-policy/', '/payment-terms/', '/privacy/', '/thank-you/', '/sitemap.xml', '/robots.txt', '/no-such-page/'];
if (is_file(WEB . '/public_html/partners.php')) {
    $pages[] = '/partners/'; // another builder's page: public, so it is read too once it exists
}
foreach (array_keys($public) as $slug) {
    array_push($pages, "/stays/$slug/", "/stays/$slug/?guests=5&checkin=2027-02-05&nights=4");
}
foreach ([$draft, $paused, $stale, $unpriced, $nophoto] as $code) {
    $pages[] = '/stays/' . strtolower($code) . '/';
}
$bodies = [];
foreach ($pages as $path) {
    $bodies[$path] = http($s, 'GET', $path)['body'];
}
ok(count($bodies) >= 18 + 26 + 4 && min(array_map('strlen', $bodies)) > 20, count($bodies) . ' pages fetched: the list four ways, every stay page with and without dates, the hidden stays\' addresses and every other public page');
$found = array_filter($seed, fn($x) => str_contains($bodies['/stays/'], e($x['title'])) && count(array_filter($bodies, fn($b) => str_contains($b, e($x['title'])))) >= 6);
same(12, count($found), 'the search is over the real pages: every demo stay\'s public title is found on the list and on its own pages');
foreach ($hidden as $code => $strings) {
    $leaks = [];
    foreach ($bodies as $path => $body) {
        foreach ($strings as $str) {
            if (stripos($body, (string) $str) !== false || stripos($body, e((string) $str)) !== false) {
                $leaks[] = "$str on $path";
            }
        }
    }
    same([], $leaks, "$code: none of its " . count($strings) . ' hidden strings (property name, address, PIN, phone, lat, lng, maps link, owner, owner\'s room names, vendor, visit note) is on any page');
}
$counts = array_merge([177], ...array_values(array_map(fn($x) => $x['counts'], $seed)));
$leaks  = [];
foreach ($bodies as $path => $body) {
    preg_match_all('/data-[a-z-]+="([^"]*)"/', $body, $m);
    $seen = $text($body) . ' ' . implode(' ', $m[1]);
    foreach ($counts as $n) {
        if (preg_match('/(?<![\d,.])' . $n . '(?![\d,.])/', $seen)) {
            $leaks[] = "$n on $path";
        }
    }
    if (str_starts_with($path, '/stays/') && preg_match('/units_total|rooms_count|net_paise|regular_paise|vendor_id|stay_private|property_name|\d+ (rooms|beds) (left|available|in total)/i', $body)) {
        $leaks[] = "an internal word on $path";
    }
}
same([], $leaks, 'no page shows how many rooms or beds a stay has (' . count($counts) . ' seeded counts looked for in the text and in every data attribute), nor, on the stays pages, an internal field name');

group('Hostile text in a title, area, description, rules and nearby is escaped');
$hs = strtolower($hostile);
foreach (['/stays/' => http($s, 'GET', '/stays/'), "/stays/$hs/" => http($s, 'GET', "/stays/$hs/?guests=3")] as $path => $r) {
    ok(!preg_match('/<script>alert|<b>view|<i>Fort|<img src=x|onerror=alert\(2\)>|<a href="\/\/evil|<u>No/', $r['body']), "$path: no hostile tag comes through");
    ok(str_contains($r['body'], '&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Fort&quot; &lt;b&gt;view&lt;/b&gt;'), '... the title is shown as text');
}
ok(str_contains($r['body'], '&lt;img src=x onerror=alert(2)&gt;<br') && str_contains($r['body'], '<li>&lt;u&gt;No&lt;/u&gt; parties</li>') && str_contains($r['body'], '&lt;a href=&quot;//evil.example&quot;&gt;market&lt;/a&gt;'),
    'the description, rules and nearby text are shown as text');
ok(preg_match('/data-st-one="[^"<>]*&quot;title&quot;:&quot;[^"<>]*"/', $r['body']) === 1 && preg_match('/name="destination_idea"[^>]* value="Stay UR-S-\d+ · &lt;script&gt;[^"<>]*· 3 people"/', $r['body']) === 1,
    'the data for the browser and the filled-in request hold it escaped too');
ok(preg_match('/<title>&lt;script&gt;/', $r['body']) === 1 && preg_match('/<meta property="og:title" content="&lt;script&gt;/', $r['body']) === 1, '... and so do the page title and the share title');

group('Headers and navigation');
$trips = http($s, 'GET', '/trips/');
foreach (['/stays/', "/stays/$slug/"] as $path) {
    $r = http($s, 'GET', $path);
    same(['no-cache', $trips['headers']['content-security-policy'], 'DENY', 'nosniff'], [$r['headers']['cache-control'] ?? '', $r['headers']['content-security-policy'] ?? '', $r['headers']['x-frame-options'] ?? '', $r['headers']['x-content-type-options'] ?? ''],
        "$path: Cache-Control no-cache, and the same security headers as every page");
    same(1, preg_match_all('/<script(?![^>]* src=)[^>]*>/', $r['body']), '... one inline script only (the hashed one): the data is in attributes');
    ok(!preg_match('/ on[a-z]+="|https?:\/\/(?!unraveledroad\.com|wa\.me|www\.instagram\.com|www\.w3\.org)[a-z]/', $r['body']), '... no inline handler, nothing loaded from another site');
}
ok(str_contains($trips['body'], '<a href="/stays/">Stays</a>') && substr_count($trips['body'], 'href="/stays/"') === 2, 'stays_nav on: "Stays" is in the menu and in the footer');
ok(str_contains(http($s, 'GET', '/stays/')['body'], '<a href="/stays/" aria-current="page">Stays</a>') && str_contains(http($s, 'GET', "/stays/$slug/")['body'], '<a href="/stays/" aria-current="true">Stays</a>'), '... marked as the current page on /stays/ and as the current section on a stay');
ok(str_contains($trips['body'], '<li><a href="/partners/">List your stay</a></li>'), 'the footer links "List your stay" to /partners/');
$off = serve(new_root(['stays_nav' => false] + $cfg + ['db' => $dbc]), ['UR_TEST_NOW' => NOW]);
$r   = http($off, 'GET', '/trips/');
ok(!str_contains($r['body'], 'href="/stays/"') && str_contains($r['body'], '<li><a href="/partners/">List your stay</a></li>'), 'stays_nav off: no "Stays" link anywhere, "List your stay" still in the footer');
same(200, http($off, 'GET', '/stays/')['status'], '... and /stays/ itself still works');
stop_server($off);

group('The clock: a price goes live by itself, and the February line goes away');
$wait = $slugOf('Small hotel, Candolim');   // a ₹500 cheaper price proposed at NOW, live by itself 40 hours on
$soon = $slugOf('Lake-side homestay, Udaipur'); // its "Garden room" has only a pending price
ok(cards(http($s, 'GET', '/stays/')['body'])[$wait]['price'] === '₹1,600' && !str_contains(http($s, 'GET', "/stays/$soon/")['body'], 'Garden room'), 'now: the pending price and the room with only a pending price are not shown');
$t2 = serve($root, ['UR_TEST_NOW' => date('Y-m-d H:i:s', strtotime(NOW) + 41 * 3600)]);
ok(cards(http($t2, 'GET', '/stays/')['body'])[$wait]['price'] === '₹1,350' && str_contains(http($t2, 'GET', "/stays/$soon/")['body'], 'Garden room'), '41 hours later, with nobody deciding: both are live');
stop_server($t2);
$t3 = serve($root, ['UR_TEST_NOW' => '2027-03-10 09:00:00']);
$r  = http($t3, 'GET', "/stays/$slug/");
ok($r['status'] === 200 && !str_contains($r['body'], '1 February 2027') && str_contains($r['body'], 'min="2027-03-10"'), 'in March 2027 the page no longer talks about 1 February, and check-in starts today');
ok(!str_contains(http($t3, 'GET', '/stays/')['body'], '1 February 2027') && count(cards(http($t3, 'GET', '/stays/?checkin=2027-03-09')['body'])) === 13 && !str_contains(http($t3, 'GET', '/stays/?checkin=2027-03-09')['body'], 'data-st-total'),
    '... and yesterday cannot be chosen');
stop_server($t3);
$t4 = serve($root, ['UR_TEST_NOW' => '2027-12-01 09:00:00']);
same([0, 404], [count(cards(http($t4, 'GET', '/stays/?guests=2')['body'])) - count(array_filter($public, fn($st) => $st['visited'] >= '2026-12')), http($t4, 'GET', '/stays/' . $slugOf('Small hotel, Candolim') . '/')['status']],
    'a year on, only the stays visited in the last 12 months are left; the others answer 404 (the badge has expired)');
stop_server($t4);

same('', trim((string) @file_get_contents($root . '/php-error.log')), 'the server logged no PHP error, warning or notice in the whole run');
$pdo->exec("DELETE FROM stays WHERE vendor_id IN (SELECT id FROM vendors WHERE notes = 'stays-pages-test')"); // leave only the demo stays behind
$pdo->exec("DELETE FROM vendors WHERE notes = 'stays-pages-test'");
finish();
