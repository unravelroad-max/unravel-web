<?php
/* /ops/prices/: price proposals. Approve, approve with another traveller price, decline, take down.
   A proposal nobody decides goes live by itself at auto_live_at (stays.php); it stays listed here, marked. */

/** One decision on one price, chosen by the posted "do". Success goes to the page again. */
function ur_ops_price_change(PDO $pdo, array $cfg, string $now): ?string
{
    $q = $pdo->prepare(
        'SELECT r.*, m.name AS room, s.code, s.vendor_id FROM stay_rates r
           JOIN stay_rooms m ON m.id = r.room_id JOIN stays s ON s.id = m.stay_id WHERE r.id = ?'
    );
    $q->execute([(int) ($_POST['rate'] ?? 0)]);
    $r = $q->fetch();
    if (!$r) {
        return 'That price no longer exists.';
    }
    $do    = $_POST['do'] ?? '';
    $what  = $r['code'] . ', “' . $r['room'] . '” from ' . ur_ops_date($r['valid_from']);
    $gets  = 'you receive ' . ur_stay_money((int) $r['net_paise']) . ' a night'
        . ($r['weekend_net_paise'] !== null ? ' (' . ur_stay_money((int) $r['weekend_net_paise']) . ' on Friday and Saturday nights)' : '');
    $close = 'Questions? Reply to this email or message us on WhatsApp ' . UR_WA_DISPLAY . '.';
    $pays  = fn(int $sell, ?int $weekend): string => 'travellers pay ' . ur_stay_money($sell) . ' a night'
        . ($weekend !== null ? ' (' . ur_stay_money($weekend) . ' on Friday and Saturday nights)' : '');
    $done  = function (string $say, string $subject, string $line1, string $line2) use ($pdo, $cfg, $r): never {
        ur_ops_go('prices', [], $say . ur_ops_mailed(ur_ops_mail_owner($pdo, $cfg, (int) $r['vendor_id'], $subject, $line1, $line2)));
    };
    // Each decision names the status it expects, so two clicks or two tabs cannot both win.
    $set = function (string $sql, array $args) use ($pdo): bool {
        $u = $pdo->prepare($sql);
        $u->execute($args);
        return $u->rowCount() === 1;
    };

    if ($do === 'approve') {
        if (!$set("UPDATE stay_rates SET status = 'approved', decided_at = ? WHERE id = ? AND status = 'pending'", [$now, $r['id']])) {
            return $what . ': this proposal was already decided.';
        }
        $done('Approved: ' . $what . '.', 'Your price for ' . $r['code'] . ' is approved',
            'Your price for “' . $r['room'] . '” from ' . ur_ops_date($r['valid_from']) . ' is approved: ' . $gets . ', and '
            . $pays((int) $r['sell_paise'], $r['weekend_sell_paise'] === null ? null : (int) $r['weekend_sell_paise']) . '.', $close);
    }

    if ($do === 'change') {
        $rupees = function (string $key): ?int { // whole rupees typed by the founder, as paise
            $v = str_replace(',', '', ur_lead_text($_POST, $key));
            return preg_match('/^\d{1,6}$/', $v) ? (int) $v * 100 : null;
        };
        $sell    = $rupees('sell');
        $weekend = $r['weekend_net_paise'] !== null ? $rupees('weekend_sell') : null;
        if ($sell === null || ($r['weekend_net_paise'] !== null && $weekend === null)) {
            return $what . ': enter the traveller price in whole rupees' . ($r['weekend_net_paise'] !== null ? ', for weekdays and for the weekend' : '') . '.';
        }
        $problem = ur_ops_price_problem('weekday', $sell, (int) $r['net_paise'], (int) $r['regular_paise'])
            ?? ($weekend !== null ? ur_ops_price_problem('weekend', $weekend, (int) $r['weekend_net_paise'], (int) $r['weekend_regular_paise']) : null);
        if ($problem) {
            return $what . ': ' . $problem;
        }
        if (!$set("UPDATE stay_rates SET sell_paise = ?, weekend_sell_paise = ?, status = 'approved', decided_at = ? WHERE id = ? AND status = 'pending'", [$sell, $weekend, $now, $r['id']])) {
            return $what . ': this proposal was already decided.';
        }
        $done('Approved with your price: ' . $what . '.', 'Your price for ' . $r['code'] . ' is approved',
            'Your price for “' . $r['room'] . '” from ' . ur_ops_date($r['valid_from']) . ' is approved: ' . $gets
            . '. We set the price for travellers ourselves: ' . $pays($sell, $weekend) . '.', $close);
    }

    if ($do === 'decline') {
        $problem = null;
        $why     = ur_ops_text('reason', 'The sentence for the owner', 300, $problem);
        if ($problem) {
            return $what . ': ' . $problem;
        }
        $why = $why !== '' ? ' ' . rtrim($why, '.') . '.' : '';
        if ($r['status'] === 'approved') { // taking a live price down
            if (!$set("UPDATE stay_rates SET status = 'declined', decided_at = ? WHERE id = ? AND status = 'approved'", [$now, $r['id']])) {
                return $what . ': this price was already taken down.';
            }
            $done('Taken down: ' . $what . '. The price before it applies again, if there is one.', 'Your price for ' . $r['code'] . ' is no longer in use',
                'We have stopped using your price for “' . $r['room'] . '” from ' . ur_ops_date($r['valid_from']) . '.' . $why,
                'You can propose a new price at ' . UR_ORIGIN . '/partner/. ' . $close);
        }
        if (!$set("UPDATE stay_rates SET status = 'declined', decided_at = ? WHERE id = ? AND status = 'pending'", [$now, $r['id']])) {
            return $what . ': this proposal was already decided.';
        }
        $done('Declined: ' . $what . '.', 'Your price for ' . $r['code'] . ' was not accepted',
            'We have not accepted your price for “' . $r['room'] . '” from ' . ur_ops_date($r['valid_from']) . '.' . $why,
            'You can propose a new price at ' . UR_ORIGIN . '/partner/. ' . $close);
    }

    return 'That is not something this page can do.';
}

