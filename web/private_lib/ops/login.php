<?php
/* /ops/login/. The checking is in ur_ops_run(); $err is set there. */
ur_ops_start('Log in', $err);
?>
<form class="ops-form ops-narrow" method="post" action="/ops/login/">
  <?= ur_ops_csrf() ?>
  <?= ur_ops_field('ops-user', 'User name', 'user', '', ['attrs' => 'autocomplete="username" autocapitalize="none" required']) ?>
  <?= ur_ops_field('ops-pass', 'Password', 'pass', '', ['type' => 'password', 'attrs' => 'autocomplete="current-password" required']) ?>
  <p><button class="ur-btn ur-btn--secondary">Log in</button></p>
</form>
<?php
ur_ops_end();
