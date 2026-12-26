<?php
/* /partner/dates/  Mark the nights a room is sold out, list them, remove them. */
$vid    = $owner['vendor_id'];
$errors = [];
$old    = ['units' => '1'];
$last   = ur_partner_last_day($today);

if ($isPost) {
    $do = (string) ($_POST['do'] ?? '');
    if ($do === 'remove') {
        $block = ur_partner_own($pdo, $vid, 'block', (int) ($_POST['block'] ?? 0));
        if (!$block) {
            ur_partner_stop(403, 'Nothing was changed', 'Those sold-out dates could not be found.', $owner, 'dates', [$here => 'Back to sold-out dates']);
        }
        $pdo->prepare('DELETE FROM stay_blocks WHERE id = ?')->execute([$block['block_id']]);
        ur_partner_done($here, 'Those sold-out dates for “' . $block['name'] . '” are removed.');
    }
    foreach (['room', 'date_from', 'date_to', 'units'] as $k) {
        $old[$k] = ur_lead_text($_POST, $k);
    }
    $room = ur_partner_own($pdo, $vid, 'room', (int) $old['room']);
    if (!$room || $room['room_status'] === 'off') {
        $errors['room'] = 'Choose one of your rooms';
    }
    if ($room) {
        $q = $pdo->prepare('SELECT COUNT(*) FROM stay_blocks WHERE room_id = ?');
        $q->execute([$room['room_id']]);
        if ((int) $q->fetchColumn() >= 100) {
            $errors['room'] = 'This room has 100 sets of sold-out dates, which is the most we keep. Remove old ones first';
        }
    }
    $from = ur_lead_date($old['date_from']);
    if ($from === null || $from < $today || $from > $last) {
        $errors['date_from'] = 'Choose a first night from today to ' . ur_partner_day($last);
    }
    $to = ur_lead_date($old['date_to']);
    if ($to === null || ($from !== null && $to < $from) || $to > $last) {
        $errors['date_to'] = 'Choose a last night on or after the first night, up to ' . ur_partner_day($last);
    }
    $most  = $room ? (int) $room['units_total'] : 1;
    $units = ur_partner_int($_POST, 'units', 1, $most);
    if ($units === null) {
        $errors['units'] = $most === 1 ? 'Enter 1: you have one of these' : 'Enter how many are sold out, from 1 to ' . $most;
    }
    if (!$errors) {
        $pdo->prepare('INSERT INTO stay_blocks (room_id, date_from, date_to, units, created_at) VALUES (?, ?, ?, ?, ?)')
            ->execute([$room['room_id'], $from, $to, $units, $now]);
        ur_partner_done($here, '“' . $room['name'] . '” is marked sold out from ' . ur_partner_day($from) . ' to ' . ur_partner_day($to) . '.');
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

ur_partner_page_start(['title' => 'Sold-out dates', 'p' => 'dates', 'owner' => $owner, 'stay_q' => $stayQ, 'wide' => true]);
?>
<p class="ur-eyebrow">Stay <?= e($stay['code']) ?></p>
<h1 class="pt-h1">Sold-out dates</h1>
<p class="ur-lede">Mark the nights you cannot take our travellers, so we do not offer them.</p>
<?php
ur_partner_note();
ur_partner_stay_picker($stays, $stayId, 'dates');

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

if (!$approved): ?>
<p class="pt-note">Your account is paused, so sold-out dates cannot be added or removed.</p>
<?php elseif (!$rooms): ?>
<p class="pt-note">Add a room first. <a href="/partner/rooms/<?= e($stayQ) ?>">Go to rooms</a></p>
<?php else:
    $opts = ['' => 'Choose a room'];
    foreach ($rooms as $r) {
        $opts[$r['id']] = $r['name'];
    }
    if (count($rooms) === 1) {
        $old += ['room' => (string) reset($rooms)['id']];
    }
?>
<section class="pt-block" aria-labelledby="date-form">
<h2 class="pt-h2" id="date-form" tabindex="-1">Mark sold-out dates</h2>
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
ur_partner_page_end();