$err = null;
if ($post) {
    $err = ur_ops_try($pdo, fn() => ur_ops_price_change($pdo, $cfg, $now));
    http_response_code(422);
}

$select = 'SELECT r.*, m.name AS room, m.public_name, m.unit, s.id AS stay_id, s.code FROM stay_rates r
             JOIN stay_rooms m ON m.id = r.room_id JOIN stays s ON s.id = m.stay_id ';
$pending = $pdo->query($select . "WHERE r.status = 'pending' ORDER BY r.auto_live_at, r.id")->fetchAll();
$gone    = array_values(array_filter($pending, fn($r) => $r['auto_live_at'] <= $now));  // went live with nobody deciding
$waiting = array_values(array_filter($pending, fn($r) => $r['auto_live_at'] > $now));
// shortcut: the newest 200 approved prices; add paging when there are more rooms than that
$approved = $pdo->query($select . "WHERE r.status = 'approved' ORDER BY r.decided_at DESC, r.id DESC LIMIT 200")->fetchAll();
$did      = $err !== null ? (int) ($_POST['rate'] ?? 0) : 0; // the card whose form was refused keeps what was typed

/** One price as a card: the figures, then the buttons that fit its state ('gone', 'waiting' or 'approved'). */
$card = function (array $r, string $state) use ($now, $did): void {
    $id      = (int) $r['id'];
    $share   = fn(int $sell, int $net): string => ur_stay_money($sell - $net) . ' (' . round(($sell - $net) * 100 / $sell, 1) . '%)';
    $weekend = $r['weekend_net_paise'] !== null;
    $typed   = fn(string $k, int $paise): string => $did === $id && is_string($_POST[$k] ?? null) ? $_POST[$k] : (string) intdiv($paise, 100);
    $open    = fn(string $do): string => $did === $id && ($_POST['do'] ?? '') === $do ? ' open' : '';
    $left    = strtotime($r['auto_live_at']) - strtotime($now);
    ?>
  <article class="ur-panel ops-block" id="rate-<?= $id ?>">
    <h3><a href="/ops/stay/?id=<?= (int) $r['stay_id'] ?>"><?= e($r['code']) ?></a> · <?= $r['public_name'] ? e($r['public_name']) : 'no public name yet' ?> <span class="ur-opt">(the owner calls it “<?= e($r['room']) ?>”)</span></h3>
    <p><span class="ur-badge<?= $state === 'gone' ? ' ur-badge--soon' : '' ?>"><?= [
        'gone'     => 'ALREADY LIVE: went live by itself ' . e(ur_ops_span(-$left)) . ' ago',
        'waiting'  => 'Goes live by itself in ' . e(ur_ops_span($left)) . ' (' . e(ur_ops_when($r['auto_live_at'])) . ')',
        'approved' => 'Approved ' . e(ur_ops_when($r['decided_at'])),
    ][$state] ?></span></p>
    <dl class="ops-facts">
      <div><dt>Starts</dt><dd><?= e(ur_ops_date($r['valid_from'])) ?></dd></div>
      <div><dt>Owner’s regular price</dt><dd><?= e(ur_stay_money((int) $r['regular_paise'])) ?></dd></div>
      <div><dt>Owner receives</dt><dd><?= e(ur_stay_money((int) $r['net_paise'])) ?></dd></div>
      <div><dt>Traveller pays</dt><dd><?= e(ur_stay_money((int) $r['sell_paise'])) ?></dd></div>
      <div><dt>Our share</dt><dd><?= e($share((int) $r['sell_paise'], (int) $r['net_paise'])) ?></dd></div>
<?php if ($weekend): ?>
      <div><dt>Weekend: regular</dt><dd><?= e(ur_stay_money((int) $r['weekend_regular_paise'])) ?></dd></div>
      <div><dt>Weekend: owner receives</dt><dd><?= e(ur_stay_money((int) $r['weekend_net_paise'])) ?></dd></div>
      <div><dt>Weekend: traveller pays</dt><dd><?= e(ur_stay_money((int) $r['weekend_sell_paise'])) ?></dd></div>
      <div><dt>Weekend: our share</dt><dd><?= e($share((int) $r['weekend_sell_paise'], (int) $r['weekend_net_paise'])) ?></dd></div>
<?php endif; ?>
      <div><dt>Proposed</dt><dd><?= e(ur_ops_when($r['created_at'])) ?></dd></div>
      <div><dt>Per</dt><dd><?= $r['unit'] === 'bed_night' ? 'bed, per night' : 'room, per night' ?></dd></div>
    </dl>
<?php if ($state !== 'approved'): ?>
    <form method="post" action="/ops/prices/"><?= ur_ops_csrf() ?><input type="hidden" name="rate" value="<?= $id ?>">
      <button class="ur-btn ur-btn--primary" name="do" value="approve">Approve as it is</button></form>
    <details<?= $open('change') ?>>
      <summary>Approve with a different traveller price</summary>
      <form class="ops-form" method="post" action="/ops/prices/"><?= ur_ops_csrf() ?><input type="hidden" name="rate" value="<?= $id ?>">
        <div class="ops-grid">
          <?= ur_ops_field("c$id-sell", 'Traveller pays, ₹ a night', 'sell', $typed('sell', (int) $r['sell_paise']), ['attrs' => 'inputmode="numeric"', 'max' => 7,
              'hint' => 'From ' . ur_stay_money(intdiv((int) $r['net_paise'] * 100 + 91, 92)) . ' (our 8%) to ' . ur_stay_money((int) $r['regular_paise']) . ' (the owner’s regular price).']) ?>
<?php if ($weekend): ?>
          <?= ur_ops_field("c$id-wsell", 'Friday and Saturday nights, ₹', 'weekend_sell', $typed('weekend_sell', (int) $r['weekend_sell_paise']), ['attrs' => 'inputmode="numeric"', 'max' => 7,
              'hint' => 'From ' . ur_stay_money(intdiv((int) $r['weekend_net_paise'] * 100 + 91, 92)) . ' to ' . ur_stay_money((int) $r['weekend_regular_paise']) . '.']) ?>
<?php endif; ?>
        </div>
        <p><button class="ur-btn ur-btn--secondary" name="do" value="change">Approve with this price</button></p>
      </form>
    </details>
<?php endif; ?>
    <details<?= $open('decline') ?>>
      <summary><?= $state === 'approved' ? 'Take this price down' : ($state === 'gone' ? 'Decline (takes it off the site)' : 'Decline') ?></summary>
      <form class="ops-form" method="post" action="/ops/prices/"><?= ur_ops_csrf() ?><input type="hidden" name="rate" value="<?= $id ?>">
        <?= ur_ops_field("d$id-why", 'A sentence for the owner (optional, goes in the email)', 'reason', $did === $id && is_string($_POST['reason'] ?? null) ? $_POST['reason'] : '', ['max' => 300]) ?>
        <p><button class="ur-btn ur-btn--ghost" name="do" value="decline"<?= $state === 'waiting' ? '' : ' data-confirm="Take this price off the site?"' ?>><?= $state === 'approved' ? 'Take down' : 'Decline' ?></button></p>
      </form>
    </details>
  </article>
<?php
};

