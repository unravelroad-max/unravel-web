<?php
/* /partner/rooms/  Propose a room type or a dorm. A room can be changed or removed only while it is
   'proposed': once we have made it live, its details are what travellers were shown. */
$vid    = $owner['vendor_id'];
$errors = [];
$old    = ['unit' => 'room_night', 'max_guests' => '2', 'units_total' => '1', 'bathroom' => 'private'];
$editId = 0;

if ($isPost) {
    $do   = (string) ($_POST['do'] ?? '');
    $room = in_array($do, ['save', 'delete'], true) ? ur_partner_own($pdo, $vid, 'room', (int) ($_POST['room'] ?? 0)) : null;
    if ($do !== 'add' && (!$room || $room['room_status'] !== 'proposed')) {
        ur_partner_stop(403, 'Nothing was changed', 'That room cannot be changed. A room can be changed or removed only while it is waiting for our check.', $owner, 'rooms', [$here => 'Back to rooms']);
    }
    if ($do === 'delete') {
        $pdo->prepare("DELETE FROM stay_rooms WHERE id = ? AND status = 'proposed'")->execute([$room['room_id']]);
        ur_partner_done($here, 'The room “' . $room['name'] . '” is removed.');
    }
    $old  = array_map(fn($v) => is_scalar($v) ? (string) $v : '', $_POST);
    $name = preg_replace('/\s+/u', ' ', ur_lead_text($_POST, 'name'));
    $unit = ($_POST['unit'] ?? '') === 'bed_night' ? 'bed_night' : (($_POST['unit'] ?? '') === 'room_night' ? 'room_night' : '');
    $max  = $unit === 'bed_night' ? 1 : ur_partner_int($_POST, 'max_guests', 1, 20); // a bed sleeps one
    $many = ur_partner_int($_POST, 'units_total', 1, 999);
    $bath = in_array($_POST['bathroom'] ?? '', ['private', 'shared'], true) ? $_POST['bathroom'] : '';
    if (mb_strlen($name) < 2 || mb_strlen($name) > 80) {
        $errors['name'] = 'Enter a name for the room, in 2 to 80 characters';
    }
    if ($unit === '') {
        $errors['unit'] = 'Choose whether you sell it by the room or by the bed';
    }
    if ($max === null) {
        $errors['max_guests'] = 'Enter how many people sleep in one room, from 1 to 20';
    }
    if ($many === null) {
        $errors['units_total'] = 'Enter how many of these you have, from 1 to 999';
    }
    if ($bath === '') {
        $errors['bathroom'] = 'Choose private or shared';
    }
    if (!$errors && $do !== 'save') {
        $q = $pdo->prepare('SELECT COUNT(*) FROM stay_rooms WHERE stay_id = ?');
        $q->execute([$stayId]);
        if ((int) $q->fetchColumn() >= 50) {
            $errors['name'] = 'You have 50 rooms listed, which is the most we take here. Message us to add more';
        }
    }
    if (!$errors) {
        $vals = [$name, $unit, $max, $many, $bath, empty($_POST['women_only']) ? 0 : 1];
        if ($do === 'save') {
            $pdo->prepare("UPDATE stay_rooms SET name = ?, unit = ?, max_guests = ?, units_total = ?, bathroom = ?, women_only = ? WHERE id = ? AND status = 'proposed'")
                ->execute([...$vals, $room['room_id']]);
            ur_partner_done($here, 'The room “' . $name . '” is saved.');
        }
        $pdo->prepare("INSERT INTO stay_rooms (stay_id, name, unit, max_guests, units_total, bathroom, women_only, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'proposed', ?)")
            ->execute([$stayId, ...$vals, $now]);
        $new = (int) $pdo->lastInsertId();
        ur_notify($pdo, 'us', 'room', $stay['code'] . ': the owner added “' . $name . '”, ' . ur_rooms_say($many, $unit) . '.', '/ops/stay/?id=' . $stayId . '#room-' . $new, "room:$new:added", $now);
        ur_partner_done($here, 'The room “' . $name . '” is added. Now propose a price for it.');
    }
    http_response_code(422);
    $editId = $do === 'save' ? (int) $room['room_id'] : 0;
} elseif (isset($_GET['edit'])) {
    $room = ur_partner_own($pdo, $vid, 'room', (int) (is_scalar($_GET['edit']) ? $_GET['edit'] : 0));
    if ($room && $room['room_status'] === 'proposed' && (int) $room['stay_id'] === $stayId) {
        $editId = (int) $room['room_id'];
        $old    = array_map('strval', $room);
    }
}

