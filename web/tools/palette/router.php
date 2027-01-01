<?php
/* The same site in the second palette (palette.css here). Local preview only, from web/:
     php -S 127.0.0.1:8020 -t public_html tools/palette/router.php
   Every page is the live code; public pages only get one more stylesheet. /ops/ and /partner/ dashboards keep their colours. */
declare(strict_types=1);

if (PHP_SAPI !== 'cli-server') {
    http_response_code(404);
    exit;
}
$p = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if ($p === '/palette.css') {
    header('Content-Type: text/css; charset=utf-8');
    header('Cache-Control: no-cache');
    readfile(__DIR__ . '/palette.css');
    return true;
}
// Windows: public_html/router.php compares paths with "/" and would answer 404 for every static file.
if (preg_match('#^/[^:\\\\]+\.(css|js|svg|woff2|png|jpg|webp|avif|ico|webmanifest|txt|xml)$#i', $p)
    && !str_contains($p, '/.') && is_file($_SERVER['DOCUMENT_ROOT'] . $p)) {
    return false;
}
ob_start(function (string $out) use ($p): string {
    if (str_starts_with($out, "\x1f\x8b")) { // the site's router has already gzipped the page
        $out = (string) gzdecode($out);
        header_remove('Content-Encoding');
    }
    return str_contains($out, '/assets/css/brand.css') && !preg_match('#^/(ops|partner)/#', $p) // there colours mean a status
        ? str_replace('</head>', '<link rel="stylesheet" href="/palette.css">' . "\n</head>", $out)
        : $out;
});
return require $_SERVER['DOCUMENT_ROOT'] . '/router.php';
