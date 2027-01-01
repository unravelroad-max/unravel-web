<?php
/* /ops/owner/?id=: one hotel. What it gave us, what we verified, the invitation or the decision, its history. */
$id = (int) ($_GET['id'] ?? 0);
$q  = $pdo->prepare('SELECT * FROM vendors WHERE id = ?');
$q->execute([$id]);
$v = $q->fetch();
if (!$v || ($v['account_status'] === 'none' && !isset(UR_STAY_KINDS[$v['kind']]))) { // our cabs and guides live in this table too
    ur_not_found();
}

$err = null;
if ($post) {
    $do  = $_POST['do'] ?? '';
    $err = ur_ops_try($pdo, function () use ($pdo, $cfg, $id, $now, $do, $v): ?string {
        $log = fn(string $note, string $kind = 'system') => ur_vendor_event($pdo, $id, $note, $now, $kind);
        if ($do === 'save') {
            $problem  = null;
            $flags    = ur_ops_text('red_flags', 'Red flags', 300, $problem);
            $notes    = ur_ops_text('notes', 'Notes', 1000, $problem, true);
            $pipeline = $_POST['pipeline'] ?? '';
            if (!in_array($pipeline, UR_OPS_PIPELINE, true)) {
                $problem ??= 'Choose a pipeline stage from the list.';
            }
            $follow = ur_lead_text($_POST, 'follow_up_on');
            if ($follow !== '' && ur_lead_date($follow) === null) {
                $problem ??= 'The follow-up day is not a date.';
            }
            if ($problem) {
                return $problem;
            }
            $pdo->prepare('UPDATE vendors SET pipeline = ?, follow_up_on = ?, red_flags = ?, notes = ? WHERE id = ?')
                ->execute([$pipeline, $follow !== '' ? $follow : null, $flags !== '' ? $flags : null, $notes !== '' ? $notes : null, $id]);
            if ($pipeline !== $v['pipeline']) {
                $log('Stage: ' . str_replace('_', ' ', $v['pipeline']) . ' → ' . str_replace('_', ' ', $pipeline) . '.');
            }
            ur_ops_go('owner', ['id' => $id], 'Saved.');
        }
        if ($do === 'checks') {
            $on  = is_array($_POST['checks'] ?? null) ? $_POST['checks'] : [];
            $on  = array_values(array_filter(array_keys(UR_OPS_CHECKS), fn($k) => in_array($k, $on, true)));
            $was = array_filter(explode(',', $v['checks']));
            $pdo->prepare('UPDATE vendors SET checks = ? WHERE id = ?')->execute([implode(',', $on), $id]);
            foreach (array_diff($on, $was) as $k) {
                $log('Verified: ' . UR_OPS_CHECKS[$k] . '.');
            }
            foreach (array_diff($was, $on) as $k) {
                $log('No longer verified: ' . (UR_OPS_CHECKS[$k] ?? $k) . '.');
            }
            $left = count(UR_OPS_CHECKS) - count($on);
            ur_ops_go('owner', ['id' => $id], $left ? 'Saved. Still to verify: ' . $left . '.' : 'Saved. Everything is verified.');
        }
        if ($do === 'log') {
            $problem = null;
            $note    = ur_ops_text('event_note', 'What happened', 1000, $problem, true);
            $kind    = $_POST['event_kind'] ?? '';
            if (!is_string($kind) || !isset(UR_OPS_CONTACT[$kind])) {
                $problem ??= 'Choose how you were in touch.';
            }
            if ($problem || $note === '') {
                return $problem ?? 'Write what happened.';
            }
            $log($note, $kind);
            ur_ops_go('owner', ['id' => $id], 'Added to the history.', 'o-log');
        }
        if ($do === 'details') { // only before they join: after that the hotel's own answers stand
            $row = ur_ops_vendor_read();
            if (is_string($row)) {
                return $row;
            }
            if ($row['email'] !== $v['email']) { // a link sent to the old address must not join as the new one
                $row += ['invite_token_hash' => null, 'invite_sent_at' => null, 'invite_expires_at' => null];
            }
            $u = $pdo->prepare('UPDATE vendors SET ' . implode(' = ?, ', array_keys($row)) . " = ? WHERE id = ? AND account_status = 'none'");
            $u->execute([...array_values($row), $id]);
            $q = $pdo->prepare('SELECT account_status FROM vendors WHERE id = ?');
            $q->execute([$id]);
            if ($q->fetchColumn() !== 'none') {
                return 'This hotel has joined, so its details can no longer be changed here.';
            }
            ur_ops_go('owner', ['id' => $id], 'Saved.');
        }
        if ($do === 'invite') {
            ur_ops_go('owner', ['id' => $id], ur_ops_invite_send($pdo, $cfg, $id, $now));
        }
        if ($do === 'uninvite') {
            $u = $pdo->prepare("UPDATE vendors SET invite_token_hash = NULL, invite_sent_at = NULL, invite_expires_at = NULL WHERE id = ? AND account_status = 'none' AND invite_token_hash IS NOT NULL");
            $u->execute([$id]);
            if ($u->rowCount() !== 1) {
                return 'There is no invitation to withdraw.';
            }
            $log('Invitation withdrawn.');
            ur_ops_go('owner', ['id' => $id], 'The invitation was withdrawn. Its link no longer works.');
        }
        if ($do === 'decline') {
            $problem = null;
            $why     = ur_ops_text('reason', 'The sentence for the owner', 300, $problem);
            if ($problem) {
                return $problem;
            }
            $u = $pdo->prepare("UPDATE vendors SET account_status = 'declined' WHERE id = ? AND account_status = 'pending'");
            $u->execute([$id]);
            if ($u->rowCount() !== 1) {
                return 'Only an application that is waiting can be declined.';
            }
            $log('Declined.' . ($why !== '' ? ' Told them: ' . $why : ''));
            ur_ops_told($pdo, $id, 'declined', 'declined', 'We cannot list your stay for now.' . ($why !== '' ? ' ' . rtrim($why, '.') . '.' : ''), '/partner/', $now);
            $sent = ur_ops_mail_owner($pdo, $cfg, $id, 'About your application to ' . UR_NAME,
                'Thank you for applying. We cannot list your stay for now.' . ($why !== '' ? ' ' . rtrim($why, '.') . '.' : ''),
                'If something changes, reply to this email or message us on WhatsApp ' . UR_WA_DISPLAY . '.');
            ur_ops_go('owner', ['id' => $id], 'Declined.' . ur_ops_mailed($sent));
        }
        if ($do === 'reopen') {
            $u = $pdo->prepare("UPDATE vendors SET account_status = 'pending' WHERE id = ? AND account_status = 'declined'");
            $u->execute([$id]);
            if ($u->rowCount() !== 1) {
                return 'This application is not declined.';
            }
            $log('Application opened again.');
            ur_ops_told($pdo, $id, 'reopened', 'opened again', 'We are looking at your application again.', '/partner/', $now);
            ur_ops_go('owner', ['id' => $id], 'The application is waiting again. The owner was not emailed.');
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
            $log('Suspended.');
            $pdo->commit();
            ur_ops_told($pdo, $id, 'suspended', 'suspended', 'Your account is on hold, and your stays are not shown on our site for now.', '/partner/', $now);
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
            $log('Suspension lifted.');
            ur_ops_told($pdo, $id, 'approved', 'suspension lifted', 'Your account is approved again.', '/partner/', $now);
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
$q = $pdo->prepare('SELECT kind, actor, note, created_at FROM vendor_events WHERE vendor_id = ? ORDER BY id DESC LIMIT 200');
$q->execute([$id]);
$events = $q->fetchAll();
// The same phone, email or GST number on another record: one hotel entered twice, or one person with two.
$q = $pdo->prepare('SELECT id, name, account_status FROM vendors WHERE id <> ? AND (whatsapp = ? OR email = ? OR gstin = ?) ORDER BY id LIMIT 10');
$q->execute([$id, $v['whatsapp'], $v['email'], $v['gstin']]);
$twins   = $q->fetchAll();
$checked = array_filter(explode(',', $v['checks']));
$left    = array_diff(array_keys(UR_OPS_CHECKS), $checked);
$joined  = $v['account_status'] !== 'none';
$invited = $v['invite_token_hash'] !== null;
$old   = fn(string $k) => $post && is_string($_POST[$k] ?? null) && ($_POST['do'] ?? '') === 'save' ? $_POST[$k] : (string) $v[$k];

ur_ops_start($v['name'], $err, '/ops/owners/');
$boss = ur_ops_founder();
?>
<p class="ops-state"><span class="ur-badge<?= $v['account_status'] === 'approved' ? '' : ' ur-badge--soon' ?>"><?= e(UR_OPS_ACCOUNT[$v['account_status']]) ?></span>
<?php if ($joined): ?>
   <span class="ur-badge<?= $confirmed ? '' : ' ur-badge--soon' ?>"><?= $confirmed ? 'Email confirmed' : 'Email not confirmed yet' ?></span>
<?php endif; ?>
   <span class="ur-badge<?= $left ? ' ur-badge--soon' : '' ?>"><?= $left ? 'Verified ' . count($checked) . ' of ' . count(UR_OPS_CHECKS) : 'Hotel verified' ?></span></p>
<?php if ($twins): ?>
<div class="ur-alert ops-alert"><p><strong>The same phone, email or GST number is on another record:</strong></p>
  <ul><?php foreach ($twins as $t): ?><li><a href="/ops/owner/?id=<?= (int) $t['id'] ?>"><?= e($t['name']) ?></a> (<?= e(UR_OPS_ACCOUNT[$t['account_status']]) ?>)</li><?php endforeach; ?></ul></div>
<?php endif; ?>

<div class="ops-cols">
<div>
<section aria-labelledby="o-checks">
  <h2 id="o-checks">Verify the hotel</h2>
  <form class="ops-form" method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?>
    <div>
<?php foreach (UR_OPS_CHECKS as $k => $label): ?>
      <label class="ur-check"><input type="checkbox" name="checks[]" value="<?= $k ?>"<?= in_array($k, $checked, true) ? ' checked' : '' ?>><span><?= e($label) ?></span></label>
<?php endforeach; ?>
    </div>
    <p><button class="ur-btn ur-btn--secondary" name="do" value="checks">Save what is verified</button></p>
  </form>
</section>

<section aria-labelledby="o-act" class="ur-panel ops-block">
  <h2 id="o-act"><?= $joined ? 'Decision' : 'Invitation' ?></h2>
<?php if (!$joined): ?>
<?php   if ($invited): ?>
  <p>Sent <?= e(ur_ops_when($v['invite_sent_at'])) ?> to <?= e((string) $v['email']) ?>. <?= $v['invite_expires_at'] > $now ? 'The link works until ' . e(ur_ops_when($v['invite_expires_at'])) . '.' : 'The link has expired.' ?></p>
<?php   else: ?>
  <p>We email this hotel a private link that works for <?= UR_OPS_INVITE_DAYS ?> days. They send us their details, and you still approve them here.</p>
<?php   endif; ?>
  <form class="ops-row" method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?>
<?php   if ($v['email']): ?>
    <button class="ur-btn ur-btn--primary" name="do" value="invite"><?= $invited ? 'Send a new invitation' : 'Send the invitation' ?></button>
<?php   else: ?>
    <p>Add their email address below first.</p>
<?php   endif; ?>
<?php   if ($invited): ?>
    <button class="ur-btn ur-btn--ghost" name="do" value="uninvite">Withdraw it</button>
<?php   endif; ?>
  </form>
<?php elseif (!$boss): ?>
  <p><?= ['pending' => 'Waiting for approval.', 'approved' => 'Approved.', 'suspended' => 'Suspended: their stays are off the site.', 'declined' => 'Declined.'][$v['account_status']] ?> Only the founder decides this.</p>
<?php elseif ($v['account_status'] === 'pending'): ?>
<?php   if ($confirmed && $left): ?>
  <p>Verify the hotel above first. You can approve it when every box is ticked and saved.</p>
<?php   elseif ($confirmed): ?>
  <p>Approving lets this owner add rooms and prices, creates one draft stay for them, and emails them.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--primary" name="do" value="approve">Approve this owner</button></form>
<?php   else: ?>
  <p>This owner has not confirmed their email yet. The account can be approved after they open the link we sent them.</p>
<?php   endif; ?>
  <details>
    <summary>Decline this application</summary>
    <form class="ops-form" method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?>
      <?= ur_ops_field('o-why', 'A sentence for the owner (optional, goes in the email)', 'reason', '', ['max' => 300]) ?>
      <p><button class="ur-btn ur-btn--ghost" name="do" value="decline">Decline</button></p>
    </form>
  </details>
<?php elseif ($v['account_status'] === 'declined'): ?>
  <p>This application was declined. The owner can log in but sees only that.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--secondary" name="do" value="reopen">Open it again</button></form>
<?php elseif ($v['account_status'] === 'approved'): ?>
  <p>Suspending takes every live stay of this owner off the site and emails them.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--ghost" name="do" value="suspend" data-confirm="Suspend this owner and take their stays off the site?">Suspend this owner</button></form>
<?php else: ?>
  <p>The account is suspended. Lifting it lets the owner log in again; their stays stay paused until you set each one live.</p>
  <form method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?><button class="ur-btn ur-btn--secondary" name="do" value="unsuspend">Lift the suspension</button></form>
<?php endif; ?>
</section>

<section aria-labelledby="o-log">
  <h2 id="o-log">History</h2>
  <form class="ops-form" method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?>
    <?php $keep = fn(string $k): string => $post && ($_POST['do'] ?? '') === 'log' && is_string($_POST[$k] ?? null) ? $_POST[$k] : ''; ?>
    <?= ur_ops_field('o-ekind', 'How', 'event_kind', $keep('event_kind'), ['type' => 'select', 'options' => UR_OPS_CONTACT]) ?>
    <?= ur_ops_field('o-enote', 'What happened', 'event_note', $keep('event_note'), ['type' => 'textarea', 'max' => 1000]) ?>
    <p><button class="ur-btn ur-btn--secondary" name="do" value="log">Add to the history</button></p>
  </form>
<?php if ($events): ?>
  <ol class="ops-list">
<?php foreach ($events as $ev): ?>
    <li><span class="ur-muted"><?= e(ur_ops_when($ev['created_at'])) ?><?= $ev['actor'] !== null ? ' · ' . e($ev['actor']) : '' ?></span><?php if ($ev['kind'] !== 'system'): ?> <span class="ur-badge"><?= e(UR_OPS_CONTACT[$ev['kind']]) ?></span><?php endif; ?> <span class="ops-wide ops-said"><?= e($ev['note']) ?></span></li>
<?php endforeach; ?>
  </ol>
<?php endif; ?>
</section>
</div>
<div>
<section aria-labelledby="o-ours">
  <h2 id="o-ours">Our own notes <span class="ur-opt">(the owner never sees these)</span></h2>
  <form class="ops-form" method="post" action="/ops/owner/?id=<?= $id ?>">
    <?= ur_ops_csrf() ?>
    <?= ur_ops_field('o-pipeline', 'Pipeline stage', 'pipeline', $old('pipeline'), ['type' => 'select', 'options' => array_combine(UR_OPS_PIPELINE, array_map(fn($p) => ucfirst(str_replace('_', ' ', $p)), UR_OPS_PIPELINE))]) ?>
    <?= ur_ops_field('o-follow', 'Get back to them on', 'follow_up_on', $old('follow_up_on'), ['type' => 'date', 'hint' => 'Shows on the overview from that day. Clear it when done.']) ?>
    <?= ur_ops_field('o-flags', 'Red flags', 'red_flags', $old('red_flags'), ['max' => 300]) ?>
    <?= ur_ops_field('o-notes', 'Notes', 'notes', $old('notes'), ['type' => 'textarea', 'max' => 1000]) ?>
    <p><button class="ur-btn ur-btn--secondary" name="do" value="save">Save notes</button></p>
  </form>
</section>

<section aria-labelledby="o-given">
  <h2 id="o-given"><?= $joined ? 'What the owner gave at sign-up' : 'What we know' ?></h2>
<?php if (!$joined): ?>
  <form class="ops-form" method="post" action="/ops/owner/?id=<?= $id ?>"><?= ur_ops_csrf() ?>
    <?= ur_ops_vendor_fields($post && ($_POST['do'] ?? '') === 'details' ? array_filter($_POST, 'is_string') : $v) ?>
    <p><button class="ur-btn ur-btn--secondary" name="do" value="details">Save details</button></p>
  </form>
<?php else: ?>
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

</div>
</div>
<?php
ur_ops_end();
