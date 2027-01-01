<?php
/* /partners/  For owners of hotels, homestays, hostels, PGs and camps: what we offer, the partner terms
   (a draft until the founder confirms them) and the sign-up form.

   The answer after a good sign-up is the same page with the same status whether or not the email
   already has an account, and the emails go out after the answer: nobody can use this form to find
   out which properties are partners. */
declare(strict_types=1);

require __DIR__ . '/../private_lib/partner.php';

ur_auth_start();                  // the form carries this session's token
header_remove('X-Robots-Tag');    // ur_auth_start() marks every page noindex; this one is public

$cfg    = ur_config();
$errors = [];
$old    = [];
$notice = '';
// An invitation we emailed: the form starts filled in, and the email is fixed to the one we wrote to.
$code   = $_POST['invite'] ?? $_GET['invite'] ?? '';
$code   = is_string($code) && preg_match('/^[0-9a-f]{32}$/', $code) ? $code : '';
$invite = null;
if ($code !== '' && ($db = ur_stays_db())) {
    try {
        $invite = ur_partner_invite($db, $code, ur_stays_now());
    } catch (Throwable $e) {
        ur_partner_log($e);
    }
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $old = array_map(fn($v) => is_scalar($v) ? (string) $v : '', $_POST);
    if ($invite) {
        $_POST['email'] = $old['email'] = $invite['email'];
    }
    [$errors, $row] = ur_partner_signup_check($_POST);
    $token = ur_form_token_problem($_POST['form_ts'] ?? null, $_POST['form_sig'] ?? null);
    if (!ur_auth_post_ok($cfg)) {
        http_response_code(403);
        [$errors, $notice] = [[], 'This form was open for too long, or it was not sent from this page. Nothing was saved. Please check it and send it again.'];
    } elseif (ur_lead_text($_POST, 'hp_website') !== '') {
        ur_partner_answer('/partners/?sent=1#signup'); // a script filled the hidden field: the usual answer, and nothing happens
        exit;
    } elseif ($token !== null) {
        http_response_code(422);
        [$errors, $notice] = [[], $token === 'young' ? 'That was sent very quickly. Please check the form and send it again.' : 'This page was open for a long time. Please check the form and send it again.'];
    } elseif ($code !== '' && !$invite) {
        http_response_code(410);
        [$errors, $notice] = [[], 'This invitation link has expired, or it has been used already. If you did not use it, send this form again: it goes to us as a normal application.'];
    } elseif ($errors) {
        http_response_code(422);
    } elseif (ur_auth_throttled('signup', $cfg, $_SERVER)) {
        http_response_code(429);
        $notice = 'There have been too many sign-ups from your connection. Nothing was saved. Wait 10 minutes, then send it again.';
    } elseif (!($pdo = ur_stays_db())) {
        http_response_code(503);
        $notice = 'We could not save your details just now. Nothing was saved. Please try again in a few minutes.';
    } else {
        try {
            $now  = ur_stays_now();
            $hash = ur_auth_hash($row['password']); // worked out for a known email too, so both cases take as long
            $raw  = ur_partner_signup_save($pdo, $row, $hash, $now, $invite);
            $site = ur_partner_origin();
            ur_partner_answer('/partners/?sent=1#signup');
            if ($raw !== null) {
                ur_auth_mail($cfg, $row['email'], $raw === '' ? 'We have your details' : 'Confirm your email for ' . UR_NAME . ' partners',
                    "Thank you for signing up as a partner of " . UR_NAME . ".\n\n" . ($raw === '' ? '' : "Open this link to confirm your email:\n$site/partner/verify/?t=$raw\n\n")
                    . "What happens next: we check the details you sent and approve your account. We email you when that is done. Then you can log in and add your rooms and prices.\n\n"
                    . "If you did not sign up, ignore this email.\n\n" . UR_NAME . "\n");
                ur_mail_send($cfg, 'New stay owner signed up · ' . UR_STAY_KINDS[$row['kind']] . ' · ' . $row['town'] . ', ' . $row['state'],
                    "A stay owner signed up on the website and is waiting for approval.\n\n"
                    . 'Property:  ' . $row['name'] . "\nKind:      " . UR_STAY_KINDS[$row['kind']] . "\nWhere:     " . $row['town'] . ', ' . $row['district'] . ', ' . $row['state']
                    . "\nRooms:     " . $row['rooms_count'] . "\nGST no.:   " . ($row['gstin'] === null ? 'not given' : 'given')
                    . "\n\nThe owner's contact details are in the panel. " . ($raw === '' ? 'You invited them, so their email is confirmed.' : 'They must confirm their email before they can log in.') . "\nVerify the hotel and approve it here:\n$site/ops/owners/\n");
            } else {
                ur_auth_mail($cfg, $row['email'], 'You already have a ' . UR_NAME . ' partner account',
                    "Someone tried to sign up as a partner with this email. It already has an account, so nothing was changed.\n\n"
                    . "Log in here:\n$site/partner/login/\n\nIf you forgot your password, or the first email never reached you, set a new password here:\n$site/partner/forgot/\n\n"
                    . "If this was not you, ignore this email.\n\n" . UR_NAME . "\n");
            }
            exit;
        } catch (Throwable $e) {
            ur_partner_log($e);
            if (headers_sent()) {
                exit;
            }
            header_remove('Location');
            http_response_code(500);
            $notice = 'Something went wrong on our side. Nothing was saved. Please try again in a few minutes.';
        }
    }
}
$sent = ($_GET['sent'] ?? '') === '1' && !$old;
if ($invite && !$old) {
    $old = ['owner_name' => $invite['contact_name'], 'whatsapp' => $invite['whatsapp'], 'email' => $invite['email'], 'property_name' => $invite['name'],
        'kind' => $invite['kind'], 'town' => $invite['town'], 'state' => $invite['state']];
    $old = array_map('strval', $old);
} elseif ($code !== '' && !$invite && $notice === '' && !$sent) {
    $notice = 'This invitation link has expired, or it has been used already. You can still apply with the form below.';
}
$token = ur_form_token();