ur_ops_start('Prices', $err);
?>
<p class="ur-hint">The owner proposes what they receive. The traveller’s price is that ÷ 0.90, rounded up to ₹50. A proposal nobody decides goes live by itself after <?= UR_STAY_AUTO_LIVE_HOURS ?> hours.</p>

<section aria-labelledby="pr-gone">
  <h2 id="pr-gone">Went live by themselves, not reviewed <span class="ops-count"><?= count($gone) ?></span></h2>
<?php if (!$gone): ?>
  <p class="ur-muted">None.</p>
<?php endif; foreach ($gone as $r) { $card($r, 'gone'); } ?>
</section>

<section aria-labelledby="pr-wait">
  <h2 id="pr-wait">Waiting <span class="ops-count"><?= count($waiting) ?></span></h2>
<?php if (!$waiting): ?>
  <p class="ur-muted">No proposal is waiting.</p>
<?php endif; foreach ($waiting as $r) { $card($r, 'waiting'); } ?>
</section>

<section aria-labelledby="pr-live">
  <h2 id="pr-live">Approved prices <span class="ops-count"><?= count($approved) ?></span></h2>
<?php if (!$approved): ?>
  <p class="ur-muted">None yet.</p>
<?php endif; foreach ($approved as $r) { $card($r, 'approved'); } ?>
</section>
<?php
ur_ops_end();
