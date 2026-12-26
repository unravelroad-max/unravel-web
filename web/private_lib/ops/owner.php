<?php
/* /ops/owner/?id=: what one owner gave at sign-up, our own notes, and approve / suspend. */
$id = (int) ($_GET['id'] ?? 0);
$q  = $pdo->prepare("SELECT * FROM vendors WHERE id = ? AND account_status <> 'none'");
$q->execute([$id]);
$v = $q->fetch();
if (!$v) {
    ur_not_found();
}

$err = null;
if ($post) {
    $do  = $_POST['do'] ?? '';
    $err = ur_ops_try($pdo, function () use ($pdo, $cfg, $id, $now, $do): ?string {
        if ($do === 'save') {
            $problem  = null;
            $flags    = ur_ops_text('red_flags', 'Red flags', 300, $problem);
            $notes    = ur_ops_text('notes', 'Notes', 1000, $problem, true);
            $pipeline = $_POST['pipeline'] ?? '';
            if (!in_array($pipeline, UR_OPS_PIPELINE, true)) {
                $problem ??= 'Choose a pipeline stage from the list.';
            }
            if ($problem) {
                return $problem;
            }
            $pdo->prepare('UPDATE vendors SET pipeline = ?, red_flags = ?, notes = ? WHERE id = ?')
                ->execute([$pipeline, $flags !== '' ? $flags : null, $notes !== '' ? $notes : null, $id]);
            ur_ops_go('owner', ['id' => $id], 'Saved.');
        }
        if ($do === 'approve') {
            if ($why = ur_ops_owner_approve($pdo, $id, $now)) {
                return $why;
            }
            $sent = ur_ops_mail_owner($pdo, $cfg, $id, 'Your Unraveled Road partner account is approved',
                'Your partner account is approved. You can now add your rooms and the price you want for each.',
                'Log in at ' . UR_ORIGIN . '/partner/ to start.');
            ur_ops_go('owner', ['id' => $id], 'Approved, and a draft stay is ready to fill in.' . ur_ops_mailed($sent));
        }
        if ($do === 'suspend') {
            $pdo->beginTransaction();
            $u = $pdo->prepare("UPDATE vendors SET account_status = 'suspended' WHERE id = ? AND account_status = 'approved'");
            $u->execute([$id]);
            if ($u->rowCount() !== 1) {
                $pdo->rollBack();
                return 'Only an approved account can be suspended.';
            }
            $s = $pdo->prepare("UPDATE stays SET status = 'paused' WHERE vendor_id = ? AND status = 'live'");
            $s->execute([$id]);
            $paused = $s->rowCount();
            $pdo->commit();
            $sent = ur_ops_mail_owner($pdo, $cfg, $id, 'Your Unraveled Road partner account is on hold',
                'Your partner account is on hold, and your stays are not shown on our site for now.',
                'Reply to this email or message us on WhatsApp ' . UR_WA_DISPLAY . ' and we will sort it out.');
            ur_ops_go('owner', ['id' => $id], 'Suspended. Stays taken off the site: ' . $paused . '.' . ur_ops_mailed($sent));
        }
        if ($do === 'unsuspend') {
            $u = $pdo->prepare("UPDATE vendors SET account_status = 'approved' WHERE id = ? AND account_status = 'suspended'");
            $u->execute([$id]);
            if ($u->rowCount() !== 1) {
                return 'This account is not suspended.';
            }
            ur_ops_go('owner', ['id' => $id], 'The account is approved again. Its stays are still paused: set each one live yourself. The owner was not emailed.');
        }
        return 'That is not something this page can do.';
    });
    http_response_code(422);
}

$q = $pdo->prepare('SELECT email, email_verified_at, last_login_at, created_at FROM vendor_users WHERE vendor_id = ? ORDER BY id');
$q->execute([$id]);
$logins    = $q->fetchAll();
$confirmed = (bool) array_filter($logins, fn($u) => $u['email_verified_at'] !== null);
$q = $pdo->prepare('SELECT id, code, public_title, status FROM stays WHERE vendor_id = ? ORDER BY id');
$q->execute([$id]);
$stays = $q->fetchAll();
$old   = fn(string $k) => $post && is_string($_POST[$k] ?? null) && ($_POST['do'] ?? '') === 'save' ? $_POST[$k] : (string) $v[$k];

ur_ops_start($v['name'], $err);
?>
<p><span class="ur-badge<?= $v['account_status'] === 'approved' ? '' : ' ur-badge--soon' ?>"><?= e(UR_OPS_ACCOUNT[$v['account_status']]) ?></span>
   <span class="ur-badge<?= $confirmed ? '' : ' ur-badge--soon' ?>"><?= $confirmed ? 'Email confirmed' : 'Email not confirmed yet' ?></span></p>

