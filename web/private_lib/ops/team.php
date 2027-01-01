<?php
/* /ops/team/: who may log in to this panel, and who did what. Founder only: UR_OPS_FOUNDER in ops.php keeps others out. */

/** One change to the team. Success goes to the page again; otherwise the sentence that refuses it. */
function ur_ops_team_change(PDO $pdo, array $cfg, string $now): ?string
{
    $do   = $_POST['do'] ?? '';
    $sent = fn(bool $ok): string => $ok ? ' The link was emailed.' : ' The email did NOT go out. Check the mail settings, then send a new link.';
    if ($do === 'add') {
        require_once dirname(__DIR__) . '/partner.php'; // ur_partner_email_ok()
        $problem = null;
        $name    = ur_ops_text('name', 'The name', 60, $problem);
        $email   = strtolower(ur_lead_text($_POST, 'email'));
        $role    = ($_POST['role'] ?? '') === 'founder' ? 'founder' : 'member';
        $problem ??= mb_strlen($name) < 2 ? 'Enter their name.' : (!ur_partner_email_ok($email) ? 'That is not an email address.' : null);
        if ($problem) {
            return $problem;
        }
        $q = $pdo->prepare('SELECT 1 FROM team_users WHERE email = ?');
        $q->execute([$email]);
        if ($q->fetch() || $email === strtolower((string) ($cfg['ops']['user'] ?? ''))) {
            return 'That email already has a login here.';
        }
        $pdo->prepare('INSERT INTO team_users (name, email, role, created_at) VALUES (?, ?, ?, ?)')->execute([$name, $email, $role, $now]);
        $ok = ur_ops_team_link($pdo, $cfg, (int) $pdo->lastInsertId(), $now);
        ur_ops_team_event($pdo, 'Added ' . $name . ' as ' . ($role === 'founder' ? 'a founder' : 'a team member') . '.', $now);
        ur_ops_go('team', [], $name . ' is added.' . $sent($ok));
    }
    $q = $pdo->prepare('SELECT * FROM team_users WHERE id = ?');
    $q->execute([(int) ur_lead_text($_POST, 'id')]);
    $u = $q->fetch();
    if (!$u) {
        return 'That login no longer exists.';
    }
    if (ur_actor()['who'] === 'team:' . $u['id']) {
        return 'You cannot change your own login here. Ask another founder.';
    }
    if ($do === 'link' && $u['active']) {
        $ok = ur_ops_team_link($pdo, $cfg, (int) $u['id'], $now);
        ur_ops_team_event($pdo, 'Reset the login of ' . $u['name'] . '.', $now);
        ur_ops_go('team', [], $u['name'] . ' is logged out everywhere and must choose a new password.' . $sent($ok));
    }
    if ($do === 'off' || $do === 'on') {
        $c = $pdo->prepare('UPDATE team_users SET active = ?, session_epoch = session_epoch + 1, set_token_hash = NULL, set_expires_at = NULL WHERE id = ? AND active = ?');
        $c->execute([$do === 'on' ? 1 : 0, $u['id'], $do === 'on' ? 0 : 1]);
        if ($c->rowCount() !== 1) {
            return $u['name'] . ' is already switched ' . $do . '.';
        }
        ur_ops_team_event($pdo, 'Switched ' . $u['name'] . ' ' . $do . '.', $now);
        ur_ops_go('team', [], $u['name'] . ($do === 'on' ? ' can log in again with the same password. If they never set one, send a new link.' : ' is switched off and logged out everywhere.'));
    }
    return 'That is not something this page can do.';
}

$err = null;
if ($post) {
    $err = ur_ops_try($pdo, fn() => ur_ops_team_change($pdo, $cfg, $now));
    http_response_code(422);
}
$team = $pdo->query('SELECT * FROM team_users ORDER BY active DESC, id')->fetchAll();
// What our side did, whoever did it: the hotels' histories and the team's own.
$done = $pdo->query(
    "(SELECT e.created_at, e.actor, e.note, e.vendor_id, v.name FROM vendor_events e JOIN vendors v ON v.id = e.vendor_id WHERE e.actor IS NOT NULL ORDER BY e.id DESC LIMIT 50)
     UNION ALL (SELECT created_at, actor, note, NULL, NULL FROM team_events ORDER BY id DESC LIMIT 50)
     ORDER BY created_at DESC LIMIT 50"
)->fetchAll();
$old = fn(string $k): string => $err !== null && ($_POST['do'] ?? '') === 'add' && is_string($_POST[$k] ?? null) ? $_POST[$k] : '';

