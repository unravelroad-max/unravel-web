<?php
/* Tests for the stay price rule and for what the public can see. From web/:

     php tests/stays.php
     UR_TEST_DB='host=127.0.0.1;port=33062;name=ur_test;user=root;pass=...' php tests/stays.php

   The second form also runs the SQL on a real MariaDB or MySQL that has "new DOCS/schema.sql" and
   db/stays.sql imported. Its name must contain "test": this file EMPTIES the stay tables and the
   owner logins, and removes its own rows from vendors. Every name and number below is made up. */
declare(strict_types=1);

require __DIR__ . '/lib.php';
require WEB . '/private_lib/stays.php';
date_default_timezone_set('Asia/Kolkata');

group('Price rule: our share on top of the owner\'s price');
same(100000, ur_stay_sell(90000), '₹900 for the owner is ₹1,000 for the traveller');
same(115000, ur_stay_sell(100000), '₹1,000 becomes ₹1,111.12, rounded up to ₹1,150');
same(5000, ur_stay_sell(1), 'the smallest price is ₹50');
$bad = [];
for ($net = 10000; $net <= 3000000; $net += 3700) {
    $sell = ur_stay_sell($net);
    if ($sell * 92 < $net * 100 || $sell % 5000 !== 0 || ($sell - 5000) * 90 >= $net * 100) {
        $bad[] = $net;
    }
}
same([], $bad, 'every price keeps at least the 8% floor, moves in ₹50 steps and is the lowest such price');

group('Price rule: never dearer than booking direct');
$bad = [];
for ($regular = 10000; $regular <= 3000000; $regular += 4100) {
    $max = ur_stay_max_net($regular);
    if (ur_stay_sell($max) > $regular || ur_stay_sell($max + 1) <= $regular) {
        $bad[] = $regular;
    }
}
same([], $bad, 'the most an owner may ask sells at or under their regular price, and one paisa more would not');
same(null, ur_stay_rate_problem(120000, 108000), 'regular ₹1,200, owner asks ₹1,080: accepted');
ok(str_contains((string) ur_stay_rate_problem(120000, 110000), '₹1,080'), 'owner asks ₹1,100: refused, and told the most they can ask');
ok(ur_stay_rate_problem(120000, 120000) !== null, 'the owner\'s price for us must be lower than their regular price');
ok(ur_stay_rate_problem(5000, 3000) !== null && ur_stay_rate_problem(20000000, 100000) !== null, 'a regular price under ₹100 or over ₹1,00,000 is a typing mistake');
ok(ur_stay_rate_problem(120000, 0) !== null && ur_stay_rate_problem(120000, -5) !== null, 'zero and negative prices are refused');

group('Price for a night');
$rates = [
    ['valid_from' => '2027-02-01', 'sell_paise' => 100000, 'weekend_sell_paise' => 130000],
    ['valid_from' => '2027-03-01', 'sell_paise' => 150000, 'weekend_sell_paise' => null],
];
same(null, ur_stay_night_price($rates, '2027-01-31'), 'a night before any price starts has no price');
same(100000, ur_stay_night_price($rates, '2027-02-02'), 'a Tuesday in February: the weekday price');
same(130000, ur_stay_night_price($rates, '2027-02-05'), 'a Friday night: the weekend price');
same(130000, ur_stay_night_price($rates, '2027-02-06'), 'a Saturday night: the weekend price');
same(100000, ur_stay_night_price($rates, '2027-02-07'), 'a Sunday night: the weekday price');
same(150000, ur_stay_night_price($rates, '2027-03-05'), 'a Friday in March: the newer row has no weekend price, so its weekday price');

