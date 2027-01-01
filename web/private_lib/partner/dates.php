<?php
/* /partner/dates/  What is free, on a calendar; mark nights as sold out, list them, remove them.
   Tapping a day fills the form: a link without JavaScript, dash.js with it. */
$vid    = $owner['vendor_id'];
$errors = [];
$old    = ['units' => '1'];
$last   = ur_partner_last_day($today);

if ($isPost) {
    $do = (string) ($_POST['do'] ?? '');
    if ($do === 'remove') {
        $said = ur_block_remove($pdo, $vid, (int) ($_POST['block'] ?? 0), $now);
        if ($said === null) {
            ur_partner_stop(403, 'Nothing was changed', 'Those sold-out dates could not be found.', $owner, 'dates', [$here => 'Back to availability']);
        }
        ur_partner_done($here, $said);
    }
    foreach (['room', 'date_from', 'date_to', 'units'] as $k) {
        $old[$k] = ur_lead_text($_POST, $k);
    }
    [$errors, $said] = ur_block_add($pdo, $vid, $_POST, $now);
    if (!$errors) {
        ur_partner_done('/partner/dates/?' . http_build_query(['stay' => $stayId, 'room' => (int) $old['room'], 'month' => substr($old['date_from'], 0, 7)]), $said);
    }
    http_response_code(422);
}

$rooms = array_filter(ur_partner_rooms($pdo, $vid, $stayId), fn($r) => $r['status'] !== 'off');
$q = $pdo->prepare(
    'SELECT b.id, r.name, b.date_from, b.date_to, b.units, r.unit FROM stay_blocks b JOIN stay_rooms r ON r.id = b.room_id JOIN stays s ON s.id = r.stay_id
      WHERE s.vendor_id = ? AND s.id = ? AND b.date_to >= ? ORDER BY b.date_from, b.id'
);
$q->execute([$vid, $stayId, $today]);
$blocks = $q->fetchAll();

// The calendar: one room, one month.
$first = substr($today, 0, 7);
$month = ur_lead_text($_GET, 'month');
$month = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) && $month >= $first && $month <= substr($last, 0, 7) ? $month : $first;
$shown = reset($rooms) ?: null;
foreach ($rooms as $r) {
    if ((int) $r['id'] === (int) ($old['room'] ?? ur_lead_text($_GET, 'room'))) {
        $shown = $r;
    }
}
$pick = ur_lead_date(ur_lead_text($_GET, 'night'));
if (!$isPost && $pick !== null && $pick >= $today && $pick <= $last) { // a day tapped without JavaScript
    $old += ['date_from' => $pick, 'date_to' => $pick];
}
$see = fn(array $q): string => '/partner/dates/?' . http_build_query($q + ['stay' => $stayId, 'room' => (int) ($shown['id'] ?? 0), 'month' => $month]);

ur_partner_page_start(['title' => 'Availability', 'p' => 'dates', 'owner' => $owner, 'stay_q' => $stayQ, 'wide' => true]);
?>
<h1 class="pt-h1">Availability</h1>
<p class="dash-sub">Stay <?= e($stay['code']) ?>. Mark the nights you cannot take our travellers, so we do not offer them.</p>
<?php
ur_partner_note();
ur_partner_stay_picker($stays, $stayId, 'dates');

if ($shown):
    $start  = $month . '-01';
    $count  = (int) date('t', strtotime($start));
    $row    = array_column(ur_rooms_nights($pdo, $start, $count, $vid, $stayId), null, 'room_id')[(int) $shown['id']];
    $before = date('Y-m', strtotime($start . ' -1 month'));
    $after  = date('Y-m', strtotime($start . ' +1 month'));
?>
<div class="pt-avail">
<section aria-labelledby="cal-h">
<?php if (count($rooms) > 1): ?>
<form class="dash-filter" method="get" action="/partner/dates/">
  <input type="hidden" name="stay" value="<?= $stayId ?>"><input type="hidden" name="month" value="<?= e($month) ?>">
<?php ur_partner_field(['name' => 'room', 'id' => 'cal-room', 'label' => 'Room', 'type' => 'select', 'options' => array_column($rooms, 'name', 'id')], ['room' => (string) $shown['id']]); ?>
  <button type="submit" class="ur-btn ur-btn--ghost">Show</button>
</form>
<?php endif; ?>
<div class="pt-cal__head">
  <h2 class="pt-h2" id="cal-h"><?= e(date('F Y', strtotime($start))) ?></h2>
  <nav class="dash-step" aria-label="Month"><?php if ($before >= $first): ?><a href="<?= e($see(['month' => $before])) ?>">Earlier<span class="ur-vh"> month</span></a><?php endif; ?><?php if ($after <= substr($last, 0, 7)): ?><a href="<?= e($see(['month' => $after])) ?>">Later<span class="ur-vh"> month</span></a><?php endif; ?></nav>