ur_page_start([
    'title'       => 'Connect your hotel | ' . UR_NAME,
    'description' => 'For owners of hotels, homestays, hostels, PGs and camps. You tell us the price you want to receive. We check every price before it goes on the site.',
    'family'      => 'person',
    'path'        => '/partners/',
    'css'         => ['brand', 'person', 'partner'],
    'wa_text'     => 'Hi Unraveled Road, I own a hotel and want to connect with you.',
    'bar'         => false,
]);
?>
<article class="ur-section ps-doc">
  <div class="ur-wrap ur-read">
    <header class="ps-doc__head">
      <p class="ur-eyebrow">For hotels and stays</p>
      <h1>Connect your hotel with <?= e(UR_NAME) ?></h1>
      <p class="ur-lede">For hotels, homestays, hostels and dormitories, PGs and camps. Send us your details. We check your stay ourselves, and then you join.</p>
      <div class="ur-actions">
        <a class="ur-btn ur-btn--primary" href="#signup">Apply to join</a>
        <a href="/partner/login/">Already a partner? Log in</a>
      </div>
    </header>

    <section class="ps-sec" aria-labelledby="how-h">
      <h2 id="how-h">How it works</h2>
      <ol class="pt-steps">
        <li>You apply below and confirm your email.</li>
        <li>We call you and verify your stay. Then we approve your account and you can log in.</li>
        <li>Someone from our team visits your stay and takes the photos. Your stay appears on the site only after that visit, with our photos.</li>
        <li>You tell us the price you want to receive per night for each room or bed. It must be lower than your regular price.</li>
        <li>We add our share and set the traveller’s price. Nothing you type goes straight on the site: we approve every price first, and email you when we do.</li>
        <li>Travellers see your area, not your name or address, until their booking is confirmed.</li>
      </ol>
    </section>

    <section class="ps-sec" aria-labelledby="pay-h">
      <h2 id="pay-h">Bookings and payment</h2>
      <p>There is no online booking yet. A traveller asks for your stay through our enquiry form, and we call or message you about it.</p>
      <p>How and when you are paid is agreed with you in writing before your first booking.</p>
      <p>No stay with us starts before <?= e(ur_partner_day(UR_STAY_FIRST_NIGHT)) ?>.</p>
    </section>

    <section class="ps-sec" aria-labelledby="terms-h" id="terms">
      <h2 id="terms-h">Partner terms (draft <?= e(UR_STAY_TERMS_VERSION) ?>)</h2>
      <p class="ur-standin ps-draft"><span><strong>Draft, being confirmed.</strong> The founder has not confirmed these terms yet. They are not final. If they change, we will ask you to accept the new ones.</span></p>
      <ol class="pt-steps">
        <li>You tell us the price you want to receive per night for each room or bed. It must be lower than your regular price.</li>
        <li>We add our share on top of your price. That is the traveller’s price. We decide it, and email it to you when we approve your price.</li>
        <li>The traveller’s price is never higher than your regular price.</li>
        <li>A price goes on the site only after we approve it. We may decline it.</li>
        <li>A price you proposed holds for every booking already confirmed at it. A new price applies only to later bookings.</li>
        <li>Your stay appears on the site only after someone from our team has visited it. The photos on the site are ours.</li>
        <li>Travellers see your area. They do not see your property’s name or address until their booking is confirmed.</li>
        <li>How and when you are paid is agreed with you in writing before your first booking.</li>
      </ol>
    </section>

    <section class="ps-sec" aria-labelledby="signup-h" id="signup">
