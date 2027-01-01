<?php
/* All trips, on the compass idea (step B2): a dial with each place at its true bearing from the chosen
   starting city, and a ledger where the place name, set very large, is the picture.
   ?hub=delhi re-aims everything; ?couple=1 and ?group=1 filter the ledger. Both work with no JavaScript. */
require __DIR__ . '/../private_lib/render.php';
require __DIR__ . '/../private_lib/plans.php';
require __DIR__ . '/../private_lib/pages/trip-open.php'; // the compass helpers (cp_*); it prints nothing here

$m      = cp_model();
$trips  = ur_packages();
$who    = array_keys(array_intersect_key(CP_TYPES, $_GET));       // the "Who's travelling" filter
$shown  = fn(array $p): bool => !$who || count($who) === count(CP_TYPES) || $p['status'] === 'waitlist' || in_array($p['type'], $who, true);
$open   = array_filter($trips, fn($p) => $p['status'] !== 'waitlist' && $shown($p));
$active = array_key_first(array_intersect_key($m['places'], array_column($open ?: $trips, null, 'slug'))) ?? '';
$at     = $m['places'][$active] ?? null;
$waBase = 'Hi Unraveled Road, I’d like to plan a trip';
$q      = cp_q($m);

ur_page_start([
    'title'       => 'Trips | Unraveled Road',
    'description' => 'Goa, Kashmir and Jaisalmer from February 2027. Meghalaya is coming. Price on request: we quote for your exact dates in 24 hours.',
    'family'      => 'compass',
    'path'        => '/trips/',
    'css'         => ['brand', 'plans', 'compass'],
    'js'          => ['compass', 'scenes', 'photos'],
    'head_js'     => 'nav-gate',
    'wa_text'     => $waBase . ($m['explicit'] ? ', starting from ' . $m['label'] : '') . '.',
]);
?>
<div class="cp cp--trips" data-cp="<?= cp_data($m, $active, $waBase) ?>">
<form id="cp-form" method="get" action="/trips/" hidden></form>

<section class="cp-top">
  <div class="ur-wrap cp-grid">
    <h1 class="cp-title" data-rise>Three trips open. A&nbsp;fourth on the way.</h1>
    <p class="ur-lede cp-lede">Price on request — we quote for your exact dates in 24 hours. <a href="/plans/">See day-by-day plans for every state</a>.</p>

    <div class="cp-who">
      <fieldset class="cp-pick"><legend class="cp-pick__l">Who’s travelling?</legend>
        <div class="ur-chips">
<?php foreach (['couple' => 'Couples', 'group' => 'Small groups'] as $key => $label): ?>
          <label class="ur-chip"><input type="checkbox" name="<?= $key ?>" value="1" form="cp-form" data-cp-who="<?= $key ?>"<?= in_array($key, $who, true) ? ' checked' : '' ?>><span><?= $label ?></span></label>
<?php endforeach; ?>
          <button type="button" class="ur-chip cp-wf" aria-expanded="true" aria-controls="cp-wf-note" data-cp-wf><span>Women-first<i aria-hidden="true"></i></span></button>
        </div>
      </fieldset>
      <p class="cp-wf-note" id="cp-wf-note">Women-first trips — coming with a named female trip captain. <a href="<?= e(ur_wa('Hi Unraveled Road, please add me to the women-first list.')) ?>">Join the list</a>.</p>
    </div>

    <div class="cp-side">
      <div class="cp-dial"><?php cp_dial($m, $active, array_map(fn($slug) => '#trip-' . $slug, array_combine(array_keys($m['places']), array_keys($m['places']))), array_column(array_filter($trips, fn($p) => !$shown($p)), 'slug')); ?></div>
      <div class="cp-from">
        <?php cp_hub_chips($m, 'cp-form'); ?>

        <button type="submit" form="cp-form" class="ur-btn ur-btn--ghost cp-nojs">Update</button>
<?php if ($at): ?>
        <p class="cp-read" aria-hidden="true">
          <span class="cp-read__n" data-cp-name="@"><?= e($at['name']) ?></span>
          <span class="cp-read__dir"><span data-cp-dir="@"><?= e($at[$m['hub']][2]) ?></span> · <span class="cp-fig"><span data-cp-deg="@"><?= $at[$m['hub']][0] ?></span>°</span></span>
          <span class="cp-read__km">about <span class="cp-fig" data-cp-km="@"><?= number_format($at[$m['hub']][1]) ?></span> km in a straight line</span>
        </p>
<?php endif; ?>
      </div>
      <p class="ur-actions cp-cta"><a class="ur-btn ur-btn--primary" href="#quote" data-quote-open>Get my quote</a>
        <a class="ur-wa-link" href="<?= e(ur_wa(ur_page()['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
    </div>

    <p class="cp-status ur-muted" role="status" data-cp-status><?= $who && count($who) < count(CP_TYPES) ? 'Showing ' . count($open) . ' of ' . count(array_filter($trips, fn($p) => $p['status'] !== 'waitlist')) . ' open trips.' : '' ?></p>

