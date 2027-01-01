<?php
/* /ops/join/?t=: a team member's one-time link. GET shows the form, POST sets the password and uses the link up. */
$raw  = $_POST['t'] ?? $_GET['t'] ?? '';
$raw  = is_string($raw) ? $raw : '';
$hash = ur_auth_token_hash($raw);
$dead = fn() => ur_ops_stop(404, 'This link does not work any more', 'It has been used, it is older than ' . UR_OPS_JOIN_HOURS . ' hours, or it was not copied in full. Ask the founder for a new one.');
$err  = null;
if ($post) {
    require_once dirname(__DIR__) . '/partner.php'; // ur_partner_password_ok(): one rule for passwords
    if (!ur_partner_password_ok($_POST['pass'] ?? null)) {
        $err = 'Use a password of 10 to 72 characters.';
        http_response_code(422);
    } else {
        $q = $pdo->prepare('UPDATE team_users SET password_hash = ?, session_epoch = session_epoch + 1, set_token_hash = NULL, set_expires_at = NULL WHERE set_token_hash = ? AND set_expires_at >= ? AND active = 1');
        $q->execute([ur_auth_hash($_POST['pass']), $hash, $now]);
        if ($raw === '' || $q->rowCount() !== 1) {
            $dead();
        }
        ur_auth_logout();
        ur_ops_go('login', [], 'Your password is set. Log in with your email address.');
    }
}
$q = $pdo->prepare('SELECT name FROM team_users WHERE set_token_hash = ? AND set_expires_at >= ? AND active = 1');
$q->execute([$hash, $now]);
$name = $raw === '' ? false : $q->fetchColumn();
if ($name === false) {
    $dead();
}
ur_ops_start('Choose your password', $err, '', 'For ' . $name . ', in the ' . UR_NAME . ' team.');
?>
<form class="ops-form" method="post" action="/ops/join/"><?= ur_ops_csrf() ?><input type="hidden" name="t" value="<?= e($raw) ?>">
  <?= ur_ops_field('ops-pass', 'New password', 'pass', '', ['type' => 'password', 'hint' => 'At least 10 characters.', 'attrs' => 'autocomplete="new-password" minlength="10" required']) ?>
  <p><button class="ur-btn ur-btn--primary">Set the password</button></p>
</form>
<?php
ur_ops_end();
