<?php
/* /ops/stay/?id=: the stay editor. Public facts, hidden facts, the visit, rooms, photos, status.
   Every public word is typed here by the founder and passes the leak guard (ur_ops_leak). */

/** One change to a stay, chosen by the posted "do". null never comes back: success goes to the page again. */
function ur_ops_stay_change(PDO $pdo, array $stay, string $now): ?string
{
    // A visit date, a room or a photo can take a live stay off the site or change what is shown, so all of it waits for the founder.
    if ($stay['status'] === 'live' && !ur_ops_founder()) {
        return 'This stay is on the site, so only the founder can change it. Nothing was saved.';
    }
    $id      = (int) $stay['id'];
    $today   = substr($now, 0, 10);
    $problem = null;
    $secrets = ur_ops_secrets($pdo, $id);
    $do      = $_POST['do'] ?? '';
    $done    = function (string $say, string $part) use ($pdo, $stay, $id, $now): never {
        ur_vendor_event($pdo, (int) $stay['vendor_id'], $stay['code'] . ': ' . $say, $now);
        ur_ops_go('stay', ['id' => $id], $say, $part);
    };
    $nul     = fn(string $s): ?string => $s === '' ? null : $s; // an empty answer is stored as "not given"
    $ours    = function (string $table, int $rowId) use ($pdo, $id): array|false { // a room or photo of THIS stay, or false
        $q = $pdo->prepare('SELECT * FROM ' . $table . ' WHERE id = ? AND stay_id = ?');
        $q->execute([$rowId, $id]);
        return $q->fetch();
    };
    // The three small facts kept with a photo: [room or null, order or null, day taken or null].
    $photoFacts = function () use ($ours, $today, &$problem): array {
        $room = (int) ($_POST['room_id'] ?? 0);
        if ($room > 0 && !$ours('stay_rooms', $room)) {
            $problem ??= 'That room is not part of this stay.';
        }
        $sort = ur_lead_text($_POST, 'sort');
        if ($sort !== '' && !preg_match('/^\d{1,3}$/', $sort)) {
            $problem ??= 'The order is a whole number from 0 to 999.';
        }
        $taken = ur_lead_text($_POST, 'taken_on');
        if ($taken !== '' && (!ur_lead_date($taken) || $taken > $today)) {
            $problem ??= 'The day the photo was taken must be a real date, today or earlier.';
        }
        return [$room ?: null, $sort === '' ? null : (int) $sort, $taken === '' ? null : $taken];
    };

    if ($do === 'public') {
        $in = $public = [];
        foreach (UR_OPS_PUBLIC_TEXT as $col => [$label, $max, $multi]) {
            $in[$col]       = ur_ops_text($col, $label, $max, $problem, $multi);
            $public[$label] = $in[$col];
        }
        $kind = $_POST['kind'] ?? '';
        $meal = $_POST['meal_plan'] ?? '';
        if (!is_string($kind) || !isset(UR_STAY_KINDS[$kind]) || !is_string($meal) || !isset(UR_STAY_MEALS[$meal])) {
            $problem ??= 'Choose the kind of stay and the meal plan from the lists.';
        }
        $times = [];
        foreach (['checkin_time' => 'Check-in time', 'checkout_time' => 'Check-out time'] as $col => $label) {
            $t = ur_lead_text($_POST, $col);
            if ($t !== '' && !preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $t)) {
                $problem ??= $label . ' must look like 13:00.';
            }
            $times[] = $t !== '' ? substr($t, 0, 5) : null;
        }
        if ($stay['status'] === 'live' && ($in['public_title'] === '' || $in['area_label'] === '' || $in['region'] === '')) {
            $problem ??= 'This stay is live, so its title, area and region cannot be empty. Pause it first.';
        }
        if ($problem ??= ur_ops_leak($secrets, $public)) {
            return $problem;
        }
        $ticked = array_filter(is_array($_POST['amenities'] ?? null) ? $_POST['amenities'] : [], 'is_string');
        $pdo->prepare(
            'UPDATE stays SET public_title = ?, region = ?, area_label = ?, state = ?, description = ?, nearby = ?, house_rules = ?,
                    kind = ?, meal_plan = ?, amenities = ?, checkin_time = ?, checkout_time = ? WHERE id = ?'
        )->execute([
            $in['public_title'], $in['region'], $in['area_label'], $in['state'], $nul($in['description']), $nul($in['nearby']),
            $nul($in['house_rules']), $kind, $meal, implode(',', array_intersect(array_keys(UR_STAY_AMENITIES), $ticked)), $times[0], $times[1], $id,
        ]);
        $done('Public facts saved.', 'public');
    }

    if ($do === 'private') {
        $name  = ur_ops_text('property_name', 'The property name', 120, $problem);
        $addr  = ur_ops_text('address', 'The address', 300, $problem, true);
        $maps  = ur_ops_text('maps_url', 'The maps link', 300, $problem);
        $cname = ur_ops_text('contact_name', 'The contact name', 80, $problem);
        $dir   = ur_ops_text('directions', 'Directions', 1000, $problem, true);
        $pin   = ur_lead_text($_POST, 'pincode');
        $phone = ur_lead_text($_POST, 'contact_phone');
        $lat   = ur_lead_text($_POST, 'lat');
        $lng   = ur_lead_text($_POST, 'lng');
        $coord = fn(string $v, int $most): bool => $v === '' || (preg_match('/^-?\d{1,3}(\.\d{1,8})?$/', $v) && abs((float) $v) <= $most);
        if ($pin !== '' && !preg_match('/^[1-9]\d{5}$/', $pin)) {
            $problem ??= 'The PIN code is 6 digits.';
        }
        if ($phone !== '' && !preg_match('/^\+?\d[\d \-]{5,14}$/', $phone)) {
            $problem ??= 'The contact phone holds digits, spaces and hyphens, with + in front if you like: 16 characters at most.';
        }
        if (!$coord($lat, 90) || !$coord($lng, 180) || ($lat === '') !== ($lng === '')) {
            $problem ??= 'Latitude and longitude are numbers like 32.2543 and 77.1887. Give both or neither.';
        }
        if ($maps !== '' && !preg_match('#^https://\S+$#i', $maps)) {
            $problem ??= 'The maps link must start with https:// and have no spaces.';
        }
        if ($problem) {
            return $problem;
        }
        $pdo->prepare(
            'INSERT INTO stay_private (stay_id, property_name, address, pincode, lat, lng, maps_url, contact_name, contact_phone, directions)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE property_name = VALUES(property_name), address = VALUES(address), pincode = VALUES(pincode),
                    lat = VALUES(lat), lng = VALUES(lng), maps_url = VALUES(maps_url), contact_name = VALUES(contact_name),
                    contact_phone = VALUES(contact_phone), directions = VALUES(directions)'
        )->execute([$id, $nul($name), $nul($addr), $nul($pin), $nul($lat), $nul($lng), $nul($maps), $nul($cname), $nul($phone), $nul($dir)]);
        // The hidden name changed under text that was fine before: off the site until it is reworded.
        if ($stay['status'] === 'live' && ur_ops_leak(ur_ops_secrets($pdo, $id), ur_ops_public_text($pdo, $stay))) {
            $pdo->prepare("UPDATE stays SET status = 'paused' WHERE id = ?")->execute([$id]);
            $done('Hidden facts saved. The public text now gives the property away, so this stay was taken off the site. Reword it, then set it live again.', 'hidden');
        }
        $done('Hidden facts saved.', 'hidden');
    }

    if ($do === 'visit') {
        $on   = ur_lead_text($_POST, 'verified_on');
        $by   = ur_ops_text('verified_by', 'Visited by', 80, $problem);
        $note = ur_ops_text('verify_note', 'The visit notes', 1000, $problem, true);
        if ($on !== '' && (!ur_lead_date($on) || $on > $today)) {
            $problem ??= 'The visit date must be a real date, today or earlier.';
        }
        if ($on === '' && $stay['status'] === 'live') {
            $problem ??= 'This stay is live, so it must keep a visit date. Pause it first.';
        }
        if ($problem) {
            return $problem;
        }
        $pdo->beginTransaction();
        $pdo->prepare('UPDATE stays SET verified_on = ? WHERE id = ?')->execute([$nul($on), $id]);
        $pdo->prepare(
            'INSERT INTO stay_private (stay_id, verified_by, verify_note) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE verified_by = VALUES(verified_by), verify_note = VALUES(verify_note)'
        )->execute([$id, $nul($by), $nul($note)]);
        $pdo->commit();
        $done('Visit saved.', 'visit');
    }

    if ($do === 'room') {
        $room = $ours('stay_rooms', (int) ($_POST['room'] ?? 0));
        if (!$room) {
            return 'That room is not part of this stay.';
        }
        $public = ur_ops_text('public_name', 'The public room name', 80, $problem);
        $guests = $room['unit'] === 'bed_night' ? 1 : (int) ur_lead_text($_POST, 'max_guests');
        $units  = (int) ur_lead_text($_POST, 'units_total');
        $bath   = $_POST['bathroom'] ?? '';
        $status = $_POST['status'] ?? '';
        if ($guests < 1 || $guests > 20 || $units < 1 || $units > 500) {
            $problem ??= 'People per room is 1 to 20, and the number of rooms or beds is 1 to 500.';
        }
        if (!in_array($bath, ['private', 'shared'], true) || !in_array($status, ['proposed', 'live', 'off'], true)) {
            $problem ??= 'Choose the bathroom and the status from the lists.';
        }
        if ($status === 'live' && $public === '') {
            $problem ??= 'Give the room a public name before setting it live.';
        }
        if ($problem ??= ur_ops_leak($secrets, ['The public room name' => $public])) {
            return $problem;
        }
        $pdo->prepare('UPDATE stay_rooms SET public_name = ?, max_guests = ?, units_total = ?, bathroom = ?, women_only = ?, status = ? WHERE id = ?')
            ->execute([$nul($public), $guests, $units, $bath, isset($_POST['women_only']) ? 1 : 0, $status, $room['id']]);
        $done('Room saved.', 'room-' . $room['id']);
    }

    if ($do === 'status') {
        $to = $_POST['status'] ?? '';
        if (!in_array($to, ['draft', 'live', 'paused'], true)) {
            return 'Choose draft, live or paused.';
        }
        if ($to === 'live' && ($miss = ur_ops_stay_missing($pdo, $stay, $now))) {
            return "This stay cannot go live yet:\n" . implode("\n", $miss);
        }
        $pdo->prepare('UPDATE stays SET status = ? WHERE id = ?')->execute([$to, $id]);
        $done(['draft' => 'The stay is a draft again.', 'live' => 'The stay is live.', 'paused' => 'The stay is paused: it is off the site.'][$to], '');
    }

    if ($do === 'photo-add') {
        $alt = ur_ops_text('alt_text', 'The photo description', 160, $problem);
        [$room, $sort, $taken] = $photoFacts();
        if ($problem ??= ur_ops_leak($secrets, ['The photo description' => $alt])) {
            return $problem;
        }
        $q = $pdo->prepare('SELECT COUNT(*), COALESCE(MAX(sort), 0) FROM stay_photos WHERE stay_id = ?');
        $q->execute([$id]);
        [$have, $last] = $q->fetch(PDO::FETCH_NUM);
        $file  = is_array($_FILES['photo'] ?? null) ? $_FILES['photo'] : [];
        $check = ur_ops_photo_check($file, (int) $have);
        if (is_string($check)) {
            return $check;
        }
        if (!is_uploaded_file($file['tmp_name'])) {
            return 'The upload did not finish. Try again.';
        }
        if (!ur_ops_photo_gd()) {
            return 'This server cannot process photos: the PHP extension GD is not turned on. Nothing was saved. Turn GD on in the hosting panel, then upload again.';
        }
        if (!ur_ops_photo_fits($check[0], $check[1])) {
            return 'This photo is too large for this server to open (' . $check[0] . ' × ' . $check[1] . ' pixels). Export it about 4000 pixels wide and upload that.';
        }
        $name = bin2hex(random_bytes(12)) . '.jpg';
        $path = ur_ops_photo_dir() . '/' . $name;
        $size = ur_ops_photo_encode($file['tmp_name'], $check[2], $path);
        if (!$size) {
            @unlink($path);
            return 'The photo could not be opened or saved. It may be damaged. Nothing was kept.';
        }
        try {
            $pdo->prepare('INSERT INTO stay_photos (stay_id, room_id, file, width, height, alt_text, sort, taken_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$id, $room, $name, $size[0], $size[1], $alt, $sort ?? (int) $last + 1, $taken, $now]);
        } catch (PDOException $e) {
            @unlink($path); // no row, so no file either
            throw $e;
        }
        $done('Photo added (' . $size[0] . ' × ' . $size[1] . ', location data removed).', 'photos');
    }

    if ($do === 'photo-save' || $do === 'photo-del') {
        $photo = $ours('stay_photos', (int) ($_POST['photo'] ?? 0));
        if (!$photo) {
            return 'That photo is not part of this stay.';
        }
        if ($do === 'photo-del') {
            $q = $pdo->prepare('SELECT COUNT(*) FROM stay_photos WHERE stay_id = ?');
            $q->execute([$id]);
            if ($stay['status'] === 'live' && (int) $q->fetchColumn() === 1) {
                return 'This stay is live and this is its only photo. Add another photo or pause the stay first.';
            }
            $pdo->prepare('DELETE FROM stay_photos WHERE id = ?')->execute([$photo['id']]);
            if (preg_match('/^[a-f0-9]{24}\.jpg$/', (string) $photo['file'])) { // only ever a file this panel named
                @unlink(ur_ops_photo_dir() . '/' . $photo['file']);
            }
            $done('Photo deleted.', 'photos');
        }
        $alt = ur_ops_text('alt_text', 'The photo description', 160, $problem);
        [$room, $sort, $taken] = $photoFacts();
        if ($problem ??= ur_ops_leak($secrets, ['The photo description' => $alt])) {
            return $problem;
        }
        $pdo->prepare('UPDATE stay_photos SET alt_text = ?, room_id = ?, sort = ?, taken_on = ? WHERE id = ?')
            ->execute([$alt, $room, $sort ?? (int) $photo['sort'], $taken, $photo['id']]);
        $done('Photo saved.', 'photos');
    }

    return 'That is not something this page can do.';
}