group('Price for a party');
$double = ['unit' => 'room_night', 'max_guests' => 2];
$bed    = ['unit' => 'bed_night', 'max_guests' => 1];
$both   = ['rooms' => [$double + ['price' => 100000], $bed + ['price' => 60000]]];
same(1, ur_stay_units($double, 1), 'one person in a double takes the whole room');
same(2, ur_stay_units($double, 3), 'three people need two doubles');
same(3, ur_stay_units($bed, 3), 'three people need three dorm beds');
same(['units' => 1, 'total' => 230000, 'per_person_night' => 57500], ur_stay_quote($double, $rates, '2027-02-04', 2, 2), 'two people, Thursday and Friday night');
same(200000, ur_stay_quote($double, $rates, '2027-02-28', 1, 3)['total'], 'three people, one Sunday night: two rooms at ₹1,000');
same(250000, ur_stay_quote($double, $rates, '2027-02-28', 2, 2)['total'], 'a stay across 1 March uses each night\'s own price');
same(null, ur_stay_quote($double, $rates, '2027-01-31', 2, 2), 'a stay with one unpriced night is refused, not under-charged');
same(50000, ur_stay_from_price($both, 2), '"from" for two people: the double at ₹500 each beats the ₹600 bed');
same(60000, ur_stay_from_price($both, 1), '"from" for one person: the bed beats paying for the whole double');
same('₹1,450', ur_stay_money(145000), 'money is shown in whole rupees');
same(['₹999', '₹12,345', '₹1,00,000', '₹12,34,567'], array_map('ur_stay_money', [99900, 1234500, 10000000, 123456700]), 'with commas the Indian way');
$ladies = ['unit' => 'bed_night', 'max_guests' => 1, 'price' => 30000, 'women_only' => 1];
same(50000, ur_stay_from_price(['rooms' => array_merge([$ladies], $both['rooms'])], 2), '"from" leaves out a women-only room: a mixed group could not book it');
same(30000, ur_stay_from_price(['rooms' => [$ladies]], 2), '... unless every room is women-only');
same('2026-12-26 10:00:00', ur_stay_auto_live_at('2026-12-24 10:00:00'), 'a proposal goes live by itself 48 hours later');
same('2027-02-01', ur_stay_first_night('2026-12-24'), 'nothing can be booked before 1 February 2027');
same('2027-06-10', ur_stay_first_night('2027-06-10'), '... and from then on, today');

if (!getenv('UR_TEST_DB')) {
    echo "\n(skipped: the real-database part. Set UR_TEST_DB to run it.)\n";
    finish();
}