</div>
<p class="ur-muted"><?= e($shown['name']) ?>: you have <?= e(ur_rooms_say((int) $shown['units_total'], $shown['unit'])) ?>. Each day shows how many are free that night.</p>
<table class="pt-cal"<?= $approved ? ' data-cal' : '' ?>>
<caption class="ur-vh">Free <?= $shown['unit'] === 'bed_night' ? 'beds' : 'rooms' ?> by night, <?= e(date('F Y', strtotime($start))) ?></caption>
<thead><tr><?php foreach (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as $d): ?><th scope="col"><?= $d ?></th><?php endforeach; ?></tr></thead>
<tbody>
<?php $lead = (int) date('N', strtotime($start)) - 1;
for ($i = -$lead; $i < $count; $i += 7): ?>
<tr><?php for ($d = $i; $d < $i + 7; $d++):
        $n = $d >= 0 && $d < $count ? sprintf('%s-%02d', $month, $d + 1) : '';
        if ($n === '') { echo '<td></td>'; continue; }
        $c   = $row['nights'][$n];
        $cls = 'pt-day' . ($n < $today ? ' is-past' : ($c['free'] === 0 ? ' is-full' : ($c['sold'] ? ' is-some' : '')));
        $in  = '<b>' . ($d + 1) . '</b><span>' . ($n < $today ? '' : ($c['free'] === 0 ? 'Full' : $c['free'] . '<span class="ur-vh"> free</span>')) . '</span>';
        echo '<td>' . ($approved && $n >= $today && $n <= $last ? '<a class="' . $cls . '" data-day="' . $n . '" href="' . e($see(['night' => $n])) . '#date-form">' . $in . '</a>' : '<span class="' . $cls . '">' . $in . '</span>') . '</td>';
    endfor; ?></tr>
<?php endfor; ?>
</tbody>
</table>
<p class="dash-key"><span class="dash-cell">3</span> free <span class="dash-cell is-some">1</span> some sold out <span class="dash-cell is-full">Full</span> nothing free</p>
</section>
<?php endif;

if (!$approved): ?>
<p class="pt-note">Your account is paused, so sold-out dates cannot be added or removed.</p>
<?php elseif (!$rooms): ?>
<p class="pt-note">Add a room first. <a href="/partner/rooms/<?= e($stayQ) ?>">Go to rooms</a></p>
<?php else:
    $opts = ['' => 'Choose a room'];
    foreach ($rooms as $r) {
        $opts[$r['id']] = $r['name'];
    }
    $old += ['room' => (string) $shown['id']];
?>
<section class="pt-block" aria-labelledby="date-form">
<h2 class="pt-h2" id="date-form" tabindex="-1">Mark sold-out dates</h2>
<p class="ur-muted" data-cal-say aria-live="polite">Tap a day on the calendar, or fill in the dates.</p>
<form class="ur-form pt-form" method="post" action="<?= e($here) ?>">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="do" value="add">
<?php
ur_partner_field(['name' => 'room', 'label' => 'Room', 'type' => 'select', 'options' => $opts, 'attrs' => ' required'], $old, $errors);
ur_partner_field(['name' => 'date_from', 'label' => 'First sold-out night', 'type' => 'date', 'attrs' => ' min="' . e($today) . '" max="' . e($last) . '" required'], $old, $errors);
ur_partner_field(['name' => 'date_to', 'label' => 'Last sold-out night', 'type' => 'date', 'hint' => 'The same date as the first night for a single night.', 'attrs' => ' min="' . e($today) . '" max="' . e($last) . '" required'], $old, $errors);
ur_partner_field(['name' => 'units', 'label' => 'How many are sold out', 'type' => 'number', 'hint' => 'Rooms of this kind, or beds in this dorm.', 'attrs' => ' min="1" inputmode="numeric" required'], $old, $errors);
?>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">Mark as sold out</button></div>
</form>
</section>
<?php endif;
if ($shown) {
    echo "</div>\n";
}
echo '<section class="pt-block" aria-labelledby="list-h"><h2 class="pt-h2" id="list-h">Sold-out dates</h2>';
if ($blocks) {
    $rows = [];
    foreach ($blocks as $b) {
        $rows[] = [
            e($b['name']),
            e(ur_partner_day($b['date_from'])),
            e(ur_partner_day($b['date_to'])),
            (int) $b['units'] . ($b['unit'] === 'bed_night' ? ((int) $b['units'] === 1 ? ' bed' : ' beds') : ((int) $b['units'] === 1 ? ' room' : ' rooms')),
            !$approved ? '' : '<form class="pt-inline" method="post" action="' . e($here) . '"><input type="hidden" name="csrf" value="' . e(ur_auth_csrf()) . '"><input type="hidden" name="do" value="remove"><input type="hidden" name="block" value="' . (int) $b['id']
                . '"><button type="submit" class="ur-textbtn pt-act">Remove<span class="ur-vh"> ' . e($b['name']) . ', ' . e(ur_partner_day($b['date_from'])) . ' to ' . e(ur_partner_day($b['date_to'])) . '</span></button></form>',
        ];
    }
    ur_partner_table('Sold-out dates', ['Room', 'First night', 'Last night', 'Sold out', 'Remove'], $rows);
} else {
    echo '<p class="pt-note">No sold-out dates from today on.</p>';
}
echo '</section>';
ur_partner_page_end();
