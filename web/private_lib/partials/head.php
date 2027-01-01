<?php
/* <head> and the opening <body>. Reads ur_page(). */
$page  = ur_page();
$url   = UR_ORIGIN . $page['path'];
$fonts = ['anek-latin-var'];
if ($page['family'] === 'road') {
    $fonts[] = 'besley-latin-var'; // the display face of road pages; other pages never fetch it
}
?>
<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($page['title']) ?></title>
<meta name="description" content="<?= e($page['description']) ?>">
<?php if ($page['noindex']): ?>
<meta name="robots" content="noindex">
<?php else: ?>
<link rel="canonical" href="<?= e($url) ?>">
<?php endif; ?>
<meta property="og:type" content="website">
<meta property="og:site_name" content="<?= e(UR_NAME) ?>">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="<?= e($page['title']) ?>">
<meta property="og:description" content="<?= e($page['description']) ?>">
<meta property="og:url" content="<?= e($url) ?>">
<meta property="og:image" content="<?= e(UR_ORIGIN . $page['image']) ?>">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="<?= e(UR_NAME) ?>">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#F8EFE2">
<?php foreach ($fonts as $font): ?>
<link rel="preload" href="/assets/fonts/<?= e($font) ?>.woff2" as="font" type="font/woff2" crossorigin>
<?php endforeach; ?>
<?php if ($page['intro']): // the intro: its gate must run before the first paint, so it is not deferred (see intro-gate.js) ?>
<script src="<?= e(ur_asset('/assets/js/intro-gate.js')) ?>" data-intro-src="<?= e(ur_asset('/assets/js/intro.js')) ?>"></script>
<link rel="stylesheet" href="<?= e(ur_asset('/assets/css/intro.css')) ?>">
<?php endif; ?>
<?php foreach (array_merge(['base'], $page['css']) as $name): $href = ur_asset('/assets/css/' . $name . '.css'); ?>
<?= $href ? '<link rel="stylesheet" href="' . e($href) . '">' : '<!-- not built yet: ' . e($name) . '.css -->' ?>

<?php endforeach; ?>
<?php if ($page['head_js'] !== ''): ?>
<script src="<?= e(ur_asset('/assets/js/' . $page['head_js'] . '.js')) ?>"></script>
<?php endif; ?>
<script><?= UR_INLINE_JS ?></script>
<?php foreach ($page['jsonld'] as $ld): ?>
<script type="application/ld+json"><?= json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?></script>
<?php endforeach; ?>
</head>
<body data-family="<?= e($page['family']) ?>">
<?php if ($page['intro']) { require __DIR__ . '/intro.php'; } ?>
<a class="ur-skip" href="#main">Skip to content</a>
