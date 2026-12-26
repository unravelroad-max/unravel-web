<?php
/* Test server for the intro, only until public_html/index.php opts in itself:
     php -S 127.0.0.1:8024 -t public_html tools/checks/intro/router.php     (from web/)
   It is the real router.php, with one difference: the home page is the real index.php as it is on disk
   right now, run with 'intro' => true added to its ur_page_start() call. Nothing is written anywhere.
   Once index.php carries the option this file changes nothing; use the normal router then. */
$pub  = dirname(__DIR__, 3) . '/public_html';
$home = file_get_contents($pub . '/index.php');
if (str_contains($home, "'intro'")) {
    return require $pub . '/router.php';
}
// Both files are run from memory, so __DIR__ is written out and the strict_types line (first statement only) goes.
$mem = fn(string $php) => '?>' . preg_replace('/^declare\(strict_types=1\);$/m', '', str_replace('__DIR__', var_export($pub, true), $php));
$GLOBALS['ur_intro_home'] = $mem(preg_replace('/ur_page_start\(\[/', "ur_page_start(['intro' => true,", $home, 1));
$router = preg_replace("#require \S+ \. '/' \. \\\$file;#", "if (\$file === 'index.php') { eval(\$GLOBALS['ur_intro_home']); } else { $0 }", file_get_contents($pub . '/router.php'), 1, $n);
if ($n !== 1) {
    http_response_code(500);
    exit('tools/checks/intro/router.php no longer matches public_html/router.php');
}
return eval($mem($router));
