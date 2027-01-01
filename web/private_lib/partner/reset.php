<?php
/* /partner/reset/?t=…  The link from the "forgot" email: single use, 30 minutes. GET shows the form,
   POST sets the password, ends every session of that owner and clears the link. Opening the link
   proves the email is theirs, so an email not yet confirmed is confirmed here too. */
$raw   = $_POST['t'] ?? $_GET['t'] ?? '';
$raw   = is_string($raw) ? $raw : '';
$dead  = fn() => ur_partner_stop(404, 'This link does not work any more', 'It has been used, it is older than ' . UR_PARTNER_RESET_MINUTES . ' minutes, or it was not copied in full. Ask for a new one.', null, 'reset', ['/partner/forgot/' => 'Send me a new link']);
$error = [];
if ($isPost) {
    if (!ur_partner_password_ok($_POST['password'] ?? null)) {
        $error = ['password' => 'Use a password of 10 to 72 characters'];
        http_response_code(422);
    } else {
        $who = ur_partner_confirming($pdo, 'reset_token_hash', $raw);
        $q = $pdo->prepare(
            'UPDATE vendor_users SET password_hash = ?, session_epoch = session_epoch + 1, reset_token_hash = NULL, reset_expires_at = NULL,
                    email_verified_at = COALESCE(email_verified_at, ?), verify_token_hash = NULL
              WHERE reset_token_hash = ? AND reset_expires_at >= ?'
        );
        $q->execute([ur_auth_hash($_POST['password']), $now, ur_auth_token_hash($raw), $now]);
        if ($raw === '' || $q->rowCount() !== 1) {
            $dead();
        }
        ur_partner_confirmed($pdo, $who, $now);
        ur_auth_logout();
        ur_partner_done('/partner/login/', 'Your password is changed. Log in with the new one.');
    }
}
$q = $pdo->prepare('SELECT 1 FROM vendor_users WHERE reset_token_hash = ? AND reset_expires_at >= ?');
$q->execute([ur_auth_token_hash($raw), $now]);
if ($raw === '' || !$q->fetch()) {
    $dead();
}
ur_partner_page_start(['title' => 'Set a new password', 'p' => 'reset']);
?>
<h1 class="pt-h1">Set a new password</h1>
<p class="ur-lede">Setting it logs you out everywhere. Then log in with the new password.</p>
<form class="ur-form pt-form" method="post" action="/partner/reset/">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="t" value="<?= e($raw) ?>">
<?php ur_partner_field(['name' => 'password', 'label' => 'New password', 'type' => 'password', 'hint' => 'At least 10 characters.', 'attrs' => ' autocomplete="new-password" minlength="10" required'], [], $error); ?>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">Set the password</button></div>
</form>
<?php
ur_partner_page_end();
