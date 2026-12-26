<?php
/* The founder's panel: /ops/ and /ops/{page}/. The page name arrives in ?p= (see .htaccess and router.php).
   Everything is in private_lib/ops.php and private_lib/ops/. */
require __DIR__ . '/../private_lib/ops.php';
ur_ops_run(is_string($_GET['p'] ?? '') ? ($_GET['p'] ?? '') : '');