parse_str(str_replace(';', '&', (string) getenv('UR_TEST_DB')), $dbc);
$dbc += ['host' => '127.0.0.1', 'port' => '3306', 'name' => '', 'user' => '', 'pass' => ''];
group('Real database: setup');
if (!str_contains($dbc['name'], 'test')) {
    ok(false, 'UR_TEST_DB names a database with "test" in its name (this run empties tables)', $dbc['name']);
    finish();
}
$pdo = ur_db(['db' => $dbc]);
foreach (['stay_photos', 'stay_blocks', 'stay_rates', 'stay_rooms', 'stay_private', 'stays', 'vendor_users'] as $t) {
    $pdo->exec('DELETE FROM ' . $t);
}
$pdo->exec("DELETE FROM vendors WHERE notes = 'stays-test'");
$NOW = '2026-12-24 12:00:00';
$ins = function (string $table, array $row) use ($pdo): int {
    $pdo->prepare('INSERT INTO ' . $table . ' (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    return (int) $pdo->lastInsertId();
};
$refused = function (callable $fn): bool {
    try {
        $fn();
        return false;
    } catch (PDOException $e) {
        return true;
    }
};
$vendor = $ins('vendors', ['name' => 'Zarkonia Heights Lodge', 'kind' => 'hostel', 'region' => 'Himachal', 'contact_name' => 'Quillon Vexmoor',
    'whatsapp' => '+919812300077', 'notes' => 'stays-test', 'account_status' => 'approved']);
ok($vendor > 0, 'a vendor of the new kind "hostel" with an account status can be saved');
$stay = function (array $over = []) use ($ins, $vendor, $NOW, $pdo): int {
    $id = $ins('stays', $over + ['vendor_id' => $vendor, 'code' => 'T' . bin2hex(random_bytes(4)), 'kind' => 'hostel',
        'public_title' => 'Hillside hostel, Old Town', 'region' => 'Himachal', 'area_label' => 'Old Town', 'state' => 'Himachal Pradesh',
        'description' => 'A quiet hostel above the river.', 'nearby' => 'About 10 minutes on foot to the market.', 'house_rules' => 'Quiet after 10 PM.',
        'amenities' => 'wifi,hot_water,not_a_real_key', 'meal_plan' => 'CP', 'checkin_time' => '13:00', 'checkout_time' => '11:00',
        'status' => 'live', 'verified_on' => '2026-11-20', 'created_at' => $NOW]);
    $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([ur_stay_code($id), $id]);
    return $id;
};
$a = $stay();
$ins('stay_private', ['stay_id' => $a, 'property_name' => 'Zarkonia Heights Lodge', 'address' => '14 Plumtree Lane', 'pincode' => '175131',
    'lat' => '32.254321', 'lng' => '77.188765', 'maps_url' => 'https://maps.example/zarkonia', 'contact_name' => 'Quillon Vexmoor',
    'contact_phone' => '+919812300077', 'directions' => 'Past the blue gate', 'verified_by' => 'Farrukh', 'verify_note' => 'Dog on the roof']);
$room = fn(int $stayId, array $over = []) => $ins('stay_rooms', $over + ['stay_id' => $stayId, 'name' => 'Zarkonia Deluxe Suite', 'public_name' => 'Double room',
    'unit' => 'room_night', 'max_guests' => 2, 'units_total' => 37, 'status' => 'live', 'created_at' => $NOW]);
$rate = fn(int $roomId, array $over = []) => $ins('stay_rates', $over + ['room_id' => $roomId, 'valid_from' => '2027-01-01', 'regular_paise' => 120000,
    'net_paise' => 90000, 'sell_paise' => 100000, 'status' => 'approved', 'auto_live_at' => '2026-12-26 12:00:00', 'created_at' => $NOW]);
$double   = $room($a);
$dorm     = $room($a, ['name' => 'Zarkonia Bunk Hall', 'public_name' => 'Bed in a 6-bed dorm', 'unit' => 'bed_night', 'max_guests' => 1, 'bathroom' => 'shared', 'women_only' => 1]);
$waiting  = $room($a, ['name' => 'Zarkonia Attic', 'public_name' => 'Attic room']);          // its only price is still waiting
$declined = $room($a, ['name' => 'Zarkonia Cellar', 'public_name' => 'Cellar room']);        // its only price was declined
$proposed = $room($a, ['name' => 'Zarkonia Annex', 'public_name' => 'Annex room', 'status' => 'proposed']);
$unnamed  = $room($a, ['name' => 'Zarkonia Loft', 'public_name' => null]);                   // we have not named it yet
$rate($double, ['weekend_regular_paise' => 150000, 'weekend_net_paise' => 117000, 'weekend_sell_paise' => 130000]);
$rate($dorm, ['regular_paise' => 60000, 'net_paise' => 45000, 'sell_paise' => 50000, 'status' => 'pending', 'auto_live_at' => '2026-12-24 11:59:59']);
$rate($waiting, ['status' => 'pending', 'auto_live_at' => '2026-12-24 12:00:01']);
$rate($declined, ['status' => 'declined']);
$rate($proposed);
$rate($unnamed);
$ins('stay_photos', ['stay_id' => $a, 'room_id' => $double, 'file' => 'a1b2c3d4e5f6.jpg', 'width' => 1600, 'height' => 1067, 'alt_text' => 'A double room with a window on the valley', 'created_at' => $NOW]);
$stale = $stay(['verified_on' => '2025-12-23']);      // visited over 12 months ago
$rate($room($stale));
$draft = $stay(['status' => 'draft']);
$rate($room($draft));
$noPrice = $stay();                                   // live and visited, but nothing priced
$room($noPrice);
$noPhoto = $stay();                                   // live, visited and priced, but no photo of ours yet
$rate($room($noPhoto));

group('Real database: what the public sees');
$list = ur_stays_public($pdo, $NOW);
same([ur_stay_code($a)], array_column($list, 'code'), 'only the live, recently visited stay with a priced room and a photo is listed');
$s = $list[0] ?? ['rooms' => []];
same(['Double room', 'Bed in a 6-bed dorm'], array_column($s['rooms'], 'name'), 'rooms: an approved price, and a pending price whose 48 hours have passed. Not: still waiting, declined, proposed room, unnamed room');
same([100000, 50000], array_column($s['rooms'], 'price'), 'each room shows the traveller\'s weekday price');
same([130000, null], array_column($s['rooms'], 'weekend_price'), 'a weekend price only where it differs');
same(['wifi' => 'Wi-Fi', 'hot_water' => 'Hot water'], $s['amenities'] ?? null, 'amenities come from the fixed list; an unknown key is dropped');
same(['2026-11', 'Breakfast included', '13:00', '11:00', 'ur-s-' . sprintf('%04d', $a)], [$s['visited'] ?? '', $s['meal_label'] ?? '', $s['checkin_time'] ?? '', $s['checkout_time'] ?? '', $s['slug'] ?? ''], 'visit month, meal plan, times and the address slug');
same('/assets/stays/a1b2c3d4e5f6.jpg', $s['photos'][0]['src'] ?? '', 'the photo path');
same($s, ur_stay_public($pdo, strtolower(ur_stay_code($a)), $NOW), 'one stay by its slug is the same data');
same(null, ur_stay_public($pdo, ur_stay_code($draft), $NOW), 'a draft stay cannot be opened by its code');
same(['Double room', 'Bed in a 6-bed dorm', 'Attic room'], array_column(ur_stays_public($pdo, '2026-12-24 12:00:01')[0]['rooms'], 'name'), 'one second later the waiting price has gone live by itself');

group('Real database: nothing hidden leaks');
$json = json_encode($list);
foreach (['Zarkonia', 'Plumtree', '175131', '32.25', '77.18', 'maps.example', 'Quillon', 'Vexmoor', '9812300077', 'blue gate', 'Farrukh', 'Dog on the roof'] as $secret) {
    ok(!str_contains($json, $secret), 'the public data does not contain "' . $secret . '"');
}
$keys = [];
array_walk_recursive($list, function ($v, $k) use (&$keys) { $keys[$k] = true; });
same([], array_values(array_intersect(array_keys($keys), ['vendor_id', 'units_total', 'net_paise', 'regular_paise', 'property_name', 'verify_note', 'verified_by', 'status'])), 'no vendor, room count, owner price or internal field is in the public data');
$src = (string) file_get_contents(WEB . '/private_lib/stays.php');
ok(!str_contains(substr($src, (int) strpos($src, 'function ur_stays_public')), 'stay_private'), 'the public functions never name the hidden table');

group('Real database: rules the database itself enforces');
ok($refused(fn() => $rate($double, ['net_paise' => 120000])), 'a price for us equal to the regular price is refused');
ok($refused(fn() => $rate($double, ['net_paise' => 95000, 'sell_paise' => 100000])), 'a traveller price under the 8% floor is refused');
ok($refused(fn() => $rate($double, ['regular_paise' => 99000, 'net_paise' => 90000, 'sell_paise' => 100000])), 'a traveller price above the owner\'s regular price is refused');
ok($refused(fn() => $rate($double, ['weekend_net_paise' => 100000])), 'a weekend price must come as all three figures');
ok($refused(fn() => $stay(['verified_on' => null])), 'a stay cannot be live without a visit date');
ok($refused(fn() => $ins('stay_blocks', ['room_id' => $double, 'date_from' => '2027-02-10', 'date_to' => '2027-02-09', 'created_at' => $NOW])), 'sold-out dates cannot end before they start');
$login = fn() => $ins('vendor_users', ['vendor_id' => $vendor, 'email' => 'a@example.test', 'password_hash' => 'x', 'created_at' => $NOW]);
$login();
ok($refused($login), 'one email cannot have two logins');

finish();
