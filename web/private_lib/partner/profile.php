<?php
/* /partner/profile/  The sign-up details, read only; the WhatsApp number and the password can be changed.
   The query names its columns: our own notes about an owner are never read here. */
$vid    = $owner['vendor_id'];
$errors = [];
$old    = [];

if ($isPost) {
    $do = (string) ($_POST['do'] ?? '');
    if ($do === 'whatsapp') {
        $old   = ['whatsapp' => ur_lead_text($_POST, 'whatsapp')];
        $phone = ur_lead_phone($old['whatsapp']);
        if ($phone !== null) {
            $pdo->prepare('UPDATE vendors SET whatsapp = ? WHERE id = ?')->execute([$phone, $vid]);
            ur_partner_done('/partner/profile/', 'Your WhatsApp number is changed.');
        }
        $errors['whatsapp'] = 'Enter a 10-digit Indian mobile number';
    } elseif ($do === 'password') {
        $q = $pdo->prepare('SELECT password_hash FROM vendor_users WHERE id = ? AND vendor_id = ?');
        $q->execute([$owner['user_id'], $vid]);
        if (!password_verify(is_string($_POST['current'] ?? null) ? $_POST['current'] : '', (string) $q->fetchColumn())) {
            $errors['current'] = 'That is not your current password';
        }
        if (!ur_partner_password_ok($_POST['password'] ?? null)) {
            $errors['password'] = 'Use a password of 10 to 72 characters';
        }
        if (!$errors) {
            // Raising session_epoch ends every other session of this owner; this browser carries on with the new number.
            $pdo->prepare('UPDATE vendor_users SET password_hash = ?, session_epoch = session_epoch + 1, reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ? AND vendor_id = ?')
                ->execute([ur_auth_hash($_POST['password']), $owner['user_id'], $vid]);
            session_regenerate_id(true);
            $_SESSION['owner']['epoch'] = (int) $_SESSION['owner']['epoch'] + 1;
            ur_partner_done('/partner/profile/', 'Your password is changed. Every other device is logged out.');
        }
    } else {
        ur_partner_stop(403, 'Nothing was changed', 'That form is out of date. Go back to your profile and try again.', $owner, 'profile');
    }
    http_response_code(422);
}

$q = $pdo->prepare('SELECT name, kind, contact_name, whatsapp, email, address_line, town, district, state, pincode, rooms_count, gstin, reg_number FROM vendors WHERE id = ?');
$q->execute([$vid]);
$v = $q->fetch();
ur_partner_page_start(['title' => 'Profile', 'p' => 'profile', 'owner' => $owner, 'wide' => true]);
?>
<h1 class="pt-h1">Profile</h1>
<p class="dash-sub">The details you gave when you signed up. To change anything except your WhatsApp number or password, message us.</p>
<?php ur_partner_note(); ?>
<dl class="pt-facts">
<?php foreach ([
    'Your name' => $v['contact_name'], 'Property' => $v['name'], 'Kind of stay' => UR_STAY_KINDS[$v['kind']] ?? $v['kind'],
    'Email (your log-in)' => $owner['email'], 'WhatsApp' => $v['whatsapp'],
    'Address' => implode(', ', array_filter([$v['address_line'], $v['town'], $v['district'], $v['state'], $v['pincode']])),
    'Rooms or beds' => (string) $v['rooms_count'], 'GST number' => $v['gstin'] ?: 'Not given', 'Registration number' => $v['reg_number'] ?: 'Not given',
] as $label => $value): ?>
  <div><dt><?= e($label) ?></dt><dd><?= e((string) $value) ?></dd></div>
<?php endforeach; ?>
</dl>
<?php if ($owner['status'] !== 'approved'): ?>
<p class="pt-note">Your account is paused, so nothing can be changed here.</p>
<?php else: ?>
<div class="pt-cols">
<section class="pt-block" aria-labelledby="wa-h">
<h2 class="pt-h2" id="wa-h">Change your WhatsApp number</h2>
<form class="ur-form pt-form" method="post" action="/partner/profile/">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="do" value="whatsapp">
<?php ur_partner_field(['name' => 'whatsapp', 'label' => 'New WhatsApp number', 'type' => 'tel', 'hint' => '10 digits. We message you here about bookings.', 'attrs' => ' inputmode="numeric" autocomplete="tel-national" required'], $old, $errors); ?>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--secondary">Change the number</button></div>
</form>
</section>
<section class="pt-block" aria-labelledby="pw-h">
<h2 class="pt-h2" id="pw-h">Change your password</h2>
<form class="ur-form pt-form" method="post" action="/partner/profile/">
  <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
  <input type="hidden" name="do" value="password">
<?php
ur_partner_field(['name' => 'current', 'label' => 'Current password', 'type' => 'password', 'attrs' => ' autocomplete="current-password" required'], [], $errors);
ur_partner_field(['name' => 'password', 'label' => 'New password', 'type' => 'password', 'hint' => 'At least 10 characters. Changing it logs out every other device.', 'attrs' => ' autocomplete="new-password" minlength="10" required'], [], $errors);
?>
  <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--secondary">Change the password</button></div>
</form>
</section>
</div>
<?php endif;
ur_partner_page_end();
