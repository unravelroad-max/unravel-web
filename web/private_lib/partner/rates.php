<?php
/* /partner/rates/  Propose the price you receive for a room. Two steps, no JavaScript needed:
   1 enter, 2 see what travellers will pay and confirm. No form here posts to an address with a "#":
   a browser skips autofocus on such a page, and autofocus is how the first wrong field (and the
   step 2 box) gets the focus without JavaScript. A price is never edited: a change is a new
   proposal. The traveller's price is always worked out here by ur_stay_sell(), never taken from the form. */
$vid    = $owner['vendor_id'];
$errors = [];
$old    = [];
$step   = 1;
$prop   = null; // the checked proposal, when there is one
$first  = ur_stay_first_night($today);
$last   = ur_partner_last_day($today);

if ($isPost) {
    $do = (string) ($_POST['do'] ?? '');
    if ($do === 'withdraw') {
        $rate = ur_partner_own($pdo, $vid, 'rate', (int) ($_POST['rate'] ?? 0));
        $gone = false;
        if ($rate) {
            $q = $pdo->prepare("DELETE FROM stay_rates WHERE id = ? AND status = 'pending'");
            $q->execute([$rate['rate_id']]);
            $gone = $q->rowCount() === 1;
        }
        if (!$gone) {
            ur_partner_stop(403, 'Nothing was changed', 'That price cannot be withdrawn. A price can be withdrawn only while it is still waiting. To change a live price, propose a new one.', $owner, 'rates', [$here => 'Back to prices']);
        }
        ur_partner_done($here, 'The price proposal for “' . $rate['name'] . '” is withdrawn.');
    }
    if (!in_array($do, ['preview', 'back', 'confirm'], true)) {
        ur_partner_stop(403, 'Nothing was changed', 'That form is out of date. Go back to the prices page and try again.', $owner, 'rates', [$here => 'Back to prices']);
    }
    foreach (['room', 'valid_from', 'regular', 'net', 'weekend_regular', 'weekend_net'] as $k) {
        $old[$k] = ur_lead_text($_POST, $k);
    }
    $room = ur_partner_own($pdo, $vid, 'room', (int) $old['room']);
    if (!$room || $room['room_status'] === 'off') {
        $errors['room'] = 'Choose one of your rooms';
    }
    if ($room) { // a cap, so one account cannot fill the founder's inbox and the queue
        $q = $pdo->prepare("SELECT COUNT(*) FROM stay_rates WHERE room_id = ? AND status = 'pending'");
        $q->execute([$room['room_id']]);
        if ((int) $q->fetchColumn() >= 5) {
            $errors['room'] = 'This room already has 5 proposals waiting. Withdraw one, or wait for our answer';
        }
    }
    $from = ur_lead_date($old['valid_from']);
    if ($from === null || $from < $first || $from > $last) {
        $errors['valid_from'] = 'Choose a start date from ' . ur_partner_day($first) . ' to ' . ur_partner_day($last);
    }
    // Whole rupees in the form, paise from here on.
    $paise = fn(string $k): ?int => ctype_digit($old[$k]) && strlen($old[$k]) <= 7 ? (int) $old[$k] * 100 : null;
    $pair  = function (string $reg, string $net) use ($paise, &$errors): array {
        [$r, $n] = [$paise($reg), $paise($net)];
        if ($r === null) {
            $errors[$reg] = 'Enter your regular price per night in whole rupees, digits only';
        }
        if ($n === null) {
            $errors[$net] = 'Enter the price you want to receive per night in whole rupees, digits only';
        }
        if ($r !== null && $n !== null && ($problem = ur_stay_rate_problem($r, $n)) !== null) {
            // The rule's own sentence, put under the field it is about: the regular price when even ₹0.01 would be refused.
            $errors[ur_stay_rate_problem($r, 1) !== null ? $reg : $net] = $problem;
        }
        return [$r, $n];
    };
    [$reg, $net] = $pair('regular', 'net');
    [$wReg, $wNet] = [null, null];
    if ($old['weekend_regular'] !== '' || $old['weekend_net'] !== '') {
        [$wReg, $wNet] = $pair('weekend_regular', 'weekend_net');
    }
    if (!$errors) {
        $prop = [
            'room' => $room, 'valid_from' => $from, 'regular' => $reg, 'net' => $net, 'sell' => ur_stay_sell($net),
            'weekend_regular' => $wReg, 'weekend_net' => $wNet, 'weekend_sell' => $wNet === null ? null : ur_stay_sell($wNet),
        ];
    }
    if ($prop && $do === 'confirm') {
        $pdo->prepare(
            "INSERT INTO stay_rates (room_id, valid_from, regular_paise, net_paise, sell_paise, weekend_regular_paise, weekend_net_paise,
                    weekend_sell_paise, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)"
        )->execute([$room['room_id'], $from, $reg, $net, $prop['sell'], $wReg, $wNet, $prop['weekend_sell'], $now]);
        ur_notify($pdo, 'us', 'price', $room['code'] . ', “' . $room['name'] . '”: a price is waiting. The owner asks for ' . ur_stay_money($net) . ' a night.', '/ops/prices/#rate-' . ($rid = (int) $pdo->lastInsertId()), "rate:$rid:proposed", $now);
        // To the founder. No owner's name, phone or email: the stay code and the room are enough to find it.
        ur_mail_send($cfg, 'New price proposal · ' . $room['code'] . ' · needs your approval',
            'Stay ' . $room['code'] . ', room "' . $room['name'] . '" (room ' . $room['room_id'] . ")\n\n"
            . 'From:              ' . $from . "\n"
            . 'Regular price:     ' . ur_stay_money($reg) . "\n"
            . 'Owner receives:    ' . ur_stay_money($net) . "\n"
            . 'Suggested price:   ' . ur_stay_money($prop['sell']) . "\n"
            . ($wNet === null ? '' : 'Fri and Sat nights: regular ' . ur_stay_money($wReg) . ', owner ' . ur_stay_money($wNet) . ', traveller ' . ur_stay_money($prop['weekend_sell']) . "\n")
            . "\nIt is not on the site. Approve it, set your own price or decline it here:\n" . ur_partner_origin() . "/ops/prices/\n");
        ur_partner_done($here, 'Your price for “' . $room['name'] . '” is sent. It is not on the site yet: we check it first and email you when we decide.');
    }
    $step = $prop && $do === 'preview' ? 2 : 1;
    if ($errors) {
        http_response_code(422);
    }
}

