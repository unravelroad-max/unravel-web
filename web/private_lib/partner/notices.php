<?php
/* /partner/notices/  What we told this owner: their account, their prices, their rooms. */
$who = 'owner:' . $owner['vendor_id'];
if ($isPost) {
    if (!ur_notices_read($pdo, $who, ($_POST['do'] ?? '') === 'all' ? null : (int) ur_lead_text($_POST, 'id'), $now)) {
        ur_partner_stop(404, 'Not found', 'That notification is not one of yours.', $owner, 'notices');
    }
    ur_partner_done('/partner/notices/', '');
}
ur_partner_page_start(['title' => 'Notifications', 'p' => 'notices', 'owner' => $owner, 'wide' => true]);
echo '<h1 class="pt-h1">Notifications</h1>';
ur_dash_notices($pdo, $who, '/partner/');
ur_partner_page_end();
