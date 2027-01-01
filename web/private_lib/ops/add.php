<?php
/* /ops/add/: put a hotel we found on the list, and invite it by email if we have its address. */
$err = null;
if ($post) {
    $err = ur_ops_try($pdo, function () use ($pdo, $cfg, $now): ?string {
        if (($_POST['do'] ?? '') !== 'add' && ($_POST['do'] ?? '') !== 'invite') {
            return 'That is not something this page can do.';
        }
        $row = ur_ops_vendor_read();
        if (is_string($row)) {
            return $row;
        }
        if ($_POST['do'] === 'invite' && $row['email'] === null) {
            return 'Enter the hotel’s email address to invite it.';
        }
        $pdo->prepare('INSERT INTO vendors (' . implode(', ', array_keys($row)) . ') VALUES (' . implode(', ', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
        $id = (int) $pdo->lastInsertId();
        ur_vendor_event($pdo, $id, 'Added by us.', $now);
        ur_ops_go('owner', ['id' => $id], 'Added. ' . ($_POST['do'] === 'invite' ? ur_ops_invite_send($pdo, $cfg, $id, $now) : 'Not invited yet.'));
    });
    http_response_code(422);
}
ur_ops_start('Add a hotel', $err, '/ops/add/', 'The invitation is a private link that works for ' . UR_OPS_INVITE_DAYS . ' days. They send us their details, and we still approve them.');
?>
<form class="ur-panel ops-form ops-block ops-mid" method="post" action="/ops/add/"><?= ur_ops_csrf() ?>
  <?= ur_ops_vendor_fields($post ? array_filter($_POST, 'is_string') : []) ?>
  <p class="ops-row"><button class="ur-btn ur-btn--primary" name="do" value="invite">Add and send the invitation</button>
    <button class="ur-btn ur-btn--ghost" name="do" value="add">Only add</button></p>
</form>
<?php
ur_ops_end();
