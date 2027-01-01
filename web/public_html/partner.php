<?php
/* The owner dashboard: one front controller. The page name arrives in $_GET['p'] ('' is the home page).
   Each page is a file in private_lib/partner/. The gates below run before any of them:
   a POST must carry this session's token; a page that needs a login gets one from the database on
   every request; an owner who is not approved can change nothing. */
declare(strict_types=1);

require __DIR__ . '/../private_lib/partner.php';

$p      = is_string($_GET['p'] ?? '') ? (string) ($_GET['p'] ?? '') : '?';
$open   = ['login', 'verify', 'forgot', 'reset'];                       // no login needed
$inside = ['' => 'home', 'rooms' => 'rooms', 'rates' => 'rates', 'dates' => 'dates', 'profile' => 'profile', 'notices' => 'notices'];
if ($p !== 'logout' && !in_array($p, $open, true) && !isset($inside[$p])) {
    ur_not_found();
}

ur_auth_start();
$cfg    = ur_config();
$pdo    = ur_stays_db();
$isPost = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
if (!$pdo) {
    ur_partner_stop(503, 'Not available right now', 'The partner area cannot be reached right now. Nothing was saved. Please try again in a few minutes.', null, '', ['/partner/' => 'Try again']);
}
if ($isPost && !ur_auth_post_ok($cfg)) {
    ur_partner_stop(403, 'Please send that again', 'This form was open for too long, or it was not sent from our site. Nothing was changed. Go back, reload the page and send it again.', null, '', ['/partner/' => 'Go to the partner area']);
}

$level = ob_get_level();
ob_start(); // so a failure half-way through a page can still be answered with a clean one
try {
    $now   = ur_stays_now();
    $today = substr($now, 0, 10);
    $owner = ur_auth_owner($pdo);

    if ($p === 'logout') {
        if ($isPost) {
            ur_auth_logout();
        }
        header('Location: ' . ($isPost ? '/partner/login/' : '/partner/'), true, 303);
        exit;
    }
    if (in_array($p, $open, true)) {
        if ($owner && $p === 'login') {
            header('Location: /partner/', true, 303);
            exit;
        }
        require __DIR__ . '/../private_lib/partner/' . $p . '.php';
    } else {
        if (!$owner) {
            header('Location: /partner/login/', true, 303);
            exit;
        }
        $approved = $owner['status'] === 'approved';
        $paused   = $owner['status'] === 'suspended';
        $declined = $owner['status'] === 'declined';
        if ($isPost && !$approved && $p !== 'notices') { // anyone may mark their own news as read
            ur_partner_stop(403, 'Nothing was changed', $paused
                ? 'Your account is paused. You can read everything here, but you cannot change anything. Message us if you think this is a mistake.'
                : ($declined ? 'We cannot list this stay for now. Message us if something has changed.' : 'Your account is waiting for our approval. Until then you cannot change anything here.'), $owner, $p);
        }
        if (!$approved && !$paused && $p !== '' && $p !== 'notices') {
            $declined
                ? ur_partner_stop(403, 'Not open', 'We cannot list this stay for now. Message us if something has changed.', $owner, $p)
                : ur_partner_stop(403, 'Not open yet', 'This page opens when we have approved your account. We are checking the details you sent. We will email you when it is done.', $owner, $p);
        }
        if (!in_array($p, ['', 'profile', 'notices'], true)) { // rooms, prices and sold-out dates belong to one stay
            $stays = ur_partner_stays($pdo, $owner['vendor_id']);
            if (!$stays) {
                ur_partner_stop($isPost ? 403 : 200, 'We are setting up your listing', 'Your account is approved. We are now creating your listing. This page opens as soon as that is done; you do not need to do anything.', $owner, $p);
            }
            $stay = $stays[0];
            foreach ($stays as $s) {
                if ((int) $s['id'] === (int) (is_scalar($_GET['stay'] ?? 0) ? $_GET['stay'] ?? 0 : 0)) {
                    $stay = $s;
                }
            }
            $stayId = (int) $stay['id'];
            $stayQ  = count($stays) > 1 ? '?stay=' . $stayId : '';
            $here   = '/partner/' . $p . '/' . $stayQ;
        }
        require __DIR__ . '/../private_lib/partner/' . $inside[$p] . '.php';
    }
    ob_end_flush();
} catch (Throwable $e) {
    while (ob_get_level() > $level) {
        ob_end_clean();
    }
    ur_partner_log($e);
    ur_partner_stop(500, 'Something went wrong on our side', 'Nothing was saved. Please try again. If it keeps happening, message us on WhatsApp.', null, '', ['/partner/' => 'Go to the partner area']);
}
