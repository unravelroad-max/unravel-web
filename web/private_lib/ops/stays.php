<?php
/* /ops/stays/: every stay, with the name the public never sees beside the title it does. Reads only. */
$rows = $pdo->query(
    "SELECT s.id, s.code, s.kind, s.public_title, s.region, s.status, s.verified_on, p.property_name
       FROM stays s LEFT JOIN stay_private p ON p.stay_id = s.id
      ORDER BY FIELD(s.status, 'draft', 'paused', 'live'), s.id DESC"
)->fetchAll();

ur_ops_start('Stays');
if (!$rows): ?>
<p class="ur-muted">No stay yet. A draft stay is created when an owner is approved.</p>
<?php else: ?>
<ul class="ops-list">
<?php foreach ($rows as $s): ?>
  <li>
    <a href="/ops/stay/?id=<?= (int) $s['id'] ?>"><?= e($s['code']) ?> · <?= $s['public_title'] !== '' ? e($s['public_title']) : 'no public title yet' ?></a>
    <span>hidden name: <?= e($s['property_name'] ?? '') ?> · <?= e(UR_STAY_KINDS[$s['kind']]) ?><?= $s['region'] !== '' ? ', ' . e($s['region']) : '' ?> · <?= $s['verified_on'] ? 'visited ' . e(ur_ops_date($s['verified_on'])) : 'not visited' ?></span>
    <span class="ur-badge<?= $s['status'] === 'live' ? '' : ' ur-badge--soon' ?>"><?= e(ucfirst($s['status'])) ?></span>
  </li>
<?php endforeach; ?>
</ul>
<?php endif;
ur_ops_end();
