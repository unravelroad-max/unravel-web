<?php
/* /partner/verify/?t=…  The link from the sign-up email. It works once. */
$raw = is_string($_GET['t'] ?? null) ? $_GET['t'] : '';
$q   = $pdo->prepare('UPDATE vendor_users SET email_verified_at = ?, verify_token_hash = NULL WHERE verify_token_hash = ? AND email_verified_at IS NULL');
$q->execute([$now, ur_auth_token_hash($raw)]);
if ($raw !== '' && $q->rowCount() === 1) {
    ur_partner_stop(200, 'Your email is confirmed', 'You can log in now. We are checking the details you sent, and we will email you when your account is approved.', null, 'verify');
}
ur_partner_stop(404, 'This link does not work any more', 'It has been used already, or it was not copied in full. If you have confirmed your email before, just log in.', null, 'verify');