$id = (int) ($_GET['id'] ?? 0);
$q  = $pdo->prepare('SELECT * FROM stays WHERE id = ?');
$q->execute([$id]);
$stay = $q->fetch();
if (!$stay) {
    ur_not_found();
}
$err = null;
if ($post) {
    $err = ur_ops_try($pdo, fn() => ur_ops_stay_change($pdo, $stay, $now));
    http_response_code(422);
}

$q = $pdo->prepare('SELECT * FROM stay_private WHERE stay_id = ?');
$q->execute([$id]);
$hid = $q->fetch() ?: [];
$q = $pdo->prepare('SELECT * FROM stay_rooms WHERE stay_id = ? ORDER BY id');
$q->execute([$id]);
$rooms = $q->fetchAll();
$q = $pdo->prepare('SELECT * FROM stay_photos WHERE stay_id = ? ORDER BY sort, id');
$q->execute([$id]);
$photos = $q->fetchAll();
$q = $pdo->prepare('SELECT id, name, account_status FROM vendors WHERE id = ?');
$q->execute([$stay['vendor_id']]);
$owner = $q->fetch();
$live  = ur_stay_live_rates($pdo, array_column($rooms, 'id'), $now);
$night = ur_ops_card_night($now);
$miss  = ur_ops_stay_missing($pdo, $stay, $now);
$self  = '/ops/stay/?id=' . $id;
$did   = $err !== null ? (string) ($_POST['do'] ?? '') : '';
// What a control shows: what was just typed when that form was refused, otherwise what is saved.
$old = fn(string $do, string $k, $saved, string $idKey = '', int $idVal = 0): string =>
    $did === $do && ($idKey === '' || (int) ($_POST[$idKey] ?? 0) === $idVal) && is_string($_POST[$k] ?? null) ? $_POST[$k] : (string) $saved;
