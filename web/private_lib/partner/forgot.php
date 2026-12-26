<?php
/* /partner/forgot/. The answer is the same whether or not the email has an account. */
if ($isPost) {
    if (ur_auth_throttled('forgot', $cfg, $_SERVER)) {
        ur_partner_stop(429, 'Too many tries', 'There have been too many requests from your connection. Wait 10 minutes, then try again.', null, 'forgot', ['/partner/forgot/' => 'Back']);
    }
    $email = strtolower(ur_lead_text($_POST, 'email'));
    [$raw, $stored] = ur_auth_token();
    $q = $pdo->prepare('UPDATE vendor_users SET reset_token_hash = ?, reset_expires_at = ? WHERE email = ?');
    $q->execute([$stored, date('Y-m-d H:i:s', strtotime($now) + UR_PARTNER_RESET_MINUTES * 60), $email]);
    $found  = $q->rowCount() === 1;
    $origin = ur_partner_origin();
    ur_partner_answer('/partner/forgot/?sent=1');
    if ($found) {
        ur_auth_mail($cfg, $email, 'Set a new password for your ' . UR_NAME . ' partner account',
            "Someone asked to set a new password for this partner account.\n\nOpen this link to choose one. It works once, for " . UR_PARTNER_RESET_MINUTES
            . " minutes:\n$origin/partner/reset/?t=$raw\n\nIf this was not you, do nothing: your password stays as it is.\n\n" . UR_NAME . "\n");
    }
    exit;
}
ur_partner_page_start(['title' => 'Forgot your password', 'p' => 'forgot']);
if (($_GET['sent'] ?? '') === '1'): ?>
<h1 class="pt-h1">Check your email</h1>
<p class="ur-lede">If that email has a partner account, we have sent it a link to set a new password. The link works once, for <?= UR_PARTNER_RESET_MINUTES ?> minutes.</p>
<p><a href="/partner/login/">Back to log in</a></p>
<?php else: ?>
<h1 class="pt-h1">Forgot your password</h1>
<p class="ur-lede">Enter the email you signed up with. We will send a link to set a new password.</p>
<form class="ur-form pt-form" method="post" action="/partner/forgot/">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
<?php ur_partner_field(['name' => 'email', 'label' => 'Email', 'type' => 'email', 'attrs' => ' autocomplete="username" required']); ?>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">Send the link</button></div>
  <p><a href="/partner/login/">Back to log in</a></p>
</form>
<?php endif;
ur_partner_page_end();
