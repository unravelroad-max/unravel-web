<?php
/* What check.mjs cannot do through the pages: empty the test database, and do the founder's part
   (approve an owner, create their stay, make a room and a price live). Command line only.
   It reads the database from the config of UR_TEST_ROOT and refuses any name without "test". */
declare(strict_types=1);

if (PHP_SAPI !== 'cli' || !getenv('UR_TEST_ROOT')) {
    exit("command line only, with UR_TEST_ROOT set\n");
}
require __DIR__ . '/../../../private_lib/stays.php';
$cfg = ur_config();
if (!str_contains((string) $cfg['db']['name'], 'test')) {
    exit("refused: the database name must contain \"test\"\n");
}
$pdo = ur_db($cfg);
[$cmd, $email] = [$argv[1] ?? '', $argv[2] ?? ''];
if ($cmd === 'wipe') {
    foreach (['notices', 'stay_blocks', 'stay_rates', 'stay_photos', 'stay_private', 'stay_rooms', 'stays', 'vendor_users', 'vendors'] as $table) {
        $pdo->exec('DELETE FROM ' . $table);
    }
} elseif ($cmd === 'approve') { // approve the owner and create their stay, as the founder's panel does
    $q = $pdo->prepare('SELECT vendor_id FROM vendor_users WHERE email = ?');
    $q->execute([$email]);
    $vid = (int) $q->fetchColumn();
    $pdo->prepare("UPDATE vendors SET account_status = 'approved' WHERE id = ?")->execute([$vid]);
    $pdo->prepare("INSERT INTO stays (vendor_id, code, kind, created_at) VALUES (?, ?, 'homestay', NOW())")->execute([$vid, 'T' . bin2hex(random_bytes(4))]);
    $id = (int) $pdo->lastInsertId();
    $pdo->prepare('UPDATE stays SET code = ? WHERE id = ?')->execute([ur_stay_code($id), $id]);
} elseif ($cmd === 'live') { // the first room and its first price go live, and so does the stay
    $q = $pdo->prepare('SELECT s.id FROM stays s JOIN vendor_users u ON u.vendor_id = s.vendor_id WHERE u.email = ? ORDER BY s.id LIMIT 1');
    $q->execute([$email]);
    $sid = (int) $q->fetchColumn();
    $pdo->exec("UPDATE stay_rooms SET status = 'live', public_name = 'Double room' WHERE stay_id = $sid ORDER BY id LIMIT 1");
    $pdo->exec("UPDATE stay_rates SET status = 'approved', decided_at = NOW() WHERE room_id IN (SELECT id FROM stay_rooms WHERE stay_id = $sid AND status = 'live') ORDER BY id LIMIT 1");
    $pdo->exec("UPDATE stays SET status = 'live', verified_on = CURDATE(), public_title = 'Riverside homestay, Old Manali', region = 'Himachal', area_label = 'Old Manali', state = 'Himachal Pradesh' WHERE id = $sid");
    $pdo->exec("INSERT INTO stay_photos (stay_id, file, width, height, created_at) VALUES ($sid, 'demo-01-1.jpg', 1600, 1067, NOW())"); // a stay needs a photo to be public
} else {
    exit("usage: db.php wipe | approve <email> | live <email>\n");
}
echo "ok\n";