$roomOptions = ['' => 'The whole stay'];
foreach ($rooms as $r) {
    $roomOptions[$r['id']] = ($r['public_name'] ?: 'no public name yet') . ' (owner: ' . $r['name'] . ')';
}

ur_ops_start($stay['code'], $err, '/ops/stays/', (string) $stay['public_title']);
$boss = ur_ops_founder();
?>
<p class="ops-state">
  <span class="ur-badge<?= $stay['status'] === 'live' ? '' : ' ur-badge--soon' ?>"><?= e(ucfirst($stay['status'])) ?></span>
  Owner: <a href="/ops/owner/?id=<?= (int) $owner['id'] ?>"><?= e($owner['name']) ?></a> (<?= e(UR_OPS_ACCOUNT[$owner['account_status']]) ?>)
<?php if (ur_stay_public($pdo, $stay['code'], $now)): ?>
  · <a href="/stays/<?= e(strtolower($stay['code'])) ?>/">See what the public sees</a>
<?php endif; ?>
</p>

<nav class="ops-jump" aria-label="On this page"><a href="#status">Status</a><a href="#public">Public facts</a><a href="#hidden">Hidden facts</a><a href="#visit">Visit</a><a href="#rooms">Rooms</a><a href="#photos">Photos</a></nav>

<section aria-labelledby="s-status" class="ur-panel ops-block" id="status">
  <h2 id="s-status">Status</h2>
