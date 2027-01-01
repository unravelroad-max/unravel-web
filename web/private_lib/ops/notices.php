<?php
/* /ops/notices/: what happened, newest first, for whoever is logged in. */
$who = ur_actor()['who'];
if ($post) {
    ur_notices_read($pdo, $who, ($_POST['do'] ?? '') === 'all' ? null : (int) ur_lead_text($_POST, 'id'), $now)
        ? ur_ops_go('notices')
        : ur_ops_stop(404, 'Not found', 'That notification is not one of yours.');
}
ur_ops_start('Notifications');
ur_dash_notices($pdo, $who, '/ops/');
ur_ops_end();