<?php if ($at): /* Phones: comes down from the top once a row's top has passed under it (compass.js), and names that row. */ ?>
    <div class="cp-strip" aria-hidden="true" data-cp-strip><div class="cp-strip__in">
      <svg viewBox="-24 -24 48 48" focusable="false"><circle class="cp-d-face" r="22"/><circle class="cp-strip__t" r="18" pathLength="360" stroke-dasharray="1.5 28.5" stroke-dashoffset=".75"/>
        <g class="cp-needle" data-cp-needle style="transform:rotate(<?= $at[$m['hub']][0] ?>deg)"><path class="cp-needle__n" d="M0-16-3 0H3Z"/><path class="cp-needle__s" d="M0 12-3 0H3Z"/></g><circle class="cp-d-cap" r="2"/></svg>
      <p><b data-cp-name="@"><?= e($at['name']) ?></b> <span><span data-cp-dir="@"><?= e($at[$m['hub']][2]) ?></span> · <span class="cp-fig"><span data-cp-deg="@"><?= $at[$m['hub']][0] ?></span>°</span> · about <span class="cp-fig" data-cp-km="@"><?= number_format($at[$m['hub']][1]) ?></span> km from <span data-cp-hub><?= e($m['label']) ?></span></span></p>
    </div></div>
<?php endif; ?>

    <ol class="cp-ledger">
<?php foreach ($trips as $p):
    $slug = $p['slug'];
    $pl   = $m['places'][$slug] ?? null;
    $soon = $p['status'] === 'waitlist';
    [$place, $kind] = cp_name($p);
    $type = CP_TYPES[$p['type']] ?? '';
?>
      <li class="cp-row<?= $soon ? ' cp-row--soon' : '' ?><?= $slug === $active ? ' is-aim' : '' ?>" id="trip-<?= e($slug) ?>" data-cp-row="<?= e($slug) ?>" data-type="<?= e($p['type']) ?>"<?= $shown($p) ? '' : ' hidden' ?>>
<?php if ($pl): ?>
        <p class="cp-row__facts"><span class="cp-row__dir"><span data-cp-dir="<?= e($slug) ?>"><?= e($pl[$m['hub']][2]) ?></span> · <span class="cp-fig"><span data-cp-deg="<?= e($slug) ?>"><?= $pl[$m['hub']][0] ?></span>°</span></span>
          <span class="cp-row__km">about <span class="cp-fig" data-cp-km="<?= e($slug) ?>"><?= number_format($pl[$m['hub']][1]) ?></span> km in a straight line from <span data-cp-hub><?= e($m['label']) ?></span></span></p>
<?php endif; ?>
        <h2 class="cp-row__h"><span class="cp-name<?= $soon ? ' cp-name--soon' : '' ?>" data-cp-letters><?= e($place) ?></span><?php if ($kind !== ''): ?> <span class="cp-kind"><?= e($kind) ?></span><?php endif; ?></h2>
        <?php cp_ground($slug); ?>

        <div class="cp-row__body" data-reveal-group>
          <p class="cp-row__len" data-reveal><?php if ($len = implode(' · ', array_filter([ur_trip_length($p), $type]))): ?><span><?= e($len) ?></span> <?php endif; ?><span class="cp-geo"><?= e(trim(($pl['geo'] ?? '') . ($soon ? ' Not open for booking yet.' : ''))) ?></span></p>
          <p class="ur-badges" data-reveal><?php foreach (ur_trip_badges($p) as $b): ?><span class="ur-badge<?= $soon ? ' ur-badge--soon' : '' ?>"><?= e($b) ?></span> <?php endforeach; ?></p>
          <p class="cp-row__act" data-reveal>
<?php if ($soon): ?>
            <a class="ur-btn ur-btn--ghost" href="/trips/<?= e($slug) ?>/">Join the waitlist<span class="ur-vh"> for <?= e($p['title']) ?></span></a>
<?php else: ?>
            <a class="ur-btn ur-btn--ghost" href="#quote" data-quote-open data-package="<?= e($slug) ?>">Get my quote<span class="ur-vh"> for <?= e($p['title']) ?></span></a>
            <a class="cp-more" href="/trips/<?= e($slug) ?>/<?= e($q) ?>" data-cp-keep aria-label="See this trip: <?= e($p['title']) ?>">See this trip <?= ur_icon('arrow') ?></a>
<?php endif; ?>
          </p>
        </div>
      </li>
<?php endforeach; ?>
    </ol>

    <p class="cp-empty" data-cp-empty<?= $open ? ' hidden' : '' ?>>Nothing for this yet. <a href="/custom-trip/">Tell us what you want →</a></p>
    <p class="cp-cap ur-muted">Bearings and straight-line distances from <span data-cp-hub><?= e($m['label']) ?></span> to <?= e(cp_cities($m)) ?>, rounded. They are approximate, and they are not travel distances. A compass, not a route.</p>
    <section class="cp-see" aria-labelledby="see-h">
      <h2 id="see-h">See them day by day</h2>
      <ul class="pl-grid">
<?php foreach (PL_TRIP as $s) { $d = pl_plans()[$s]; pl_card("/plans/{$d['region']}/$s/", $s, "p-$s", $d['title'], pl_length($d), 'h3'); } ?>
      </ul>
      <p><a class="ur-btn ur-btn--ghost" href="/plans/">See every plan</a></p>
      <?php pl_credits(array_values(PL_TRIP)); ?>
    </section>
  </div>
</section>
</div>
<?php ur_closing();
ur_page_end();
