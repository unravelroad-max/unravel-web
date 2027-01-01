<?php
/* /ops/stays/: every stay, with the name the public never sees beside the title it does. Reads only. */
$rows = $pdo->query(
    "SELECT s.id, s.code, s.kind, s.public_title, s.region, s.status, s.verified_on, p.property_name
       FROM stays s LEFT JOIN stay_private p ON p.stay_id = s.id
      ORDER BY FIELD(s.status, 'draft', 'paused', 'live'), s.id DESC"
)->fetchAll();

ur_ops_start('Stays', null, '', 'The hidden name is for us only. Travellers see the public title.');
if (!$rows): ?>
<div class="dash-empty"><p><strong>No stay yet.</strong></p><p>A draft stay is created when an owner is approved.</p></div>
<?php else:
    ur_ops_table('Stays', ['Stay', 'State', 'Hidden name', 'Kind and region', 'Last visit', 'Rooms'], array_map(fn($s) => [
        '<a href="/ops/stay/?id=' . (int) $s['id'] . '">' . e($s['code']) . ' · ' . ($s['public_title'] !== '' ? e($s['public_title']) : 'no public title yet') . '</a>',
        ur_ops_badge(ucfirst($s['status']), $s['status'] !== 'live'),
        e($s['property_name'] ?? ''),
        e(UR_STAY_KINDS[$s['kind']]) . ($s['region'] !== '' ? '<br><span class="ur-muted">' . e($s['region']) . '</span>' : ''),
        $s['verified_on'] ? e(ur_ops_date($s['verified_on'])) : '<span class="ur-muted">not visited</span>',
        '<a href="/ops/rooms/?stay=' . (int) $s['id'] . '">See free<span class="ur-vh"> rooms of ' . e($s['code']) . '</span></a>',
    ], $rows));
endif;
ur_ops_end();
