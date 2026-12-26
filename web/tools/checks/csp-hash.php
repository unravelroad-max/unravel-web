<?php
/* Checks that the script hash in .htaccess matches the inline script in site.php. Run: php tools/checks/csp-hash.php */
require __DIR__ . '/../../private_lib/site.php';
$hash = base64_encode(hash('sha256', UR_INLINE_JS, true));
$ok   = str_contains(file_get_contents(__DIR__ . '/../../public_html/.htaccess'), "'sha256-$hash'");
echo $ok ? "ok: .htaccess carries sha256-$hash\n" : "MISMATCH: put 'sha256-$hash' in the Content-Security-Policy line of public_html/.htaccess\n";
exit($ok ? 0 : 1);
