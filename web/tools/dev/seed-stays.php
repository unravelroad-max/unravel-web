<?php
/* DEMO stays for the local preview and for tests/stays-pages.php. Nothing here is real: every place,
   owner, name, number and price is made up, and every picture carries a "Demo photo" label.

     php tools/dev/seed-stays.php            fill the database named in private_config/config.php
     php tools/dev/seed-stays.php --photos   print the list of demo pictures as JSON (demo-photos.mjs draws them)

   It refuses any database whose name has neither "dev" nor "test" in it. Every vendor it makes has
   notes = 'DEMO seed'; a second run removes those and what hangs off them first.
   The pictures are drawn by `node tools/dev/demo-photos.mjs` into public_html/assets/stays/demo-*.jpg.
   Never upload the demo-* files or run this on the host. */
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/private_lib/stays.php';
date_default_timezone_set('Asia/Kolkata');

/**
 * The made-up stays. s = the traveller's weekday price in rupees, w = Friday and Saturday nights.
 * 'live' on a room: 'late' = its price starts one day after the first bookable night (so that night has no
 * price), 'soon' = its only price is pending and not live yet, 'auto' = a newer pending price that has
 * gone live by itself, 'wait' = a newer pending price that has not.
 */
function ur_seed_stay_list(): array
{
    $hp = ['Himachal', 'Himachal Pradesh'];
    $rj = ['Rajasthan', 'Rajasthan'];
    $ga = ['Goa', 'Goa'];
    return [
        ['homestay', 'Riverside homestay, Old Manali', 'Old Manali', $hp, 'CP', 'wifi,hot_water,heater,meals,view,parking',
            [['Double room', 'room', 2, 'private', 0, 1150, 1300], ['Family room', 'room', 4, 'private', 0, 2200, null]], ['view', 'room', 'common', 'room']],
        ['hostel', 'Backpacker hostel, Old Manali', 'Old Manali', $hp, 'EP', 'wifi,hot_water,lockers,common_room,kitchen,laundry',
            [['Bed in a 6-bed dorm', 'bed', 1, 'shared', 0, 500, null], ['Bed in a 4-bed dorm', 'bed', 1, 'shared', 1, 550, null], ['Private double room', 'room', 2, 'shared', 0, 1400, null]],
            ['common', 'dorm', 'room', 'view', 'dorm']],
        ['camp', 'Riverside camp, Kasol', 'Kasol', $hp, 'MAP', 'hot_water,meals,bonfire,view,parking',
            [['Tent for two', 'room', 2, 'shared', 0, 1600, 1900, 'auto']], ['tent', 'view', 'tent']],
        ['hotel', 'Hill-view hotel, Shimla', 'Shimla', $hp, 'CP', 'wifi,hot_water,heater,power_backup,parking,laundry,view',
            [['Double room', 'room', 2, 'private', 0, 2400, 2900], ['Triple room', 'room', 3, 'private', 0, 3100, null]], ['room', 'view', 'common', 'room']],
        ['hotel', 'Haveli hotel near the fort, Jaisalmer', 'Jaisalmer', $rj, 'CP', 'wifi,hot_water,ac,power_backup,meals,laundry',
            [['Double room', 'room', 2, 'private', 0, 2800, null], ['Suite for three', 'room', 3, 'private', 0, 4200, 4800]], ['room', 'common', 'view', 'room']],
        ['camp', 'Desert camp, Sam dunes', 'Sam dunes, Jaisalmer', $rj, 'MAP', 'hot_water,meals,bonfire,parking',
            [['Tent for two', 'room', 2, 'private', 0, 3600, null]], ['tent', 'view', 'tent', 'common']],
        ['hostel', 'Old city hostel, Jaipur', 'Old City, Jaipur', $rj, 'EP', 'wifi,ac,lockers,common_room,kitchen,laundry',
            [['Bed in an 8-bed dorm', 'bed', 1, 'shared', 0, 450, null], ['Bed in a 6-bed dorm', 'bed', 1, 'shared', 1, 500, null]], ['dorm', 'common', 'view']],
        ['pg', 'PG rooms, Malviya Nagar, Jaipur', 'Malviya Nagar, Jaipur', $rj, 'MAP', 'wifi,hot_water,power_backup,meals,laundry',
            [['Single room', 'room', 1, 'shared', 1, 700, null], ['Bed in a twin-share room', 'bed', 1, 'shared', 0, 450, null]], ['room', 'common', 'room']],
        ['homestay', 'Lake-side homestay, Udaipur', 'Old City, Udaipur', $rj, 'CP', 'wifi,hot_water,ac,meals,view',
            [['Double room', 'room', 2, 'private', 0, 1900, 2200], ['Garden room', 'room', 2, 'private', 0, 1500, null, 'soon']], ['view', 'room', 'common']],
        ['homestay', 'Village homestay, Palolem', 'Palolem', $ga, 'CP', 'wifi,hot_water,meals,parking,pets',
            [['Double room', 'room', 2, 'private', 0, 1700, null, 'late']], ['room', 'view', 'common']],
        ['hostel', 'Beach hostel, Anjuna', 'Anjuna', $ga, 'EP', 'wifi,lockers,common_room,kitchen,laundry',
            [['Bed in a 6-bed dorm', 'bed', 1, 'shared', 0, 600, 750], ['Private double room', 'room', 2, 'private', 0, 1800, null]], ['common', 'dorm', 'view', 'room']],
        ['hotel', 'Small hotel, Candolim', 'Candolim', $ga, 'CP', 'wifi,hot_water,ac,power_backup,parking,laundry',
            [['Double room', 'room', 2, 'private', 0, 3200, 3800, 'wait'], ['Family room', 'room', 4, 'private', 0, 4900, null]], ['room', 'common', 'view', 'room', 'view']],
    ];
}

