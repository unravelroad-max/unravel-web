<?php
/* The JSON side of the two dashboards: /api/ops.php?r=… and /api/partner.php?r=…, under the same logins.

   ur_api_run() decides who may call what: 401 nobody is logged in, 404 no such call, 405 the wrong
   method, 403 not allowed (no token of this session, or the owner is not approved), 422 a value is wrong.
   A GET never changes anything; a POST passes ur_auth_post_ok(). Nothing here is cached. */
declare(strict_types=1);

require_once __DIR__ . '/ops.php';
require_once __DIR__ . '/partner.php';

/** Print one answer and stop. */
function ur_api_send(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

function ur_api_run(string $side): never
{
    $r = is_string($_GET['r'] ?? null) ? $_GET['r'] : '';
    ur_auth_start($r !== 'unread'); // the bell asks this by itself: it must not keep an idle login alive
    try {
        $pdo = ur_stays_db();
        if (!$pdo) {
            ur_api_send(503, ['error' => 'The database cannot be reached.']);
        }
        $now   = ur_stays_now();
        $owner = null;
        if ($side === 'ops') {
            $me  = ur_auth_staff($pdo);
            $who = $me['who'] ?? '';
        } else {
            $me  = $owner = ur_auth_owner($pdo);
            $who = $owner ? 'owner:' . $owner['vendor_id'] : '';
        }
        if (!$me) {
            ur_api_send(401, ['error' => 'Log in first.']);
        }
        if ($side === 'ops') {
            ur_actor($me);
        }
        $calls = ['notices' => 'GET', 'unread' => 'GET', 'read' => 'POST', 'rooms' => 'GET']
            + ($side === 'ops' ? ['overview' => 'GET'] : ['soldout-add' => 'POST', 'soldout-remove' => 'POST']);
        if (!isset($calls[$r])) {
            ur_api_send(404, ['error' => 'There is no such call.']);
        }
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== $calls[$r]) {
            header('Allow: ' . $calls[$r]);
            ur_api_send(405, ['error' => 'Use ' . $calls[$r] . '.']);
        }
        if ($calls[$r] === 'POST' && !ur_auth_post_ok(ur_config())) {
            ur_api_send(403, ['error' => 'This was not sent from our own page, or the page was open too long. Reload it.']);
        }
        // As on the pages: rooms are open to an approved owner, and to a paused one for reading.
        if ($owner && (($r === 'rooms' && !in_array($owner['status'], ['approved', 'suspended'], true)) || (str_starts_with($r, 'soldout-') && $owner['status'] !== 'approved'))) {
            ur_api_send(403, ['error' => 'Your account cannot do this now.']);
        }
        ur_api_send(...ur_api_answer($pdo, $r, $who, $owner, $now));
    } catch (Throwable $e) {
        error_log('ur-api: ' . get_class($e) . ' in ' . $side . ' at ' . basename($e->getFile()) . ':' . $e->getLine());
        ur_api_send(500, ['error' => 'Something went wrong. Nothing was saved.']);
    }
}

/** [status, body] for a call that is allowed. */
function ur_api_answer(PDO $pdo, string $r, string $who, ?array $owner, string $now): array
{
    switch ($r) {
        case 'unread':
            return [200, ['unread' => ur_notices_unread($pdo, $who)]];

        case 'notices':
            return [200, ['unread' => ur_notices_unread($pdo, $who), 'notices' => array_map(
                fn($n) => $n + ['when' => date('j M Y, H:i', strtotime($n['created_at']))], ur_notices($pdo, $who))]];

        case 'read':
            $id = ur_lead_text($_POST, 'id');
            if (($_POST['all'] ?? '') !== '1' && !ctype_digit($id)) {
                return [422, ['error' => 'Send id, or all=1.']];
            }
            return ur_notices_read($pdo, $who, ($_POST['all'] ?? '') === '1' ? null : (int) $id, $now)
                ? [200, ['unread' => ur_notices_unread($pdo, $who)]]
                : [404, ['error' => 'That notification is not one of yours.']];

        case 'overview':
            return [200, ur_ops_figures($pdo, $now)];

        case 'rooms':
            $typed = ur_lead_text($_GET, 'from');
            $from  = $typed === '' ? substr($now, 0, 10) : ur_rooms_from($typed);
            $days  = ur_lead_text($_GET, 'days');
            $days  = $days === '' ? 14 : (ctype_digit($days) && strlen($days) < 4 ? (int) $days : 0);
            if ($from === null || $days < 1 || $days > 31) {
                return [422, ['error' => 'from is a date (2027-02-01), days is 1 to 31.']];
            }
            $stay  = (int) ur_lead_text($_GET, 'stay');
            $rooms = ur_rooms_nights($pdo, $from, $days, $owner['vendor_id'] ?? null, $stay ?: null);
            if ($stay && !$rooms) { // another owner's stay answers exactly like one that does not exist
                $q = $pdo->prepare('SELECT 1 FROM stays WHERE id = ?' . ($owner ? ' AND vendor_id = ' . $owner['vendor_id'] : ''));
                $q->execute([$stay]);
                if (!$q->fetch()) {
                    return [404, ['error' => 'There is no such stay.']];
                }
            }
            if ($owner) { // what the owner sees on their own pages, and no more
                $rooms = array_map(fn($r) => array_intersect_key($r, array_flip(['room_id', 'name', 'unit', 'status', 'total', 'stay_id', 'code', 'nights'])), $rooms);
            }
            return [200, ['from' => $from, 'days' => $days, 'rooms' => $rooms]];

        case 'soldout-add':
            [$errors, $say] = ur_block_add($pdo, $owner['vendor_id'], $_POST, $now);
            return $errors ? [422, ['error' => 'Nothing was saved.', 'fields' => $errors]] : [200, ['said' => $say]];

        case 'soldout-remove':
            $say = ur_block_remove($pdo, $owner['vendor_id'], (int) ur_lead_text($_POST, 'block'), $now);
            return $say === null ? [404, ['error' => 'Those sold-out dates could not be found.']] : [200, ['said' => $say]];
    }
    return [404, ['error' => 'There is no such call.']];
}