<?php if ($sent): ?>
      <h2 id="signup-h">Check your email</h2>
      <p>We have sent an email to the address you gave. Open it and follow what it says.</p>
      <p>If nothing arrives in a few minutes, look in your spam folder. The email comes from <?= e($cfg['mail']['from']) ?>.</p>
      <p><a class="ps-more" href="/partner/login/">Go to partner log in</a></p>
<?php else: ?>
      <h2 id="signup-h">Apply to join</h2>
<?php if ($invite): ?>
      <p class="pt-note pt-note--ok">We invited you. Check what is filled in, add the rest, and send it.</p>
<?php endif; ?>
      <p>You need your address and, if you are registered for GST, your GST number.</p>
      <form class="ur-form pt-form ur-panel" method="post" action="/partners/">
        <?php if ($invite): ?><input type="hidden" name="invite" value="<?= e($code) ?>"><?php endif; ?>
        <input type="hidden" name="csrf" value="<?= e(ur_auth_csrf()) ?>">
        <input type="hidden" name="form_ts" value="<?= e((string) $token['ts']) ?>">
        <input type="hidden" name="form_sig" value="<?= e($token['sig']) ?>">
        <div class="ur-hp" aria-hidden="true"><label>Leave this empty <input type="text" name="hp_website" tabindex="-1" autocomplete="off"></label></div>
<?php if ($notice !== ''): ?>
        <div class="ur-alert" role="alert" tabindex="-1" autofocus><p><?= e($notice) ?></p></div>
<?php elseif ($errors): ?>
        <div class="ur-alert" role="alert"><p><?= count($errors) === 1 ? '1 thing' : count($errors) . ' things' ?> to fix below. What you typed is kept, except the password.</p></div>
<?php endif; ?>

        <fieldset class="ur-group">
          <legend class="ur-step__legend">You</legend>