<?php if ($miss): ?>
  <p><strong><?= $stay['status'] === 'live' ? 'This stay is set live, but this needs putting right:' : 'Before this stay can go live:' ?></strong></p>
  <ul><?php foreach ($miss as $m): ?><li><?= e($m) ?></li><?php endforeach; ?></ul>
<?php else: ?>
  <p><?= $stay['status'] === 'live' ? 'Live, and nothing is missing.' : 'Nothing is missing: it can be set live.' ?></p>
<?php endif; ?>
<?php if (!$boss): ?>
  <p class="ur-muted">Only the founder sets a stay live or pauses it.<?= $stay['status'] === 'live' ? ' While it is on the site, only the founder can change anything below.' : '' ?></p>
<?php else: ?>
  <form class="ops-row" method="post" action="<?= e($self) ?>">
    <?= ur_ops_csrf() ?><input type="hidden" name="do" value="status">
<?php foreach (['live' => ['Set live', 'ur-btn--primary'], 'paused' => ['Pause', 'ur-btn--ghost'], 'draft' => ['Back to draft', 'ur-btn--ghost']] as $to => [$label, $class]): if ($to !== $stay['status']): ?>
    <button class="ur-btn <?= $class ?>" name="status" value="<?= $to ?>"><?= $label ?></button>
