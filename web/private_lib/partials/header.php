<?php
/* Site header. Phones: logo, "Plan my trip", Menu. Desktop (from 1024 px, where it stays on screen): logo,
   links, WhatsApp, "Plan my trip". "Plan my trip" is printed twice, once for each layout, so that the
   order in the source is the order on screen in both; base.css shows one of the two. */
$page = ur_page();
$nav  = ['/plans/' => 'Plans', '/trips/' => 'Trips', '/how-it-works/' => 'How it works', '/about/' => 'About', '/partners/' => 'For hotels'];
if (!empty(ur_config()['stays_nav'])) { // off until /stays/ has enough visited stays (config.sample.php)
    $nav = ['/plans/' => 'Plans', '/trips/' => 'Trips', '/stays/' => 'Stays'] + $nav;
}
?>
<header class="ur-header">
  <div class="ur-header__in">
    <a class="ur-header__logo" href="/"<?= $page['path'] === '/' ? ' aria-current="page"' : '' ?>><img src="<?= e(ur_asset('/assets/brand/logo.svg')) ?>" alt="<?= e(UR_NAME) ?>, home" width="134" height="56"></a>
    <a class="ur-btn ur-btn--secondary ur-btn--sm ur-header__plan" href="#quote" data-quote-open>Plan my trip</a>
    <button type="button" class="ur-header__menu" data-menu-toggle data-js aria-expanded="false" aria-controls="ur-nav">Menu</button>
    <nav class="ur-header__nav" id="ur-nav" aria-label="Main">
<?php foreach ($nav as $href => $label): // this page: "page"; a page inside this section (a trip): "true" ?>
      <a href="<?= e($href) ?>"<?= $page['path'] === $href ? ' aria-current="page"' : (str_starts_with($page['path'], $href) ? ' aria-current="true"' : '') ?>><?= e($label) ?></a>
<?php endforeach; ?>
      <a class="ur-wa-link" href="<?= e(ur_wa($page['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>
    </nav>
    <a class="ur-btn ur-btn--secondary ur-btn--sm ur-header__cta" href="#quote" data-quote-open>Plan my trip</a>
  </div>
</header>
