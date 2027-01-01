<?php
/* Not found. A small road moment: the road loops back. */
require_once __DIR__ . '/../private_lib/render.php';
http_response_code(404);
ur_page_start([
    'title'   => 'Page not found | Unraveled Road',
    'family'  => 'road',
    'css'     => ['brand', 'road'],
    'js'      => ['road'],
    'noindex' => true,
]);
$in  = 'M-12 178C80 178 196 184 254 168C312 152 330 96 292 66C256 38 206 60 210 102C212 124 190 132 150 134';
$out = 'M150 134C100 136 40 134 -12 132';
$off = 'M-12 178H-2400M-12 132H-2400'; // both ends run off the left edge of the screen
?>
<section class="ur-section">
  <div class="ur-wrap rd-moment">
    <svg class="rd-art" viewBox="0 0 360 200" data-rd-drive aria-hidden="true" focusable="false">
      <path class="rd-s-line" stroke-width="2.5" d="M40 60q20-9 40 0M120 86q16-7 32 0"/>
      <path class="rd-bed" d="<?= $in ?>"/><path class="rd-bed" d="<?= $out . $off ?>"/><path class="rd-mid" d="<?= $in . $out . $off ?>"/>
      <g class="rd-pop"><path class="rd-s-navy" stroke-width="3" d="M262 122V92"/><circle class="rd-f-paper" cx="262" cy="96" r="15"/><circle class="rd-s-navy" stroke-width="3" cx="262" cy="96" r="15"/><path class="rd-s-navy" stroke-width="3" d="M253 96h18"/></g>
      <g class="rd-car" transform="translate(150 134) rotate(177)"><image href="<?= e(ur_asset('/assets/img/road/car.svg')) ?>" x="-24" y="-14" width="48" height="28"/></g>
    </svg>
    <div>
      <h1 data-rise>This road isn’t on our map.</h1>
      <p class="ur-lede">The page you asked for does not exist.</p>
      <p class="ur-actions" data-bar-after><a class="ur-btn ur-btn--secondary" href="/">Back to the start</a> <a class="ur-btn ur-btn--ghost" href="/trips/">See the trips</a></p>
    </div>
  </div>
</section>
<?php ur_page_end();