<?php endif; endforeach; ?>
  </form>
<?php endif; ?>
</section>

<section aria-labelledby="s-public" id="public">
  <h2 id="s-public">Public facts</h2>
  <p class="ur-hint">Everything here is shown to travellers. Never the property’s name, the owner’s name, a phone number or the PIN: saving is refused if one of them is in the text.</p>
  <form class="ops-form" method="post" action="<?= e($self) ?>">
    <?= ur_ops_csrf() ?><input type="hidden" name="do" value="public">
    <?= ur_ops_field('p-title', 'Title', 'public_title', $old('public', 'public_title', $stay['public_title']), ['max' => 120, 'hint' => 'Our words, for example "Riverside homestay, Old Manali".']) ?>
    <div class="ops-grid">
      <?= ur_ops_field('p-kind', 'Kind of stay', 'kind', $old('public', 'kind', $stay['kind']), ['type' => 'select', 'options' => UR_STAY_KINDS]) ?>
      <?= ur_ops_field('p-area', 'Area', 'area_label', $old('public', 'area_label', $stay['area_label']), ['max' => 80, 'hint' => 'A neighbourhood, never a street.']) ?>
      <?= ur_ops_field('p-region', 'Region', 'region', $old('public', 'region', $stay['region']), ['max' => 60]) ?>
      <?= ur_ops_field('p-state', 'State', 'state', $old('public', 'state', $stay['state']), ['max' => 40]) ?>
    </div>
    <?= ur_ops_field('p-desc', 'Description', 'description', $old('public', 'description', $stay['description']), ['type' => 'textarea', 'max' => 4000]) ?>
    <?= ur_ops_field('p-near', 'What is nearby', 'nearby', $old('public', 'nearby', $stay['nearby']), ['type' => 'textarea', 'max' => 600, 'hint' => 'Rough words: "about 10 minutes on foot to the market". No exact distances.']) ?>
    <?= ur_ops_field('p-rules', 'House rules', 'house_rules', $old('public', 'house_rules', $stay['house_rules']), ['type' => 'textarea', 'max' => 1000]) ?>
    <fieldset>
      <legend class="ur-label">Amenities</legend>
      <div class="ops-checks">