<section aria-labelledby="o-act" class="ur-panel ops-block">
  <h2 id="o-act">Decision</h2>
<?php if ($v['account_status'] === 'pending'): ?>
<?php   if ($confirmed): ?>
  <p>Approving lets this owner add rooms and prices, creates one draft stay for them, and emails them.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--primary" name="do" value="approve">Approve this owner</button></form>
<?php   else: ?>
  <p>This owner has not confirmed their email yet. The account can be approved after they open the link we sent them.</p>
<?php   endif; ?>
<?php elseif ($v['account_status'] === 'approved'): ?>
  <p>Suspending takes every live stay of this owner off the site and emails them.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--ghost" name="do" value="suspend" data-confirm="Suspend this owner and take their stays off the site?">Suspend this owner</button></form>
<?php else: ?>
  <p>The account is suspended. Lifting it lets the owner log in again; their stays stay paused until you set each one live.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--secondary" name="do" value="unsuspend">Lift the suspension</button></form>
<?php endif; ?>
</section>

<section aria-labelledby="o-given">
  <h2 id="o-given">What the owner gave at sign-up</h2>
  <dl class="ops-facts">
<?php foreach ([
    'Property or business' => $v['name'], 'Kind' => UR_STAY_KINDS[$v['kind']] ?? $v['kind'], 'Owner or contact' => $v['contact_name'],
    'WhatsApp' => $v['whatsapp'], 'Email' => $v['email'], 'Address' => $v['address_line'], 'Town' => $v['town'], 'District' => $v['district'],
    'State' => $v['state'], 'PIN' => $v['pincode'], 'Region' => $v['region'], 'Rooms or beds' => $v['rooms_count'] === null ? null : (string) $v['rooms_count'],
    'GST number' => $v['gstin'], 'Registration number' => $v['reg_number'],
    'Partner terms' => $v['terms_accepted_at'] ? 'Version ' . $v['terms_version'] . ', accepted ' . ur_ops_when($v['terms_accepted_at']) : null,
    'Signed up' => ur_ops_when($v['created_at']),
] as $label => $value): ?>
    <div><dt><?= e($label) ?></dt><dd><?= (string) $value !== '' ? e((string) $value) : '<span class="ur-muted">not given</span>' ?></dd></div>
<?php endforeach; ?>
  </dl>
  <h3>Login</h3>
<?php if (!$logins): ?>
  <p class="ur-muted">This owner has no login.</p>
<?php else: ?>
  <ul class="ops-list">
<?php foreach ($logins as $u): ?>
    <li>
      <span><?= e($u['email']) ?></span>
      <span><?= $u['email_verified_at'] ? 'confirmed ' . e(ur_ops_when($u['email_verified_at'])) : 'not confirmed yet' ?> · <?= $u['last_login_at'] ? 'last login ' . e(ur_ops_when($u['last_login_at'])) : 'never logged in' ?></span>
    </li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>

<section aria-labelledby="o-stays">
  <h2 id="o-stays">Stays</h2>
<?php if (!$stays): ?>
  <p class="ur-muted">None yet. One draft stay is created when the owner is approved.</p>
<?php else: ?>
  <ul class="ops-list">
<?php foreach ($stays as $s): ?>
    <li><a href="/ops/stay/?id=<?= (int) $s['id'] ?>"><?= e($s['code']) ?><?= $s['public_title'] !== '' ? ' · ' . e($s['public_title']) : '' ?></a> <span class="ur-badge"><?= e(ucfirst($s['status'])) ?></span></li>
<?php endforeach; ?>
  </ul>
<?php endif; ?>
</section>

<section aria-labelledby="o-ours">
  <h2 id="o-ours">Our own notes <span class="ur-opt">(the owner never sees these)</span></h2>
  <form class="ops-form" method="post" action="/ops/owner/?id=<?= $id ?>">
    <?= ur_ops_csrf() ?>
    <?= ur_ops_field('o-pipeline', 'Pipeline stage', 'pipeline', $old('pipeline'), ['type' => 'select', 'options' => array_combine(UR_OPS_PIPELINE, array_map(fn($p) => ucfirst(str_replace('_', ' ', $p)), UR_OPS_PIPELINE))]) ?>
    <?= ur_ops_field('o-flags', 'Red flags', 'red_flags', $old('red_flags'), ['max' => 300]) ?>
    <?= ur_ops_field('o-notes', 'Notes', 'notes', $old('notes'), ['type' => 'textarea', 'max' => 1000]) ?>
    <p><button class="ur-btn ur-btn--secondary" name="do" value="save">Save notes</button></p>
  </form>
</section>
<?php
ur_ops_end();