/** The demo pictures: [file, scene, land (hills|dunes|sea), n, alt]. One source for the seed and for demo-photos.mjs. */
function ur_seed_stay_photos(): array
{
    $alt  = ['view' => 'the view from the stay', 'room' => 'a room with a bed and a window', 'dorm' => 'a dorm with bunk beds',
        'common' => 'the sitting area', 'tent' => 'a tent with the hills or dunes behind'];
    $land = ['Himachal' => 'hills', 'Rajasthan' => 'dunes', 'Goa' => 'sea'];
    $out  = [];
    foreach (ur_seed_stay_list() as $i => $s) {
        foreach ($s[7] as $n => $scene) {
            $out[$i][] = ['file' => sprintf('demo-%02d-%d.jpg', $i + 1, $n + 1), 'scene' => $scene, 'land' => $land[$s[3][0]],
                'n' => $i * 5 + $n, 'alt' => 'Demo photo: ' . $alt[$scene]];
        }
    }
    return $out;
}

/**
 * Remove the earlier demo rows and write them again. $now is 'Y-m-d H:i:s'.
 * Returns [stay code => ['hidden' => every string that must never reach a public page, 'title' => ..., 'counts' => room counts]].
 */
function ur_seed_stays(PDO $pdo, string $now): array
{
    $name = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    if (!preg_match('/dev|test/', $name)) {
        throw new RuntimeException('Refused: "' . $name . '" is not a dev or test database.');
    }
    $pdo->exec("DELETE FROM stays WHERE vendor_id IN (SELECT id FROM vendors WHERE notes = 'DEMO seed')"); // rooms, prices, photos and hidden facts go with them
    $pdo->exec("DELETE FROM vendor_users WHERE vendor_id IN (SELECT id FROM vendors WHERE notes = 'DEMO seed')");
    $pdo->exec("DELETE FROM vendors WHERE notes = 'DEMO seed'");

    $ins = function (string $table, array $row) use ($pdo): int {
        $pdo->prepare('INSERT INTO ' . $table . ' (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
        return (int) $pdo->lastInsertId();
    };
    $names  = ['Quorvane', 'Zeffandra', 'Mylthorpe', 'Brixhollow', 'Vantasse', 'Orlumeya', 'Krestovar', 'Dunmarrow', 'Ysoldine', 'Thabrenko', 'Wexlumina', 'Jorvandel'];
    $owners = ['Tarquin Ellwood', 'Mirabeth Coyle', 'Oswin Hartigan', 'Lunetta Farrow', 'Caspian Rooke', 'Henrika Vale', 'Dorrien Pask', 'Isolde Marchetti',
        'Benedikt Aldous', 'Rosalind Quaye', 'Ferdinand Loxley', 'Winifred Garrow'];
    $today  = substr($now, 0, 10);
    $first  = ur_stay_first_night($today);
    $rate   = function (int $room, int $sell, ?int $weekend, string $from, string $status, string $autoLive) use ($ins, $now): void {
        $paise = fn(?int $rupees) => $rupees === null ? [null, null, null] : [($rupees + 250) * 100, $rupees * 90, ur_stay_sell($rupees * 90)]; // regular, owner's price, traveller's price
        [$r, $n, $s]    = $paise($sell);
        [$wr, $wn, $ws] = $paise($weekend);
        $ins('stay_rates', ['room_id' => $room, 'valid_from' => $from, 'regular_paise' => $r, 'net_paise' => $n, 'sell_paise' => $s,
            'weekend_regular_paise' => $wr, 'weekend_net_paise' => $wn, 'weekend_sell_paise' => $ws,
            'status' => $status, 'auto_live_at' => $autoLive, 'decided_at' => $status === 'approved' ? $now : null, 'created_at' => $now]);
    };
    $photos = ur_seed_stay_photos();
    $out    = [];
    foreach (ur_seed_stay_list() as $i => [$kind, $title, $area, [$region, $state], $meal, $amenities, $rooms]) {
        $n      = $names[$i];
        $hidden = [
            'property_name' => $n . ' House', 'address' => (17 + $i) . ' ' . $n . 'gate Lane', 'pincode' => (string) (583417 + $i * 1111),
            'lat' => sprintf('%.6f', 21.4387 + $i * 0.7311), 'lng' => sprintf('%.6f', 71.6129 + $i * 0.5417), 'maps_url' => 'https://maps.example/' . strtolower($n),
            'contact_name' => $owners[$i], 'contact_phone' => '+9198' . (12345670 + $i * 1013), 'directions' => 'Past the ' . strtolower($n) . ' water tank, second left',
            'verified_by' => 'Visitor ' . $n . 'son', 'verify_note' => 'Note ' . $n . 'mark: tap in room 2 drips',
        ];
        $vendor = $ins('vendors', ['name' => $n . ' Hospitality', 'kind' => $kind, 'region' => $region, 'town' => $area, 'contact_name' => $owners[$i],
            'whatsapp' => $hidden['contact_phone'], 'email' => strtolower($n) . '@owner.example', 'rooms_count' => 20 + $i, 'pipeline' => 'contracted',
            'notes' => 'DEMO seed', 'address_line' => $hidden['address'], 'district' => $area, 'state' => $state, 'pincode' => $hidden['pincode'],
            'account_status' => 'approved', 'created_at' => $now]);
        $stay = $ins('stays', ['vendor_id' => $vendor, 'code' => 'D' . bin2hex(random_bytes(4)), 'kind' => $kind, 'public_title' => $title, 'region' => $region,
            'area_label' => $area, 'state' => $state,
            'description' => 'Demo text. A made-up ' . strtolower(UR_STAY_KINDS[$kind]) . ' for the preview: quiet at night, clean rooms, and a host who is around in the evening.',
            'nearby' => 'About 10 minutes on foot to the market. A bus stop is a short walk away.',
            'house_rules' => "Quiet after 10 PM.\nUnmarried couples are welcome with valid ID.\nLocal ID is accepted.\nNo smoking in the rooms.",
            'amenities' => $amenities, 'meal_plan' => $meal, 'checkin_time' => '13:00', 'checkout_time' => '11:00', 'status' => 'live',
            'verified_on' => date('Y-m-d', strtotime($today . ' -' . (20 + $i * 17) . ' days')), 'created_at' => $now]);
        $code = ur_stay_code($stay);
        $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([$code, $stay]);
        $ins('stay_private', ['stay_id' => $stay] + $hidden);

        $counts = [];
        $roomId = 0;
        foreach ($rooms as $j => $r) {
            [$public, $unit, $max, $bath, $women, $sell, $weekend] = $r;
            $own      = $n . ' ' . ['Saffron Loft', 'Peacock Wing', 'Indigo Annex'][$j];
            $counts[] = 131 + $i * 10 + $j; // not shown anywhere: the leak test looks for these numbers
            $id       = $ins('stay_rooms', ['stay_id' => $stay, 'name' => $own, 'public_name' => $public, 'unit' => $unit . '_night', 'max_guests' => $max,
                'units_total' => end($counts), 'bathroom' => $bath, 'women_only' => $women, 'status' => 'live', 'created_at' => $now]);
            $roomId   = $roomId ?: $id;
            $hidden['room_' . $j] = $own;
            $how = $r[7] ?? '';
            // 'late' needs the first bookable night not to be a Tuesday (the card price is the first Tuesday's); true for 1 Feb 2027
            $from = $how === 'late' ? date('Y-m-d', strtotime($first . ' +1 day')) : date('Y-m-d', strtotime($today . ' -30 days'));
            if ($how === 'soon') {
                $rate($id, $sell, $weekend, $from, 'pending', date('Y-m-d H:i:s', strtotime($now) + 40 * 3600));
                continue;
            }
            $rate($id, $sell, $weekend, $from, 'approved', $now);
            if ($how === 'auto') { // ₹100 more from last week, never decided: it went live by itself two hours ago
                $rate($id, $sell + 100, $weekend + 100, date('Y-m-d', strtotime($today . ' -7 days')), 'pending', date('Y-m-d H:i:s', strtotime($now) - 7200));
            }
            if ($how === 'wait') { // ₹500 less, proposed today: not live for another 40 hours
                $rate($id, $sell - 500, $weekend - 500, $today, 'pending', date('Y-m-d H:i:s', strtotime($now) + 40 * 3600));
            }
        }
        // a room the owner proposed and we have not named: never public
        $hidden['room_x'] = $n . ' Cellar Nook';
        $ins('stay_rooms', ['stay_id' => $stay, 'name' => $hidden['room_x'], 'unit' => 'room_night', 'status' => 'proposed', 'created_at' => $now]);

        foreach ($photos[$i] as $k => $p) {
            $ins('stay_photos', ['stay_id' => $stay, 'room_id' => in_array($p['scene'], ['room', 'dorm'], true) ? $roomId : null, 'file' => $p['file'],
                'width' => 1600, 'height' => 1067, 'alt_text' => $p['alt'], 'sort' => $k, 'created_at' => $now]);
        }
        $hidden['vendor'] = $n . ' Hospitality';
        $hidden['email']  = strtolower($n) . '@owner.example';
        $hidden['token']  = $n; // every made-up name above carries it
        $hidden['phone']  = substr($hidden['contact_phone'], 3);
        $out[$code]       = ['hidden' => $hidden, 'title' => $title, 'counts' => $counts];
    }
    return $out;
}

if (PHP_SAPI === 'cli' && realpath((string) ($argv[0] ?? '')) === __FILE__) {
    if (in_array('--photos', $argv, true)) {
        echo json_encode(array_merge(...ur_seed_stay_photos()));
        exit;
    }
    try {
        $pdo = ur_db(ur_config());
        if (!$pdo) {
            exit("No database is set in private_config/config.php.\n");
        }
        $made = ur_seed_stays($pdo, date('Y-m-d H:i:s'));
        echo count($made) . ' demo stays written to ' . $pdo->query('SELECT DATABASE()')->fetchColumn() . ': ' . implode(', ', array_keys($made)) . "\n";
        $missing = array_filter(array_merge(...ur_seed_stay_photos()), fn($p) => !is_file(dirname(__DIR__, 2) . '/public_html/assets/stays/' . $p['file']));
        echo $missing ? count($missing) . " demo pictures are missing: run `node tools/dev/demo-photos.mjs`\n" : "All demo pictures are in place.\n";
    } catch (Throwable $e) {
        exit($e->getMessage() . "\n");
    }
}