$rooms = ur_partner_rooms($pdo, $vid, $stayId);
ur_partner_page_start(['title' => 'Rooms', 'p' => 'rooms', 'owner' => $owner, 'stay_q' => $stayQ, 'wide' => true]);
?>
<h1 class="pt-h1">Rooms</h1>
<p class="dash-sub">Stay <?= e($stay['code']) ?>. Tell us each kind of room or dorm you have. We check it on our visit, then make it live.</p>
<?php
ur_partner_note();
ur_partner_stay_picker($stays, $stayId, 'rooms');
if ($rooms) {
    $rows = [];
    foreach ($rooms as $r) {
        $act = '';
        if ($r['status'] === 'proposed' && $approved) {
            $act = '<a class="pt-act" href="/partner/rooms/?' . e(http_build_query(array_filter(['stay' => $stayQ ? $stayId : null, 'edit' => $r['id']]))) . '#room-form">Change<span class="ur-vh"> ' . e($r['name']) . '</span></a>'
                . '<form class="pt-inline" method="post" action="' . e($here) . '"><input type="hidden" name="csrf" value="' . e(ur_auth_csrf()) . '"><input type="hidden" name="do" value="delete"><input type="hidden" name="room" value="' . (int) $r['id']
                . '"><button type="submit" class="ur-textbtn pt-act">Remove<span class="ur-vh"> ' . e($r['name']) . '</span></button></form>';
        }
        $rows[] = [
            e($r['name']) . ($r['public_name'] ? '<br><span class="ur-muted">On the site: ' . e($r['public_name']) . '</span>' : ''),
            ($r['unit'] === 'bed_night' ? 'By the bed' : 'By the room, ' . (int) $r['max_guests'] . ((int) $r['max_guests'] === 1 ? ' person' : ' people')) . ' · ' . (int) $r['units_total'] . ' of them',
            ucfirst($r['bathroom']) . ' bathroom' . ($r['women_only'] ? ' · Women only' : ''),
            ['proposed' => ur_partner_chip('Waiting for our check', 'wait'), 'live' => ur_partner_chip('Live', 'ok'), 'off' => ur_partner_chip('Switched off', 'off')][$r['status']],
            $act !== '' ? $act : '<span class="ur-muted">' . ($r['status'] === 'proposed' ? '' : 'To change it, message us') . '</span>',
        ];
    }
    ur_partner_table('Your rooms', ['Room', 'Sold', 'Details', 'State', 'Change'], $rows);
} else {
    echo '<p class="pt-note">No rooms yet. Add the first one below.</p>';
}

if (!$approved): ?>
<p class="pt-note">Your account is paused, so rooms cannot be added or changed.</p>
<?php else: ?>
<section class="pt-block" aria-labelledby="room-form">
<h2 class="pt-h2" id="room-form" tabindex="-1"><?= $editId ? 'Change this room' : 'Add a room or a dorm' ?></h2>
<form class="ur-form pt-form" method="post" action="<?= e($here) ?>">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="do" value="<?= $editId ? 'save' : 'add' ?>">
<?php if ($editId): ?>
  <input type="hidden" name="room" value="<?= $editId ?>">
<?php endif;
ur_partner_field(['name' => 'name', 'label' => 'What you call it', 'hint' => 'In your own words, for example “Deluxe double, valley side” or “6-bed mixed dorm”. Travellers do not see this name.', 'attrs' => ' maxlength="80" required'], $old, $errors);
ur_partner_field(['name' => 'unit', 'label' => 'How you sell it', 'type' => 'select', 'options' => ['room_night' => 'By the room, per night', 'bed_night' => 'By the bed, per night (a dorm)']], $old, $errors);
ur_partner_field(['name' => 'max_guests', 'label' => 'People in one room', 'type' => 'number', 'hint' => 'For a dorm sold by the bed this is always 1.', 'attrs' => ' min="1" max="20" inputmode="numeric" required'], $old, $errors);
ur_partner_field(['name' => 'units_total', 'label' => 'How many of them you have', 'type' => 'number', 'hint' => 'Rooms of this kind, or beds in this dorm. Travellers never see this number.', 'attrs' => ' min="1" max="999" inputmode="numeric" required'], $old, $errors);
ur_partner_field(['name' => 'bathroom', 'label' => 'Bathroom', 'type' => 'select', 'options' => ['private' => 'Private', 'shared' => 'Shared']], $old, $errors);
?>
  <div class="ur-field"><label class="ur-check"><input type="checkbox" name="women_only" value="1"<?= empty($old['women_only']) ? '' : ' checked' ?>><span>Women only</span></label></div>
  <div class="ur-form__actions">
    <button type="submit" class="ur-btn ur-btn--primary"><?= $editId ? 'Save the room' : 'Add the room' ?></button>
<?php if ($editId): ?>
    <a class="ur-btn ur-btn--ghost" href="<?= e($here) ?>">Cancel</a>
<?php endif; ?>
  </div>
</form>
</section>
<?php endif;
ur_partner_page_end();
