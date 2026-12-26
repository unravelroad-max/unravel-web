<?php
/* What Bunny reads. From web/:  php tools/bunny-data.php        lists the files and warns
                                 php tools/bunny-data.php --all  prints everything it is given */
declare(strict_types=1);
require __DIR__ . '/../private_lib/bunny.php';
$pdo   = ur_stays_db();
$stays = $pdo ? ur_stays_public($pdo, ur_stays_now()) : [];
$files = ur_bunny_files();
$data  = ur_bunny_data($stays);
if (in_array('--all', $argv, true)) {
    exit($data);
}
foreach ($files['used'] as $name => $text) {
    echo "read      $name (" . mb_strlen($text) . " characters)\n";
    if (preg_match('/(?:\+?91[\s-]*)?\b[6-9](?:[\s-]*\d){9}\b|\b(net rate|margin|commission|supplier)\b/i', $text, $m)) {
        echo "  WARNING: \"{$m[0]}\" is in this file and Bunny could tell it to a visitor\n";
    }
}
foreach ($files['left_out'] as $name) {
    echo "NOT READ  $name (empty, or past the " . UR_BUNNY_DATA_MAX . "-character limit)\n";
}
$blank = count(array_filter(ur_packages(), fn($p) => empty($p['itinerary'])));
echo count(ur_packages()) . " trips ($blank with no itinerary), " . count($stays) . ' live stays, ' . mb_strlen($data) . " characters in all\n";