$rooms = array_filter(ur_partner_rooms($pdo, $vid, $stayId), fn($r) => $r['status'] !== 'off');
$rates = ur_partner_rates($pdo, $vid, $stayId, $today);
ur_partner_page_start(['title' => 'Prices', 'p' => 'rates', 'owner' => $owner, 'stay_q' => $stayQ, 'wide' => true]);
?>
<h1 class="pt-h1">Prices</h1>
<p class="dash-sub">Stay <?= e($stay['code']) ?>. Tell us the price you want to receive per night. We add our share and show you about what travellers would pay. Nothing goes on the site until we approve it.</p>
<?php
ur_partner_note();
ur_partner_stay_picker($stays, $stayId, 'rates');

if (!$approved): ?>
<p class="pt-note">Your account is paused, so prices cannot be proposed or withdrawn.</p>
<?php elseif (!$rooms): ?>
<p class="pt-note">Add a room first. <a href="/partner/rooms/<?= e($stayQ) ?>">Go to rooms</a></p>
<?php elseif ($step === 2): ?>
<section class="pt-block pt-confirm" aria-labelledby="confirm-h">
  <h2 class="pt-h2" id="confirm-h" tabindex="-1" autofocus>Step 2 of 2: check and confirm</h2>
  <p class="pt-confirm__say">With our share, travellers would pay: <strong class="pt-confirm__price"><?= e(ur_stay_money($prop['sell'])) ?></strong> a night<?php if ($prop['weekend_sell'] !== null): ?>, and <strong class="pt-confirm__price"><?= e(ur_stay_money($prop['weekend_sell'])) ?></strong> on Friday and Saturday nights<?php endif; ?>.</p>
  <p>It goes on the site only after we approve it. We may set another price for travellers, never above your regular price. What you receive stays the same.</p>
  <dl class="pt-facts">
    <div><dt>Room</dt><dd><?= e($prop['room']['name']) ?></dd></div>
    <div><dt>From</dt><dd><?= e(ur_partner_day($prop['valid_from'])) ?></dd></div>
    <div><dt>Your regular price</dt><dd><?= e(ur_stay_money($prop['regular'])) ?><?= $prop['weekend_regular'] !== null ? ' · ' . e(ur_stay_money($prop['weekend_regular'])) . ' Fri and Sat' : '' ?></dd></div>
    <div><dt>You receive</dt><dd><?= e(ur_stay_money($prop['net'])) ?><?= $prop['weekend_net'] !== null ? ' · ' . e(ur_stay_money($prop['weekend_net'])) . ' Fri and Sat' : '' ?> a night</dd></div>
  </dl>
  <p class="ur-hint">A price cannot be edited later: to change it, withdraw it while it is waiting, or propose a new one.</p>
  <form class="pt-form" method="post" action="<?= e($here) ?>">
    <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