<?php $ticked = $did === 'public' ? (is_array($_POST['amenities'] ?? null) ? $_POST['amenities'] : []) : explode(',', (string) $stay['amenities']);
foreach (UR_STAY_AMENITIES as $key => $label): ?>
        <label class="ur-check"><input type="checkbox" name="amenities[]" value="<?= e($key) ?>"<?= in_array($key, $ticked, true) ? ' checked' : '' ?>> <?= e($label) ?></label>
<?php endforeach; ?>
      </div>
    </fieldset>
    <div class="ops-grid">
      <?= ur_ops_field('p-meal', 'Meal plan', 'meal_plan', $old('public', 'meal_plan', $stay['meal_plan']), ['type' => 'select', 'options' => UR_STAY_MEALS]) ?>
      <?= ur_ops_field('p-in', 'Check-in time', 'checkin_time', substr($old('public', 'checkin_time', $stay['checkin_time']), 0, 5), ['type' => 'time']) ?>
      <?= ur_ops_field('p-out', 'Check-out time', 'checkout_time', substr($old('public', 'checkout_time', $stay['checkout_time']), 0, 5), ['type' => 'time']) ?>
    </div>
    <p><button class="ur-btn ur-btn--secondary">Save public facts</button></p>
  </form>
</section>

<section aria-labelledby="s-hidden" id="hidden">
  <h2 id="s-hidden">Hidden facts <span class="ur-opt">(shown to a traveller only after a confirmed booking)</span></h2>
  <form class="ops-form" method="post" action="<?= e($self) ?>">
    <?= ur_ops_csrf() ?><input type="hidden" name="do" value="private">
    <div class="ops-grid">
      <?= ur_ops_field('h-name', 'Property name', 'property_name', $old('private', 'property_name', $hid['property_name'] ?? ''), ['max' => 120]) ?>
      <?= ur_ops_field('h-cname', 'Contact name', 'contact_name', $old('private', 'contact_name', $hid['contact_name'] ?? ''), ['max' => 80]) ?>
      <?= ur_ops_field('h-phone', 'Contact phone', 'contact_phone', $old('private', 'contact_phone', $hid['contact_phone'] ?? ''), ['type' => 'tel', 'max' => 16]) ?>
      <?= ur_ops_field('h-pin', 'PIN code', 'pincode', $old('private', 'pincode', $hid['pincode'] ?? ''), ['max' => 6, 'attrs' => 'inputmode="numeric"']) ?>
    </div>
    <?= ur_ops_field('h-addr', 'Address', 'address', $old('private', 'address', $hid['address'] ?? ''), ['type' => 'textarea', 'max' => 300]) ?>
    <div class="ops-grid">
      <?= ur_ops_field('h-lat', 'Latitude', 'lat', $old('private', 'lat', $hid['lat'] ?? ''), ['max' => 12, 'attrs' => 'inputmode="decimal"']) ?>
      <?= ur_ops_field('h-lng', 'Longitude', 'lng', $old('private', 'lng', $hid['lng'] ?? ''), ['max' => 12, 'attrs' => 'inputmode="decimal"']) ?>
      <?= ur_ops_field('h-maps', 'Maps link', 'maps_url', $old('private', 'maps_url', $hid['maps_url'] ?? ''), ['type' => 'url', 'max' => 300]) ?>
    </div>
    <?= ur_ops_field('h-dir', 'Directions', 'directions', $old('private', 'directions', $hid['directions'] ?? ''), ['type' => 'textarea', 'max' => 1000]) ?>
    <p><button class="ur-btn ur-btn--secondary">Save hidden facts</button></p>
  </form>
