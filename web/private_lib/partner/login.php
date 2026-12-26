<?php
/* /partner/login/. One message for a wrong email, a wrong password and an email not yet confirmed. */
$error = '';
$old   = [];
if ($isPost) {
    if (ur_auth_throttled('login', $cfg, $_SERVER)) {
        ur_partner_stop(429, 'Too many tries', 'There have been too many log-in tries from your connection. Wait 10 minutes, then try again.', null, 'login', ['/partner/login/' => 'Back to log in']);
    }
    $old = ['email' => ur_lead_text($_POST, 'email')];
    if (ur_auth_owner_login($pdo, $old['email'], is_string($_POST['password'] ?? null) ? $_POST['password'] : '', $now)) {
        header('Location: /partner/', true, 303);
        exit;
    }
    http_response_code(401);
    $error = 'That email and password do not match an account, or the email has not been confirmed yet. Check both and try again.';
}
ur_partner_page_start(['title' => 'Log in', 'p' => 'login']);
?>
<h1 class="pt-h1">Partner log in</h1>
<p class="ur-lede">For owners of stays listed with <?= e(UR_NAME) ?>.</p>
<?php ur_partner_note(); ?>
<form class="ur-form pt-form" method="post" action="/partner/login/">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
<?php if ($error !== ''): ?>
  <div class="ur-alert" role="alert"><p><?= e($error) ?></p></div>
<?php endif; ?>
<?php
ur_partner_field(['name' => 'email', 'label' => 'Email', 'type' => 'email', 'attrs' => ' autocomplete="username" required' . ($error !== '' ? ' autofocus' : '')], $old);
ur_partner_field(['name' => 'password', 'label' => 'Password', 'type' => 'password', 'attrs' => ' autocomplete="current-password" required']);
?>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">Log in</button></div>
  <p><a href="/partner/forgot/">Forgot your password?</a> · <a href="/partners/">Not a partner yet? Sign up</a></p>
</form>
<?php
ur_partner_page_end();
