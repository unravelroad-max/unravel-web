<?php
/* /partner/verify/?t=…  The link from the sign-up email. It works once. Opening it only shows a button: mail
   scanners open links too, and they must not confirm an address for anyone. */
$raw = $_POST['t'] ?? $_GET['t'] ?? '';
$raw = is_string($raw) ? $raw : '';
$who = $raw === '' ? null : ur_partner_confirming($pdo, 'verify_token_hash', $raw);
if ($who && $isPost) {
    $q = $pdo->prepare('UPDATE vendor_users SET email_verified_at = ?, verify_token_hash = NULL WHERE verify_token_hash = ? AND email_verified_at IS NULL');
    $q->execute([$now, ur_auth_token_hash($raw)]);
    if ($q->rowCount() === 1) {
        ur_partner_confirmed($pdo, $who, $now);
        ur_partner_stop(200, 'Your email is confirmed', 'You can log in now. We are checking the details you sent, and we will email you when your account is approved.', null, 'verify');
    }
    $who = null; // used a moment ago in another tab
}
if (!$who) {
    ur_partner_stop(404, 'This link does not work any more', 'It has been used already, or it was not copied in full. If you have confirmed your email before, just log in.', null, 'verify');
}
ur_partner_page_start(['title' => 'Confirm your email', 'p' => 'verify']);
?>
<h1 class="pt-h1">Confirm your email</h1>
<p class="ur-lede">One tap, and we can start checking the details you sent.</p>
<form class="ur-form pt-form" method="post" action="/partner/verify/">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="t" value="<?= e($raw) ?>">
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">Confirm my email</button></div>
</form>
<?php
ur_partner_page_end();