</section>

<section aria-labelledby="s-visit" id="visit">
  <h2 id="s-visit">Visit record</h2>
  <p class="ur-hint">The day someone from the team was there. It turns the “Team verified in person” badge on, and counts for <?= UR_STAY_BADGE_MONTHS ?> months.</p>
  <form class="ops-form" method="post" action="<?= e($self) ?>">
    <?= ur_ops_csrf() ?><input type="hidden" name="do" value="visit">
    <div class="ops-grid">
      <?= ur_ops_field('v-on', 'Visited on', 'verified_on', $old('visit', 'verified_on', $stay['verified_on']), ['type' => 'date', 'attrs' => 'max="' . e(substr($now, 0, 10)) . '"']) ?>
      <?= ur_ops_field('v-by', 'Visited by', 'verified_by', $old('visit', 'verified_by', $hid['verified_by'] ?? ''), ['max' => 80]) ?>
    </div>
    <?= ur_ops_field('v-note', 'Visit notes (ours only)', 'verify_note', $old('visit', 'verify_note', $hid['verify_note'] ?? ''), ['type' => 'textarea', 'max' => 1000]) ?>
    <p><button class="ur-btn ur-btn--secondary">Save visit</button></p>
  </form>
</section>

<section aria-labelledby="s-rooms" id="rooms">
  <h2 id="s-rooms">Rooms <span class="ops-count"><?= count($rooms) ?></span></h2>
<?php if (!$rooms): ?>
  <p class="ur-muted">The owner has not proposed a room yet.</p>
<?php endif; ?>
<?php foreach ($rooms as $r): $rid = (int) $r['id']; $o = fn(string $k) => $old('room', $k, $r[$k], 'room', $rid);
    $price = ur_stay_night_price($live[$rid] ?? [], $night); ?>
  <form class="ur-panel ops-block ops-form" method="post" action="<?= e($self) ?>" id="room-<?= $rid ?>">
    <?= ur_ops_csrf() ?><input type="hidden" name="do" value="room"><input type="hidden" name="room" value="<?= $rid ?>">
    <h3>The owner calls it “<?= e($r['name']) ?>”</h3>
    <p><?= $r['unit'] === 'bed_night' ? 'Sold by the bed.' : 'Sold by the room.' ?>
       <?= $price !== null ? 'Traveller pays ' . e(ur_stay_money($price)) . ' a night.' : 'No live price.' ?>
       <a href="/ops/prices/">Prices</a> · <a href="/ops/rooms/?stay=<?= $id ?>">Free rooms</a></p>
    <div class="ops-grid">
      <?= ur_ops_field("r$rid-name", 'Public name', 'public_name', $o('public_name'), ['max' => 80, 'hint' => 'For example "Double room" or "Bed in a 6-bed dorm".']) ?>
<?php if ($r['unit'] !== 'bed_night'): ?>
      <?= ur_ops_field("r$rid-guests", 'People per room', 'max_guests', $o('max_guests'), ['type' => 'number', 'attrs' => 'min="1" max="20"']) ?>
<?php endif; ?>
      <?= ur_ops_field("r$rid-units", $r['unit'] === 'bed_night' ? 'How many beds' : 'How many rooms', 'units_total', $o('units_total'), ['type' => 'number', 'attrs' => 'min="1" max="500"', 'hint' => 'Never shown to the public.']) ?>
      <?= ur_ops_field("r$rid-bath", 'Bathroom', 'bathroom', $o('bathroom'), ['type' => 'select', 'options' => ['private' => 'Private', 'shared' => 'Shared']]) ?>
      <?= ur_ops_field("r$rid-status", 'Status', 'status', $o('status'), ['type' => 'select', 'options' => ($r['status'] === 'proposed' ? ['proposed' => 'Proposed (not shown)'] : []) + ['live' => 'Live', 'off' => 'Off']]) ?>
    </div>
    <label class="ur-check"><input type="checkbox" name="women_only" value="1"<?= ($did === 'room' && (int) ($_POST['room'] ?? 0) === $rid ? isset($_POST['women_only']) : (bool) $r['women_only']) ? ' checked' : '' ?>> Women only</label>
    <p><button class="ur-btn ur-btn--secondary">Save room</button></p>
  </form>
