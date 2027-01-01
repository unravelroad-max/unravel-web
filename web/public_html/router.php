<?php
/* Local preview only: `php -S 127.0.0.1:8000 -t public_html public_html/router.php`.
   It does what .htaccess does on the host: clean URLs, 404s, security headers, caching, gzip.
   On the host this file is never reached through a clean URL and answers 404 if opened directly. */
declare(strict_types=1);

if (PHP_SAPI !== 'cli-server') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../private_lib/site.php';

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-" . base64_encode(hash('sha256', UR_INLINE_JS, true))
    . "'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'");

$pages = [
    '/'                     => 'index.php',
    '/trips/'               => 'trips.php',
    '/custom-trip/'         => 'custom-trip.php',
    '/how-it-works/'        => 'how-it-works.php',
    '/about/'               => 'about.php',
    '/cancellation-policy/' => 'cancellation-policy.php',
    '/payment-terms/'       => 'payment-terms.php',
    '/privacy/'             => 'privacy.php',
    '/thank-you/'           => 'thank-you.php',
    '/stays/'               => 'stays.php',
    '/partners/'            => 'partners.php',
    '/plan-my-trip/'        => 'plan-my-trip.php',
    '/plans/'               => 'plans.php',
    '/partner/'             => 'partner.php',
    '/ops/'                 => 'ops.php',
];

$run = function (string $file): bool {
    header('Cache-Control: no-cache');
    ob_start('ob_gzhandler');
    chdir(__DIR__);
    require __DIR__ . '/' . $file;
    return true;
};

if (isset($pages[$path])) {
    return $run($pages[$path]);
}
if (isset($pages[$path . '/'])) { // "/trips" becomes "/trips/"
    header('Location: ' . $path . '/', true, 301);
    return true;
}
if (preg_match('#^/trips/([a-z0-9-]+)(/?)$#', $path, $m)) {
    if ($m[2] === '') {
        header('Location: ' . $path . '/', true, 301);
        return true;
    }
    $_GET['slug'] = $m[1];
    return $run('trip.php');
}
if (preg_match('#^/stays/([a-z0-9-]+)(/?)$#', $path, $m)) {
    if ($m[2] === '') {
        header('Location: ' . $path . '/', true, 301);
        return true;
    }
    $_GET['code'] = $m[1];
    return $run('stay.php');
}
if (preg_match('#^/plans/([a-z-]+)(?:/([a-z-]+))?(/?)$#', $path, $m)) { // a state, or one plan in it
    if ($m[3] === '') {
        header('Location: ' . $path . '/', true, 301);
        return true;
    }
    $_GET['region'] = $m[1];
    $_GET['plan']   = $m[2];
    return $run('plans.php');
}
if (preg_match('#^/(partner|ops)/([a-z-]+)(/?)$#', $path, $m)) { // the owner dashboard and the founder's panel
    if ($m[3] === '') {
        header('Location: ' . $path . '/', true, 301);
        return true;
    }
    $_GET['p'] = $m[2];
    return $run($m[1] . '.php');
}
if (in_array($path, ['/api/lead.php', '/api/bunny.php', '/api/ops.php', '/api/partner.php'], true)) {
    header('Cache-Control: no-store');
    chdir(__DIR__ . '/api');
    require __DIR__ . $path;
    return true;
}

/* Static files: never a dotfile, never PHP source, never anything outside public_html. */
$types = [
    'css' => 'text/css; charset=utf-8', 'js' => 'text/javascript; charset=utf-8', 'svg' => 'image/svg+xml',
    'woff2' => 'font/woff2', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'webp' => 'image/webp', 'avif' => 'image/avif',
    'ico' => 'image/x-icon', 'webmanifest' => 'application/manifest+json', 'txt' => 'text/plain; charset=utf-8',
    'xml' => 'application/xml; charset=utf-8',
];
$ext  = strtolower(pathinfo($path, PATHINFO_EXTENSION));
$file = realpath(__DIR__ . $path);
if (isset($types[$ext]) && $file && str_starts_with($file, __DIR__ . DIRECTORY_SEPARATOR) && !str_contains($path, '/.') && is_file($file)) {
    header('Content-Type: ' . $types[$ext]);
    header('Cache-Control: ' . (str_starts_with($path, '/assets/') ? 'public, max-age=2592000' : 'public, max-age=86400'));
    if (in_array($ext, ['css', 'js', 'svg', 'txt', 'xml', 'webmanifest'], true)) {
        ob_start('ob_gzhandler');
    }
    readfile($file);
    return true;
}

http_response_code(404);
return $run('404.php');
