<?php
/* /partner/  The owner's home: the account, each stay, its rooms and the prices that are waiting. */
$stays = ur_partner_stays($pdo, $owner['vendor_id']);
ur_partner_page_start(['title' => 'Home', 'p' => '', 'owner' => $owner, 'wide' => true]);
$account = [
    'approved'  => ['Approved', 'ok', 'Your account is approved.'],
    'suspended' => ['Paused', 'bad', 'Your account is paused. You can read everything here, but you cannot change anything. Message us if you think this is a mistake.'],
][$owner['status']] ?? ['Waiting for approval', 'wait', 'We are checking the details you sent. We will email you when your account is approved. Until then the other pages are locked.'];
?>
<p class="ur-eyebrow">Partner area</p>
<h1 class="pt-h1"><?= e($owner['name']) ?></h1>
<?php ur_partner_note(); ?>
<section class="pt-block" aria-labelledby="acct-h">
  <h2 class="pt-h2" id="acct-h">Your account <?= ur_partner_chip($account[0], $account[1]) ?></h2>
  <p><?= e($account[2]) ?></p>
</section>
<?php if ($owner['status'] !== 'approved' && $owner['status'] !== 'suspended'): ?>
<?php elseif (!$stays): ?>
<section class="pt-block" aria-labelledby="stay-h">
  <h2 class="pt-h2" id="stay-h">Your listing</h2>
  <p>We are setting up your listing. You do not need to do anything yet. When it is ready you can add your rooms and prices here.</p>
</section>
<?php else:
    $first   = ur_stay_first_night($today);
    $weekday = date('Y-m-d', strtotime($first . ' tuesday')); // the same two nights the public cards use
    $friday  = date('Y-m-d', strtotime($first . ' friday'));
    foreach ($stays as $s):
        $sid   = (int) $s['id'];
        $q     = count($stays) > 1 ? '?stay=' . $sid : '';
        $rooms = ur_partner_rooms($pdo, $owner['vendor_id'], $sid);
        $live  = ur_stay_live_rates($pdo, array_column($rooms, 'id'), $now);
        $wait  = array_filter(ur_partner_rates($pdo, $owner['vendor_id'], $sid, $now), fn($r) => $r['state'] === 'waiting');
        $shown = $s['status'] === 'live' ? ur_stay_public($pdo, (string) $s['code'], $now) : null;
        [$word, $tone, $say] = match (true) {
            $shown !== null             => ['Live on the site', 'ok', 'Travellers can see it.'],
            $s['status'] === 'live'     => ['Not showing yet', 'wait', 'It is ready, but it shows on the site only when at least one room is live with a live price, and our visit was in the last ' . UR_STAY_BADGE_MONTHS . ' months.'],
            $s['status'] === 'paused'   => ['Paused', 'off', 'It is not on the site now.'],
            $s['verified_on'] !== null  => ['Visited', 'wait', 'We visited on ' . ur_partner_day($s['verified_on']) . '. We are preparing the listing with our photos.'],
            (bool) $rooms               => ['Waiting for our visit', 'wait', 'Your stay appears on the site only after someone from our team has visited it.'],
            default                     => ['Being set up', 'wait', 'Add your rooms and the price you want for each. Then we plan a visit.'],
        };
?>
<section class="pt-block" aria-labelledby="stay-<?= $sid ?>-h">
  <h2 class="pt-h2" id="stay-<?= $sid ?>-h">Stay <?= e($s['code']) ?> <?= ur_partner_chip($word, $tone) ?></h2>
  <p><?= e($say) ?><?php if ($shown): ?> <a href="/stays/<?= e($shown['slug']) ?>/">See its page on the site</a><?php endif; ?></p>
<?php if ($s['public_title'] !== ''): ?>
  <p class="ur-muted">On the site it is called “<?= e($s['public_title']) ?>”<?= $s['area_label'] !== '' ? ', in ' . e($s['area_label']) : '' ?>. Your property’s name and address are not shown.</p>
<?php endif; ?>

  <h3 class="pt-h3">Rooms</h3>
<?php if (!$rooms): ?>
  <p>No rooms yet. <a href="/partner/rooms/<?= e($q) ?>">Add a room or a dorm</a></p>
<?php else:
        $rows = [];
        foreach ($rooms as $r) {
            $price = ur_stay_night_price($live[(int) $r['id']] ?? [], $weekday);
            $wknd  = ur_stay_night_price($live[(int) $r['id']] ?? [], $friday);
            $rows[] = [
                e($r['name']),
                ['proposed' => ur_partner_chip('Waiting for our check', 'wait'), 'live' => ur_partner_chip('Live', 'ok'), 'off' => ur_partner_chip('Switched off', 'off')][$r['status']],
                $price === null ? 'No live price yet' : e(ur_stay_money($price)) . ' a night'
                    . ($wknd !== null && $wknd !== $price ? '<br>' . e(ur_stay_money($wknd)) . ' on Friday and Saturday nights' : ''),
            ];
        }
        ur_partner_table('Rooms of stay ' . $s['code'], ['Room', 'State', 'Travellers pay now'], $rows);
?>
  <p><a href="/partner/rooms/<?= e($q) ?>">Rooms</a> · <a href="/partner/rates/<?= e($q) ?>">Prices</a> · <a href="/partner/dates/<?= e($q) ?>">Sold-out dates</a></p>
<?php endif; ?>

<?php if ($wait): ?>
  <h3 class="pt-h3">Prices waiting to go live</h3>
  <ul class="pt-list">
<?php foreach ($wait as $r): ?>
    <li><strong><?= e($r['room']) ?></strong>: travellers pay <?= e(ur_stay_money((int) $r['sell_paise'])) ?> a night from <?= e(ur_partner_day($r['valid_from'])) ?>. It goes live by itself on <strong><?= e(ur_partner_when($r['auto_live_at'])) ?></strong> unless we change or decline it.</li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>
<?php endforeach; endif;
ur_partner_page_end();
