<?php
/* /ops/owners/: everyone who signed up as a partner, those waiting first. Reads only. */
$rows = $pdo->query(
    "SELECT v.id, v.name, v.kind, v.region, v.account_status, v.created_at,
            (SELECT COUNT(*) FROM vendor_users u WHERE u.vendor_id = v.id AND u.email_verified_at IS NOT NULL) AS confirmed,
            (SELECT COUNT(*) FROM stays s WHERE s.vendor_id = v.id) AS stays
       FROM vendors v WHERE v.account_status <> 'none'
      ORDER BY FIELD(v.account_status, 'pending', 'suspended', 'approved'), v.created_at DESC, v.id DESC"
)->fetchAll();

ur_ops_start('Owners');
if (!$rows): ?>
<p class="ur-muted">No owner has signed up yet.</p>
<?php else: ?>
<ul class="ops-list">
<?php foreach ($rows as $o): ?>
  <li>
    <a href="/ops/owner/?id=<?= (int) $o['id'] ?>"><?= e($o['name']) ?></a>
    <span><?= e(UR_STAY_KINDS[$o['kind']] ?? $o['kind']) ?>, <?= e($o['region']) ?> · signed up <?= e(ur_ops_date($o['created_at'])) ?> · <?= (int) $o['stays'] ?> <?= (int) $o['stays'] === 1 ? 'stay' : 'stays' ?></span>
    <span class="ur-badge<?= $o['account_status'] === 'approved' ? '' : ' ur-badge--soon' ?>"><?= e(UR_OPS_ACCOUNT[$o['account_status']]) ?><?= $o['confirmed'] ? '' : ' · email not confirmed' ?></span>
  </li>
<?php endforeach; ?>
</ul>
<?php endif;
ur_ops_end();
