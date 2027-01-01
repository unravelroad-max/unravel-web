<?php
/* /ops/login/. The checking is in ur_ops_run(); $err is set there. */
ur_ops_start('Log in', $err, '', 'For the founder and the team.');
?>
<form class="ops-form" method="post" action="/ops/login/">
  <?= ur_ops_csrf() ?>
  <?= ur_ops_field('ops-user', 'Email or user name', 'user', '', ['attrs' => 'autocomplete="username" autocapitalize="none" required']) ?>
  <?= ur_ops_field('ops-pass', 'Password', 'pass', '', ['type' => 'password', 'attrs' => 'autocomplete="current-password" required']) ?>
  <p><button class="ur-btn ur-btn--primary">Log in</button></p>
  <p class="ur-hint">Forgot your password? Ask the founder to send you a new link.</p>
</form>
<?php
ur_ops_end();