<?php foreach ($old as $k => $v): ?>
    <input type="hidden" name="<?= e($k) ?>" value="<?= e($v) ?>">
<?php endforeach; ?>
    <div class="ur-form__actions">
      <button type="submit" name="do" value="confirm" class="ur-btn ur-btn--primary">Confirm this price</button>
      <button type="submit" name="do" value="back" class="ur-btn ur-btn--ghost">Back</button>
    </div>
  </form>
</section>
<?php else:
    $opts = ['' => 'Choose a room'];
    foreach ($rooms as $r) {
        $opts[$r['id']] = $r['name'];
    }
    if (count($rooms) === 1) {
        $old += ['room' => (string) reset($rooms)['id']];
    }
?>
<section class="pt-block" aria-labelledby="rate-form">
<h2 class="pt-h2" id="rate-form" tabindex="-1">Propose a price</h2>
<p class="ur-muted">Step 1 of 2. Nothing is sent until you confirm on the next step.</p>
<form class="ur-form pt-form" method="post" action="<?= e($here) ?>">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="do" value="preview">
<?php
ur_partner_field(['name' => 'room', 'label' => 'Room', 'type' => 'select', 'options' => $opts, 'attrs' => ' required'], $old, $errors);
ur_partner_field(['name' => 'valid_from', 'label' => 'From which night', 'type' => 'date', 'hint' => 'The first night this price is for. Not before ' . ur_partner_day($first) . '.', 'attrs' => ' min="' . e($first) . '" max="' . e($last) . '" required'], $old + ['valid_from' => $first], $errors);
ur_partner_field(['name' => 'regular', 'label' => 'Your regular price per night (₹)', 'hint' => 'What a guest pays when they book with you directly. Whole rupees.', 'attrs' => ' inputmode="numeric" autocomplete="off" required'], $old, $errors);
ur_partner_field(['name' => 'net', 'label' => 'Your price from us per night (₹)', 'hint' => 'What you want to receive from us for each night. It must be lower than your regular price.', 'attrs' => ' inputmode="numeric" autocomplete="off" required'], $old, $errors);
?>
  <fieldset class="ur-group pt-weekend">
    <legend class="ur-label">Friday and Saturday nights <span class="ur-opt">Optional</span></legend>
    <p class="ur-hint">Fill both only if those nights cost something else. Leave both empty to use the prices above.</p>
<?php
ur_partner_field(['name' => 'weekend_regular', 'label' => 'Regular price on those nights (₹)', 'attrs' => ' inputmode="numeric" autocomplete="off"'], $old, $errors);
ur_partner_field(['name' => 'weekend_net', 'label' => 'Your price from us on those nights (₹)', 'attrs' => ' inputmode="numeric" autocomplete="off"'], $old, $errors);
?>
  </fieldset>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">See what travellers would pay</button></div>
</form>
</section>
<?php endif;

if ($rates):
    $rows = [];
    foreach ($rates as $r) {
        $pair = fn(string $k): string => e(ur_stay_money((int) $r[$k])) . ($r['weekend_' . $k] !== null ? '<br><span class="ur-muted">' . e(ur_stay_money((int) $r['weekend_' . $k])) . ' Fri and Sat</span>' : '');
        $state = match ($r['state']) {
            'waiting'  => ur_partner_chip('Waiting', 'wait') . '<br>Not on the site until we approve it',
            'live'     => ur_partner_chip('Live', 'ok') . ($r['until'] ? '<br>Until ' . e(ur_partner_day($r['until'])) : ''),
            'declined' => ur_partner_chip('Declined', 'bad'),
            default    => ur_partner_chip('Replaced', 'off'),
        };
        if ($r['state'] === 'waiting' && $approved) {
            $state .= '<form class="pt-inline" method="post" action="' . e($here) . '"><input type="hidden" name="csrf" value="' . e(ur_auth_csrf()) . '"><input type="hidden" name="do" value="withdraw"><input type="hidden" name="rate" value="' . (int) $r['id']
                . '"><button type="submit" class="ur-textbtn pt-act">Withdraw<span class="ur-vh"> the price for ' . e($r['room']) . ' from ' . e(ur_partner_day($r['valid_from'])) . '</span></button></form>';
        }
        $rows[] = [e($r['room']), e(ur_partner_day($r['valid_from'])), $pair('regular_paise'), $pair('net_paise'), $pair('sell_paise'), $state];
    }
?>
<section class="pt-block" aria-labelledby="rates-h">
<h2 class="pt-h2" id="rates-h">Your prices, newest first</h2>
<?php ur_partner_table('Your prices', ['Room', 'From', 'Your regular price', 'You receive', 'Travellers pay', 'State'], $rows); ?>
</section>
<?php endif;
ur_partner_page_end();
