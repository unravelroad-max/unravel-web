<?php
/* /ops/owners/: every hotel we know, by stage, with a search. Reads only: /ops/add/ adds one. */
$stages = [
    'pending'   => ['Waiting for approval', "v.account_status = 'pending'"],
    'invited'   => ['Invited', "v.account_status = 'none' AND v.invite_token_hash IS NOT NULL"],
    'none'      => ['Not invited', "v.account_status = 'none' AND v.invite_token_hash IS NULL"],
    'approved'  => ['Approved', "v.account_status = 'approved'"],
    'suspended' => ['Suspended', "v.account_status = 'suspended'"],
    'declined'  => ['Declined', "v.account_status = 'declined'"],
];
$kinds  = "(v.account_status <> 'none' OR v.kind IN ('" . implode("','", array_keys(UR_STAY_KINDS)) . "'))"; // the table also holds our cabs and guides
$counts = $pdo->query('SELECT ' . implode(', ', array_map(fn($k) => 'COALESCE(SUM(' . $stages[$k][1] . "), 0) AS `$k`", array_keys($stages))) . " FROM vendors v WHERE $kinds")->fetch();
$stage  = is_string($_GET['stage'] ?? null) && isset($stages[$_GET['stage']]) ? $_GET['stage'] : '';
$find   = ur_lead_text($_GET, 'q');
$where  = [$kinds];
$args   = [];
if ($stage !== '') {
    $where[] = $stages[$stage][1];
}
if ($find !== '') {
    $where[] = "CONCAT_WS(' ', v.name, v.town, v.state, v.contact_name, v.whatsapp, v.email, v.gstin) LIKE ?";
    $args[]  = '%' . addcslashes($find, '%_\\') . '%';
}
// shortcut: the first 200; add paging when there are more hotels than that (the search reaches all of them)
$q = $pdo->prepare(
    "SELECT v.id, v.name, v.kind, v.town, v.region, v.account_status, v.created_at, v.pipeline, v.follow_up_on, v.invite_token_hash, v.invite_expires_at,
            (SELECT COUNT(*) FROM vendor_users u WHERE u.vendor_id = v.id AND u.email_verified_at IS NOT NULL) AS confirmed,
            (SELECT COUNT(*) FROM stays s WHERE s.vendor_id = v.id) AS stays
       FROM vendors v WHERE " . implode(' AND ', $where) . "
      ORDER BY FIELD(v.account_status, 'pending', 'none', 'suspended', 'approved', 'declined'), v.created_at DESC, v.id DESC LIMIT 200"
);
$q->execute($args);
$rows = $q->fetchAll();

ur_ops_start('Vendors', null, '', 'Every hotel we know: found, invited, applied and approved.');
?>
<nav class="ops-stages" aria-label="Stage">
  <a href="/ops/owners/"<?= $stage === '' ? ' aria-current="true"' : '' ?>>All <span class="ops-count"><?= array_sum($counts) ?></span></a>
<?php foreach ($stages as $k => [$label]): ?>
  <a href="/ops/owners/?stage=<?= $k ?>"<?= $stage === $k ? ' aria-current="true"' : '' ?>><?= $label ?> <span class="ops-count"><?= (int) $counts[$k] ?></span></a>
<?php endforeach; ?>
</nav>

<form class="ops-find" method="get" action="/ops/owners/" role="search">
<?php if ($stage !== ''): ?>  <input type="hidden" name="stage" value="<?= $stage ?>">
<?php endif; ?>
  <?= ur_ops_field('v-q', 'Find by name, town, phone, email or GST', 'q', $find, ['type' => 'search', 'max' => 80]) ?>
  <button class="ur-btn ur-btn--secondary">Find</button>
</form>

<?php if (!$rows): ?>
<div class="dash-empty"><p><strong><?= $find !== '' || $stage !== '' ? 'Nothing here matches.' : 'No hotel yet.' ?></strong></p>
  <p><?= $find !== '' || $stage !== '' ? '<a href="/ops/owners/">Show every hotel</a>' : 'Applications from /partners/ appear here. You can also <a href="/ops/add/">add a hotel</a> yourself.' ?></p></div>
<?php else:
    $table = [];
    foreach ($rows as $o) {
        $state = $o['account_status'] === 'none' && $o['invite_token_hash'] ? ($o['invite_expires_at'] > $now ? 'Invited' : 'Invitation expired') : UR_OPS_ACCOUNT[$o['account_status']];
        $table[] = [
            '<a href="/ops/owner/?id=' . (int) $o['id'] . '">' . e($o['name']) . '</a>',
            ur_ops_badge($state, $o['account_status'] !== 'approved') . ($o['confirmed'] || $o['account_status'] !== 'pending' ? '' : ' <span class="ur-muted">email not confirmed</span>'),
            e(UR_STAY_KINDS[$o['kind']] ?? $o['kind']) . '<br><span class="ur-muted">' . e(implode(', ', array_unique(array_filter([$o['town'], $o['region']])))) . '</span>',
            e(ucfirst(str_replace('_', ' ', $o['pipeline']))), (string) (int) $o['stays'],
            $o['follow_up_on'] ? e(ur_ops_date($o['follow_up_on'])) : '<span class="ur-muted">none</span>',
            ($o['account_status'] === 'none' ? 'Added ' : 'Signed up ') . e(ur_ops_date($o['created_at'])),
        ];
    }
    ur_ops_table('Hotels', ['Hotel', 'State', 'Kind and place', 'Stage', 'Stays', 'Follow up', 'Since'], $table);
endif;
ur_ops_end();
