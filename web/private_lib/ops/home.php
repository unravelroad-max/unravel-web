<?php
/* /ops/: the work list, most urgent first. Reads only. */
$today = substr($now, 0, 10);

$owners = $pdo->query(
    "SELECT v.id, v.name, v.kind, v.region, v.created_at,
            (SELECT COUNT(*) FROM vendor_users u WHERE u.vendor_id = v.id AND u.email_verified_at IS NOT NULL) AS confirmed
       FROM vendors v WHERE v.account_status = 'pending' ORDER BY v.created_at, v.id"
)->fetchAll();

$prices = $pdo->query(
    "SELECT r.id, r.auto_live_at, r.net_paise, r.sell_paise, m.name AS room, s.code
       FROM stay_rates r JOIN stay_rooms m ON m.id = r.room_id JOIN stays s ON s.id = m.stay_id
      WHERE r.status = 'pending' ORDER BY r.auto_live_at, r.id"
)->fetchAll();

$notLive = $pdo->query("SELECT * FROM stays WHERE status <> 'live' ORDER BY (status = 'paused') DESC, id")->fetchAll();

// A visit counts for UR_STAY_BADGE_MONTHS months. Show the ones that stop counting within UR_OPS_VISIT_WARN days, or have.
$q = $pdo->prepare("SELECT id, code, public_title, status, verified_on FROM stays WHERE status IN ('live', 'paused') AND verified_on < ? ORDER BY verified_on, id");
$q->execute([date('Y-m-d', strtotime($today . ' +' . UR_OPS_VISIT_WARN . ' days -' . UR_STAY_BADGE_MONTHS . ' months'))]);
$visits = $q->fetchAll();
$since  = date('Y-m-d', strtotime($today . ' -' . UR_STAY_BADGE_MONTHS . ' months'));

ur_ops_start('Work list');
?>
<section aria-labelledby="w-owners">
  <h2 id="w-owners">Owners waiting for approval <span class="ops-count"><?= count($owners) ?></span></h2>
<?php if (!$owners): ?>
  <p class="ur-muted">Nobody is waiting.</p>
<?php else: ?>
  <ul class="ops-list">
<?php foreach ($owners as $o): ?>
    <li>
      <a href="/ops/owner/?id=<?= (int) $o['id'] ?>"><?= e($o['name']) ?></a>
      <span><?= e(UR_STAY_KINDS[$o['kind']] ?? $o['kind']) ?>, <?= e($o['region']) ?> · signed up <?= e(ur_ops_date($o['created_at'])) ?></span>
      <span class="ur-badge<?= $o['confirmed'] ? '' : ' ur-badge--soon' ?>"><?= $o['confirmed'] ? 'Email confirmed' : 'Email not confirmed yet' ?></span>
    </li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>

<section aria-labelledby="w-prices">
  <h2 id="w-prices">Price proposals waiting <span class="ops-count"><?= count($prices) ?></span></h2>
<?php if (!$prices): ?>
  <p class="ur-muted">No proposal is waiting.</p>
<?php else: ?>
  <ul class="ops-list">
<?php foreach ($prices as $r): $left = strtotime($r['auto_live_at']) - strtotime($now); ?>
    <li>
      <a href="/ops/prices/#rate-<?= (int) $r['id'] ?>"><?= e($r['code']) ?> · <?= e($r['room']) ?></a>
      <span>owner <?= e(ur_stay_money((int) $r['net_paise'])) ?> → traveller <?= e(ur_stay_money((int) $r['sell_paise'])) ?></span>
<?php if ($left <= 0): ?>
      <span class="ur-badge ur-badge--soon">Already live by itself, <?= e(ur_ops_span(-$left)) ?> ago</span>
<?php else: ?>
      <span class="ur-badge">Goes live by itself in <?= e(ur_ops_span($left)) ?></span>
<?php endif; ?>
    </li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>

<section aria-labelledby="w-stays">
  <h2 id="w-stays">Stays not live <span class="ops-count"><?= count($notLive) ?></span></h2>
<?php if (!$notLive): ?>
  <p class="ur-muted">Every stay is live.</p>
<?php else: ?>
  <ul class="ops-list">
<?php foreach ($notLive as $s): $miss = ur_ops_stay_missing($pdo, $s, $now); ?>
    <li>
      <a href="/ops/stay/?id=<?= (int) $s['id'] ?>"><?= e($s['code']) ?><?= $s['public_title'] !== '' ? ' · ' . e($s['public_title']) : '' ?></a>
      <span class="ur-badge"><?= $s['status'] === 'paused' ? 'Paused' : 'Draft' ?></span>
      <span class="ops-wide"><?= $miss ? e(implode(' ', $miss)) : 'Nothing is missing: it can be set live.' ?></span>
    </li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>

<section aria-labelledby="w-visits">
  <h2 id="w-visits">Visits that stop counting <span class="ops-count"><?= count($visits) ?></span></h2>
  <p class="ur-hint">A stay leaves the site <?= UR_STAY_BADGE_MONTHS ?> months after its last visit. Listed <?= UR_OPS_VISIT_WARN ?> days before that.</p>
<?php if (!$visits): ?>
  <p class="ur-muted">No visit is close to its end.</p>
<?php else: ?>
  <ul class="ops-list">
<?php foreach ($visits as $s):
    $until = date('Y-m-d', strtotime($s['verified_on'] . ' +' . UR_STAY_BADGE_MONTHS . ' months'));
    $gone  = $s['verified_on'] < $since; ?>
    <li>
      <a href="/ops/stay/?id=<?= (int) $s['id'] ?>#visit"><?= e($s['code']) ?><?= $s['public_title'] !== '' ? ' · ' . e($s['public_title']) : '' ?></a>
      <span>visited <?= e(ur_ops_date($s['verified_on'])) ?><?= $s['status'] === 'paused' ? ' · paused' : '' ?></span>
<?php if ($gone): ?>
      <span class="ur-badge ur-badge--soon">Expired: no longer on the site</span>
<?php else: ?>
      <span class="ur-badge">Counts until <?= e(ur_ops_date($until)) ?> (<?= e(ur_ops_span(strtotime($until) - strtotime($today))) ?> left)</span>
<?php endif; ?>
    </li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>
<?php
ur_ops_end();
