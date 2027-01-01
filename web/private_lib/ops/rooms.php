<?php
/* /ops/rooms/: how many rooms and beds are free, by hotel, room and night. Reads only: the owner marks sold-out dates. */
$today = substr($now, 0, 10);
$from  = ur_rooms_from(ur_lead_text($_GET, 'from')) ?? $today;
$days  = in_array((int) ur_lead_text($_GET, 'days'), UR_ROOMS_DAYS, true) ? (int) $_GET['days'] : UR_ROOMS_DAYS[1];
$stay  = (int) ur_lead_text($_GET, 'stay');
$all   = $pdo->query("SELECT s.id, s.code, s.public_title, v.name AS hotel FROM stays s JOIN vendors v ON v.id = s.vendor_id ORDER BY s.id")->fetchAll();
// shortcut: every hotel at once; add paging when this page grows slow (about 200 room types)
$rooms  = ur_rooms_nights($pdo, $from, $days, null, $stay ?: null);
$sum    = ur_rooms_sum($rooms, $from);
$nights = $rooms ? array_keys($rooms[0]['nights']) : [];
$full   = count(array_filter($rooms, fn($r) => $r['nights'][$from]['free'] === 0));
$go     = fn(string $d): string => '/ops/rooms/?' . http_build_query(array_filter(['stay' => $stay ?: null, 'from' => $d, 'days' => $days]));
$shift  = fn(int $n): string => date('Y-m-d', strtotime($from . ' ' . sprintf('%+d', $n) . ' days'));

ur_ops_start('Rooms', null, '/ops/rooms/', 'Free means the rooms the owner has, less what they marked sold out. Rooms that are switched off are left out.');
?>
<form class="dash-filter" method="get" action="/ops/rooms/">
  <?= ur_ops_field('r-stay', 'Hotel', 'stay', (string) ($stay ?: ''), ['type' => 'select', 'options' => ['' => 'All hotels'] + array_column(array_map(fn($s) => [$s['id'], $s['code'] . ' · ' . $s['hotel']], $all), 1, 0)]) ?>
  <?= ur_ops_field('r-from', 'From', 'from', $from, ['type' => 'date']) ?>
  <?= ur_ops_field('r-days', 'Nights', 'days', (string) $days, ['type' => 'select', 'options' => array_combine(UR_ROOMS_DAYS, array_map('strval', UR_ROOMS_DAYS))]) ?>
  <button class="ur-btn ur-btn--secondary">Show</button>
</form>
<?php if (!$rooms): ?>
<div class="dash-empty"><p><strong>No rooms to show.</strong></p><p>Owners add their rooms after we approve them. A new room shows here at once.</p></div>
<?php else:
    $on = 'on ' . ur_ops_date($from);
    ur_dash_figures([
        ['Free', ur_rooms_sum_say($sum, 'free'), $on, ''],
        ['Sold out', ur_rooms_sum_say($sum, 'sold'), $on, ''],
        ['All together', ur_rooms_sum_say($sum, 'total'), 'in ' . count(array_unique(array_column($rooms, 'stay_id'))) . ' hotels', ''],
        ['Room types with nothing free', $full, $on, ''],
    ]);
?>
<nav class="dash-step" aria-label="Dates"><a href="<?= e($go($shift(-$days))) ?>">Earlier</a><strong><?= e(ur_rooms_span($from, end($nights))) ?></strong><a href="<?= e($go($shift($days))) ?>">Later</a></nav>
<p class="dash-key"><span class="dash-cell">4</span> free <span class="dash-cell is-some">2</span> some sold out <span class="dash-cell is-full">0</span> nothing free</p>
<div class="dash-grid" tabindex="0" role="region" aria-label="Free rooms by night. Scroll sideways for later nights.">
<table>
  <thead><tr><th scope="col">Room</th>
<?php foreach ($nights as $n): ?>    <th scope="col"<?= in_array(date('N', strtotime($n)), ['5', '6'], true) ? ' class="is-wknd"' : '' ?>><?= e(date('D', strtotime($n))) ?><br><?= e(date('j M', strtotime($n))) ?></th>
<?php endforeach; ?></tr></thead>
<?php foreach (array_unique(array_column($rooms, 'stay_id')) as $sid): $mine = array_filter($rooms, fn($r) => $r['stay_id'] === $sid); $s = reset($mine); ?>
  <tbody>
    <tr class="dash-grid__hotel"><th scope="rowgroup" colspan="<?= count($nights) + 1 ?>"><div><a href="/ops/stay/?id=<?= $sid ?>"><?= e($s['code']) ?> · <?= e($s['hotel']) ?></a> <?= ur_ops_badge(ucfirst($s['stay_status']), $s['stay_status'] !== 'live') ?></div></th></tr>
<?php foreach ($mine as $r): ?>
    <tr><th scope="row"><?= e($r['public_name'] ?: $r['name']) ?><span><?= e(ur_rooms_say($r['total'], $r['unit'])) ?><?= $r['status'] === 'proposed' ? ' · not checked yet' : '' ?></span></th>
<?php foreach ($r['nights'] as $c): ?><td><span class="dash-cell<?= $c['free'] === 0 ? ' is-full' : ($c['sold'] ? ' is-some' : '') ?>"><?= $c['free'] ?></span><span class="ur-vh"> free of <?= $c['total'] ?></span></td><?php endforeach; ?></tr>
<?php endforeach; ?>
  </tbody>
<?php endforeach; ?>
</table>
</div>
<?php endif;
ur_ops_end();