<?php endforeach; ?>
</section>

<section aria-labelledby="s-photos" id="photos">
  <h2 id="s-photos">Photos <span class="ops-count"><?= count($photos) ?> of <?= UR_OPS_PHOTO_MAX ?></span></h2>
  <p class="ur-hint">Only photos the team took on the visit. No front, gate or signboard. Each photo is made smaller and saved again as a new file, which removes the location the camera wrote into it.</p>
<?php if (!ur_ops_photo_gd()): ?>
  <p class="ur-alert">This server cannot process photos: the PHP extension GD is not turned on. Uploads are refused until it is.</p>
<?php endif; ?>
<?php if (count($photos) < UR_OPS_PHOTO_MAX): ?>
  <form class="ur-panel ops-block ops-form" method="post" action="<?= e($self) ?>" enctype="multipart/form-data">
    <?= ur_ops_csrf() ?><input type="hidden" name="do" value="photo-add">
    <h3>Add a photo</h3>
    <?= ur_ops_field('ph-file', 'Photo (JPEG, PNG or WebP, up to 8 MB)', 'photo', '', ['type' => 'file', 'attrs' => 'accept="image/jpeg,image/png,image/webp" required']) ?>
    <?= ur_ops_field('ph-alt', 'What the photo shows', 'alt_text', $old('photo-add', 'alt_text', ''), ['max' => 160, 'hint' => 'One line for people who cannot see it: "A double room with a window on the valley".']) ?>
    <div class="ops-grid">
      <?= ur_ops_field('ph-room', 'Which room', 'room_id', $old('photo-add', 'room_id', ''), ['type' => 'select', 'options' => $roomOptions]) ?>
      <?= ur_ops_field('ph-sort', 'Order', 'sort', $old('photo-add', 'sort', ''), ['type' => 'number', 'attrs' => 'min="0" max="999"', 'hint' => 'Lowest first. Empty: last.']) ?>
      <?= ur_ops_field('ph-taken', 'Taken on', 'taken_on', $old('photo-add', 'taken_on', $stay['verified_on']), ['type' => 'date', 'attrs' => 'max="' . e(substr($now, 0, 10)) . '"']) ?>
    </div>
    <p><button class="ur-btn ur-btn--secondary">Upload photo</button></p>
  </form>
<?php endif; ?>
  <div class="ops-photos">
<?php foreach ($photos as $ph): $pid = (int) $ph['id']; $o = fn(string $k) => $old('photo-save', $k, $ph[$k], 'photo', $pid); ?>
    <form class="ur-panel ops-form" method="post" action="<?= e($self) ?>">
      <?= ur_ops_csrf() ?><input type="hidden" name="photo" value="<?= $pid ?>">
      <img src="/assets/stays/<?= e($ph['file']) ?>" width="<?= (int) $ph['width'] ?>" height="<?= (int) $ph['height'] ?>" alt="<?= e($ph['alt_text']) ?>" loading="lazy">
      <?= ur_ops_field("ph$pid-alt", 'What the photo shows', 'alt_text', $o('alt_text'), ['max' => 160]) ?>
      <?= ur_ops_field("ph$pid-room", 'Which room', 'room_id', $o('room_id'), ['type' => 'select', 'options' => $roomOptions]) ?>
      <div class="ops-grid">
        <?= ur_ops_field("ph$pid-sort", 'Order', 'sort', $o('sort'), ['type' => 'number', 'attrs' => 'min="0" max="999"']) ?>
        <?= ur_ops_field("ph$pid-taken", 'Taken on', 'taken_on', $o('taken_on'), ['type' => 'date']) ?>
      </div>
      <p class="ops-row">
        <button class="ur-btn ur-btn--secondary" name="do" value="photo-save">Save</button>
        <button class="ur-btn ur-btn--ghost" name="do" value="photo-del" data-confirm="Delete this photo? It cannot be brought back.">Delete</button>
      </p>
    </form>
<?php endforeach; ?>
  </div>
</section>
<?php
ur_ops_end();