<?php
ur_partner_field(['name' => 'owner_name', 'label' => 'Your full name', 'attrs' => ' autocomplete="name" maxlength="60" required'], $old, $errors);
ur_partner_field(['name' => 'whatsapp', 'label' => 'WhatsApp number', 'type' => 'tel', 'hint' => '10 digits. We message you here about bookings.', 'attrs' => ' inputmode="numeric" autocomplete="tel-national" required'], $old, $errors);
ur_partner_field(['name' => 'email', 'label' => 'Email', 'type' => 'email', 'hint' => $invite ? 'You log in with this. It is the address we invited.' : 'You log in with this. We send a link to confirm it.', 'attrs' => ' autocomplete="email" maxlength="120" required' . ($invite ? ' readonly' : '')], $old, $errors);
ur_partner_field(['name' => 'password', 'label' => 'Choose a password', 'type' => 'password', 'hint' => 'At least 10 characters.', 'attrs' => ' autocomplete="new-password" minlength="10" required'], $old, $errors);
?>
        </fieldset>

        <fieldset class="ur-group">
          <legend class="ur-step__legend">Your property</legend>
<?php
ur_partner_field(['name' => 'property_name', 'label' => 'Property name', 'hint' => 'Travellers do not see it until their booking is confirmed.', 'attrs' => ' autocomplete="organization" maxlength="120" required'], $old, $errors);
ur_partner_field(['name' => 'kind', 'label' => 'Kind of stay', 'type' => 'select', 'options' => ['' => 'Choose one'] + UR_STAY_KINDS, 'attrs' => ' required'], $old, $errors);
ur_partner_field(['name' => 'rooms_count', 'label' => 'Number of rooms or beds', 'type' => 'number', 'attrs' => ' min="1" max="255" inputmode="numeric" required'], $old, $errors);
ur_partner_field(['name' => 'address_line', 'label' => 'Address', 'hint' => 'Building, street, area or village.', 'attrs' => ' autocomplete="address-line1" maxlength="200" required'], $old, $errors);
ur_partner_field(['name' => 'town', 'label' => 'Town or city', 'attrs' => ' autocomplete="address-level2" maxlength="60" required'], $old, $errors);
ur_partner_field(['name' => 'district', 'label' => 'District', 'attrs' => ' maxlength="60" required'], $old, $errors);
ur_partner_field(['name' => 'state', 'label' => 'State or union territory', 'type' => 'select', 'options' => ['' => 'Choose one'] + array_combine(UR_PARTNER_STATES, UR_PARTNER_STATES), 'attrs' => ' autocomplete="address-level1" required'], $old, $errors);
ur_partner_field(['name' => 'pincode', 'label' => 'PIN code', 'hint' => '6 digits.', 'attrs' => ' inputmode="numeric" autocomplete="postal-code" maxlength="6" required'], $old, $errors);
ur_partner_field(['name' => 'gstin', 'label' => 'GST number', 'optional' => true, 'hint' => '15 characters. Leave it empty if you are not registered for GST.', 'attrs' => ' autocomplete="off" autocapitalize="characters" maxlength="15"'], $old, $errors);
ur_partner_field(['name' => 'reg_number', 'label' => 'Tourism or homestay registration number', 'optional' => true, 'attrs' => ' autocomplete="off" maxlength="40"'], $old, $errors);
$termsBad = isset($errors['terms']);
?>
        </fieldset>

        <div class="ur-field<?= $termsBad ? ' is-bad' : '' ?>">
          <label class="ur-check"><input type="checkbox" name="terms" value="1" required aria-describedby="f-terms-err"<?= $termsBad ? ' aria-invalid="true"' . (count($errors) === 1 ? ' autofocus' : '') : '' ?>><span>I accept the <a href="#terms">partner terms (draft <?= e(UR_STAY_TERMS_VERSION) ?>)</a> above and the <a href="/privacy/#owners">privacy policy</a>.</span></label>
          <p class="ur-error" id="f-terms-err"<?= $termsBad ? '' : ' hidden' ?>><?= e($errors['terms'] ?? '') ?></p>
        </div>

        <div class="ur-form__actions"><button type="submit" class="ur-btn ur-btn--primary">Send my application</button></div>
        <p class="ur-hint">We use these details to check your property and to contact you. <a href="/privacy/#owners">What we store about owners</a></p>
      </form>
<?php endif; ?>
    </section>
  </div>
</article>
<?php
ur_page_end();