ur_ops_start('Team', $err, '/ops/team/', 'A team member works with hotels and sees rooms and prices. Only a founder approves hotels and prices, puts a stay on the site and manages this page.');
$rows = [[
    '<strong>' . e(ucfirst((string) ($cfg['ops']['user'] ?? ''))) . '</strong>', 'Set in config.php', 'Founder', ur_ops_badge('Active', false), '', '<span class="ur-muted">Changed in config.php only</span>',
]];
foreach ($team as $u) {
    $wait = $u['active'] && $u['password_hash'] === null;
    $act  = '';
    if (ur_actor()['who'] !== 'team:' . $u['id']) {
        $who = '<span class="ur-vh"> ' . e($u['name']) . '</span>';
        $act = '<form class="ops-row" method="post" action="/ops/team/">' . ur_ops_csrf() . '<input type="hidden" name="id" value="' . (int) $u['id'] . '">'
            . ($u['active']
                ? '<button class="ur-textbtn" name="do" value="link"' . ($wait ? '' : ' data-confirm="Log ' . e($u['name']) . ' out everywhere and email a new link?"') . '>' . ($wait ? 'Send a new link to' : 'Reset') . $who . '</button><button class="ur-textbtn" name="do" value="off" data-confirm="Switch ' . e($u['name']) . ' off and log them out?">Switch off' . $who . '</button>'
                : '<button class="ur-textbtn" name="do" value="on">Switch on' . $who . '</button>') . '</form>';
    }
    $rows[] = [
        '<strong>' . e($u['name']) . '</strong>', e($u['email']), $u['role'] === 'founder' ? 'Founder' : 'Team member',
        !$u['active'] ? ur_ops_badge('Switched off', true) : ($wait ? ur_ops_badge($u['set_expires_at'] >= $now ? 'Link sent' : 'Link expired', true) : ur_ops_badge('Active', false)),
        $u['last_login_at'] ? e(ur_ops_when($u['last_login_at'])) : 'Never', $act !== '' ? $act : '<span class="ur-muted">This is you</span>',
    ];
}
ur_ops_table('Team logins', ['Name', 'Email', 'Role', 'State', 'Last login', 'Change'], $rows);
?>
<div class="ops-cols">
<section class="ur-panel ops-block" aria-labelledby="t-add">
  <h2 id="t-add">Add someone</h2>
  <form class="ops-form" method="post" action="/ops/team/"><?= ur_ops_csrf() ?>
    <?= ur_ops_field('t-name', 'Name', 'name', $old('name'), ['max' => 60, 'attrs' => 'required autocomplete="off"']) ?>
    <?= ur_ops_field('t-email', 'Email', 'email', $old('email'), ['type' => 'email', 'max' => 120, 'hint' => 'We email a link to choose a password. It works once, for ' . UR_OPS_JOIN_HOURS . ' hours.', 'attrs' => 'required autocomplete="off"']) ?>
    <?= ur_ops_field('t-role', 'Role', 'role', $old('role'), ['type' => 'select', 'options' => ['member' => 'Team member', 'founder' => 'Founder (can do everything)']]) ?>
    <p><button class="ur-btn ur-btn--primary" name="do" value="add">Add and email the link</button></p>
  </form>
</section>
<section aria-labelledby="t-log">
  <h2 id="t-log">Who did what</h2>
<?php if (!$done): ?>
  <p class="ur-muted">Nothing yet. Every change made in this panel is listed here with a name.</p>
<?php else: ?>
  <ol class="ops-list">
<?php foreach ($done as $d): ?>
    <li><span class="ur-muted"><?= e(ur_ops_when($d['created_at'])) ?> · <?= e($d['actor']) ?></span><?php if ($d['vendor_id']): ?> <a href="/ops/owner/?id=<?= (int) $d['vendor_id'] ?>#o-log"><?= e($d['name']) ?></a><?php endif; ?> <span class="ops-wide ops-said"><?= e($d['note']) ?></span></li>
<?php endforeach; ?>
  </ol>
<?php endif; ?>
</section>
</div>
<?php
ur_ops_end();
