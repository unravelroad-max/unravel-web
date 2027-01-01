<?php
/* Compass pages (step B2). Two things live here because B2 owns only this file and trips.php:
   1. the compass helpers (cp_*): starting city, bearings, the dial. trips.php includes this file for them;
   2. the page for one trip that is open for enquiries. It gets $trip from public_html/trip.php.
   Included with no $trip, the file only defines the helpers and returns. */
declare(strict_types=1);

/* Reference points. A trip is measured to one city, in a straight line. The cities are our choice,
   not trip stops: the pages say so. Coordinates are decimal degrees (north, east). */
const CP_HUBS = [
    'jaipur' => ['Jaipur', 26.9124, 75.7873],
    'delhi'  => ['Delhi', 28.6139, 77.2090],
];
const CP_PLACES = [ // slug => [reference city, lat, lon, one true line of geography]
    'goa-couple-getaway'    => ['Panaji', 15.4909, 73.8278, 'On the Arabian Sea.'],
    'kashmir-couple'        => ['Srinagar', 34.0837, 74.7973, 'In the Himalaya.'],
    'jaisalmer-desert-camp' => ['Jaisalmer', 26.9157, 70.9083, 'In the Thar Desert.'],
    'meghalaya'             => ['Shillong', 25.5788, 91.8933, 'In the Khasi, Garo and Jaintia hills.'],
];
const CP_TYPES = ['couple' => 'Couple', 'group' => 'Small group'];
const CP_FOR   = ['couple' => 'Couples', 'group' => 'Small groups']; // the words on the "Who's travelling?" chips

/** Great-circle bearing (whole degrees) and distance (nearest 10 km) on a sphere of radius 6371 km. */
function cp_measure(float $lat1, float $lon1, float $lat2, float $lon2): array
{
    [$a1, $a2, $dl] = [deg2rad($lat1), deg2rad($lat2), deg2rad($lon2 - $lon1)];
    $deg = rad2deg(atan2(sin($dl) * cos($a2), cos($a1) * sin($a2) - sin($a1) * cos($a2) * cos($dl)));
    $km  = 2 * 6371 * asin(sqrt(sin(($a2 - $a1) / 2) ** 2 + cos($a1) * cos($a2) * sin($dl / 2) ** 2));
    $deg = ((int) round($deg) + 360) % 360;
    $dir = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'][(int) round($deg / 45) % 8];
    return [$deg, (int) (round($km / 10) * 10), $dir];
}

/** "Goa Couple Getaway" becomes ['Goa', 'Couple Getaway']: the place is the picture, the rest is the kind. */
function cp_name(array $p): array
{
    $place = (string) ($p['region'] ?: $p['title']);
    $rest  = str_starts_with($p['title'], $place) ? trim(substr($p['title'], strlen($place))) : ($p['title'] === $place ? '' : $p['title']);
    return [$place, $rest];
}

/**
 * Everything a compass page needs: the starting city and each place measured from every city.
 * $allowed: the hub keys this page offers (a trip's own hubs), in order.
 * `explicit` is true only when the visitor chose the city (?hub= is in the address).
 */
function cp_model(array $allowed = []): array
{
    $hubs = array_intersect_key(CP_HUBS, array_flip($allowed ?: array_keys(CP_HUBS))) ?: CP_HUBS;
    $get  = is_string($_GET['hub'] ?? null) ? $_GET['hub'] : '';
    $hub  = isset($hubs[$get]) ? $get : array_key_first($hubs);
    $places = [];
    foreach (ur_packages() as $p) {
        if (!isset(CP_PLACES[$p['slug']])) {
            continue; // a trip we have no reference point for is listed, but not put on the dial
        }
        [$city, $lat, $lon, $geo] = CP_PLACES[$p['slug']];
        $row = ['name' => cp_name($p)[0], 'city' => $city, 'geo' => $geo, 'soon' => $p['status'] === 'waitlist'];
        foreach ($hubs as $key => $h) {
            $row[$key] = cp_measure($h[1], $h[2], $lat, $lon);
        }
        $places[$p['slug']] = $row;
    }
    return ['hub' => $hub, 'explicit' => isset($hubs[$get]), 'label' => $hubs[$hub][0], 'hubs' => array_map(fn($h) => $h[0], $hubs), 'places' => $places];
}

/** The query string that carries the visitor's choices to the next page: '?hub=delhi' or ''. */
function cp_q(array $m): string
{
    return $m['explicit'] ? '?hub=' . $m['hub'] : '';
}

/** What compass.js reads. */
function cp_data(array $m, string $active, string $wa): string
{
    $places = array_map(fn($p) => array_diff_key($p, ['city' => 1, 'geo' => 1]), $m['places']);
    return e(json_encode(['hub' => $m['hub'], 'explicit' => $m['explicit'], 'active' => $active, 'wa' => $wa, 'hubs' => $m['hubs'], 'places' => $places], JSON_UNESCAPED_UNICODE));
}

/** The reference cities as a phrase: "Panaji, Srinagar, Jaisalmer and Shillong". */
function cp_cities(array $m): string
{
    $c = array_column($m['places'], 'city');
    $last = array_pop($c);
    return $c ? implode(', ', $c) . ' and ' . $last : (string) $last;
}

/** Starting-city chips. Real radios in the GET form $form, so the choice works with no JavaScript. */
function cp_hub_chips(array $m, string $form): void
{
    echo '<fieldset class="cp-pick"><legend class="cp-pick__l">Starting from</legend><div class="ur-chips">';
    foreach ($m['hubs'] as $key => $label) {
        echo '<label class="ur-chip"><input type="radio" name="hub" value="' . e($key) . '" form="' . e($form) . '" data-cp-hubpick'
            . ($key === $m['hub'] ? ' checked' : '') . '><span>' . e($label) . '</span></label>';
    }
    echo '</div></fieldset>';
}

/**
 * The dial. Every place sits on the bezel at its bearing from the chosen city; the needle points at $active.
 * $links: slug => href. A place with a link is a link (trips page); with no links the dial is a drawing
 * and only $active is named (trip page).
 * $off: slugs the "Who's travelling" filter has taken out of the ledger: dimmed, and their links are out of use.
 */
function cp_dial(array $m, string $active, array $links = [], array $off = []): void
{
    $hub = $m['hub'];
    $at  = $m['places'][$active][$hub][0] ?? 0;
    // Names in the lower part of the dial are set on a reversed arc so they still read left to right.
    $low = fn(int $deg): bool => $deg > 112 && $deg < 248;
    ?>
<svg class="cp-dial__svg" viewBox="-200 -200 400 400" <?= $links ? 'role="group" aria-label="Compass: each trip at its direction"' : 'aria-hidden="true"' ?> focusable="false">
  <defs>
<path id="cp-arc-t" d="M-167 0A167 167 0 0 1 167 0"/>
<path id="cp-arc-b" d="M182 0A182 182 0 0 0 -182 0"/>
<path id="cp-pt" d="M0-60 11-11 0 0Z"/>
  </defs>
  <g aria-hidden="true">
<circle class="cp-d-bezel" r="197"/>
<circle class="cp-d-face" r="153"/>
<circle class="cp-d-ring" r="104"/>
<g class="cp-d-ticks">
<?php for ($i = 0; $i < 72; $i++): $len = $i % 18 === 0 ? 17 : ($i % 6 === 0 ? 12 : ($i % 3 === 0 ? 8 : 5)); ?>
  <path class="cp-tick<?= $i % 6 === 0 ? ' cp-tick--b' : '' ?>" d="M0-147v<?= $len ?>" transform="rotate(<?= $i * 5 ?>)"/>
<?php endfor; ?>
</g>
<g class="cp-d-nums">
<?php foreach ([30, 60, 120, 150, 210, 240, 300, 330] as $n): $t = deg2rad($n); ?>
  <text x="<?= round(119 * sin($t), 1) ?>" y="<?= round(-119 * cos($t) + 4, 1) ?>"><?= $n ?></text>
<?php endforeach; ?>
  <text class="cp-d-card" y="-109">N</text><text class="cp-d-card" x="115" y="6.5">E</text><text class="cp-d-card" y="122">S</text><text class="cp-d-card" x="-115" y="6.5">W</text>
</g>
<g class="cp-d-rose">
<?php foreach ([45, 135, 225, 315, 0, 90, 180, 270] as $r): $s = $r % 90 ? ' scale(.6)' : ''; ?>
  <use href="#cp-pt" class="cp-d-rose__a" transform="rotate(<?= $r ?>)<?= $s ?>"/><use href="#cp-pt" class="cp-d-rose__b" transform="rotate(<?= $r ?>)<?= $s ?> scale(-1 1)"/>
<?php endforeach; ?>
</g>
  </g>
<?php foreach ($m['places'] as $slug => $p):
$deg  = $p[$hub][0];
$href = $links[$slug] ?? '';
$gone = in_array($slug, $off, true);
$cls  = 'cp-mark' . ($p['soon'] ? ' cp-mark--soon' : '') . ($slug === $active ? ' is-on' : '') . ($gone ? ' is-off' : '');
$text = $links || $slug === $active
    ? '<text class="cp-mark__t"><textPath href="#cp-arc-' . ($low($deg) ? 'b' : 't') . '" startOffset="50%">' . e($p['name']) . '</textPath></text>' : '';
$in   = '<circle class="cp-mark__hit" cy="-149" r="51"/><circle class="cp-mark__halo" cy="-153" r="13"/><circle class="cp-mark__dot" cy="-153" r="7"/>' . $text;
?>
  <g class="<?= $cls ?>" data-cp-mark="<?= e($slug) ?>" style="transform:rotate(<?= $deg ?>deg)"><g class="cp-mark__in"><?= $href ? '<a href="' . e($href) . '" data-cp-aim="' . e($slug) . '" aria-label="' . e($p['name']) . '"' . ($gone ? ' aria-hidden="true" tabindex="-1"' : '') . '>' . $in . '</a>' : $in ?></g></g>
<?php endforeach; ?>
  <g aria-hidden="true">
<g class="cp-needle" data-cp-needle style="transform:rotate(<?= $at ?>deg)">
  <path class="cp-needle__n" d="M0-99-8 0H0Z"/><path class="cp-needle__n2" d="M0-99 8 0H0Z"/>
  <path class="cp-needle__s" d="M0 62-8 0H0Z"/><path class="cp-needle__s2" d="M0 62 8 0H0Z"/>
</g>
<circle class="cp-d-cap" r="6.5"/><circle class="cp-d-pin" r="2"/>
  </g>
</svg>
<?php
}

/** A drawn ground line for a place: ridges, dunes, waves, hills. Decoration only. */
function cp_ground(string $slug): void
{
    $d = [
        'kashmir-couple' => ['M0 62 46 44 78 54 132 20 168 40 214 10 262 48 318 30 356 52 418 16 470 46 520 34 566 56 640 22 700 50 760 36 820 58 900 26 960 50 1040 30 1110 54 1200 38',
            'M0 70 60 58 110 66 190 46 250 62 330 50 400 66 480 44 560 62 650 52 740 68 830 48 920 64 1010 54 1100 68 1200 56'],
        'jaisalmer-desert-camp' => ['M0 56C110 20 230 18 370 52S640 70 800 40 1080 28 1200 54', 'M0 68C190 50 300 42 460 64S820 78 980 56 1140 54 1200 64'],
        'goa-couple-getaway' => ['M-10 34q20-12 40 0' . str_repeat('t40 0', 30), 'M-30 50q20-12 40 0' . str_repeat('t40 0', 31), 'M-10 66q20-12 40 0' . str_repeat('t40 0', 30)],
        'meghalaya' => ['M0 62q70-56 140 0' . str_repeat('t140 0', 8), 'M-70 68q70-30 140 0' . str_repeat('t140 0', 9)],
    ][$slug] ?? null;
    if (!$d) {
        return;
    }
    echo '<svg class="cp-ground" viewBox="0 0 1200 80" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false">';
    foreach ($d as $i => $path) {
        echo '<path' . ($i ? ' class="cp-ground__far"' : '') . ' d="' . $path . '"/>';
    }
    echo '</svg>';
}

if (!isset($trip)) {
    return; // trips.php wanted the helpers only
}
require_once __DIR__ . '/../plans.php';

/* ------------------------------------------------------------------ the page for one open trip */
$m     = cp_model($trip['hubs'] ?? []);
$slug  = $trip['slug'];
$here  = $m['places'][$slug] ?? null;          // null: a trip with no reference point gets no dial
[$place, $kind] = cp_name($trip);
$type  = CP_TYPES[$trip['type']] ?? '';
$waBase = 'Hi Unraveled Road, I’m looking at ' . $trip['title'];
$q     = cp_q($m);
$path  = '/trips/' . $slug . '/';

$has = fn(string $k): bool => !empty($trip[$k]);
$see  = pl_plans()[PL_TRIP[$slug] ?? ''] ?? null; // the plan page that shows this trip day by day
$missing = array_filter([
    !$has('itinerary') && !$see ? 'We’re checking the day-by-day plan with our local partners. Ask for it with your quote.' : '',
    !$has('included') && !$has('not_included') && !$has('likely_extras') && !isset($see['in']) ? 'What’s included, what’s not and what extras cost isn’t listed here yet. We tell you before you pay.' : '',
    !$has('stay_category') ? 'The stays for this trip aren’t listed here yet. Ask which ones with your quote.' : '',
]);

ur_page_start([
    'title'       => $trip['seo']['title'],
    'description' => $trip['seo']['description'],
    'family'      => 'compass',
    'path'        => $path,
    'css'         => ['brand', 'plans', 'compass'],
    'js'          => ['compass', 'scenes', 'photos'],
    'package'     => $slug,
    'wa_text'     => $waBase . ($m['explicit'] ? ', starting from ' . $m['label'] : '') . '.',
    'jsonld'      => ur_jsonld_trip($trip),
]);
?>
<div class="cp cp--trip" data-cp="<?= cp_data($m, $slug, $waBase) ?>">
<form id="cp-form" method="get" action="<?= e($path) ?>" hidden></form>
<p class="ur-vh" role="status" data-cp-status></p>

<section class="cp-hero">
  <div class="ur-wrap cp-hero__in">
    <div class="cp-hero__txt">
      <p class="cp-crumb"><a href="/trips/<?= e($q) ?>" data-cp-keep>‹ Trips</a><span class="ur-eyebrow"><?= e(implode(' · ', array_filter([$type, $trip['region']]))) ?></span></p>
      <h1 class="cp-h1"><span class="cp-name" data-cp-letters style="--n:<?= max(3, mb_strlen($place)) ?>"><?= e($place) ?></span><?php if ($kind !== ''): ?> <span class="cp-kind"><?= e($kind) ?></span><?php endif; ?></h1>
      <?php cp_ground($slug); ?>

      <p class="cp-hero__len"><span><?= e(ur_trip_length($trip)) ?></span><?php if ($here): ?> <span class="cp-geo"><?= e($here['geo']) ?></span><?php endif; ?></p>
    </div>

<?php if ($here): ?>
    <div class="cp-hero__dial">
      <div class="cp-dial cp-dial--s"><?php cp_dial($m, $slug); ?></div>
      <p class="cp-read">
        <span class="cp-read__dir"><span data-cp-dir="<?= e($slug) ?>"><?= e($here[$m['hub']][2]) ?></span> · <span class="cp-fig"><span data-cp-deg="<?= e($slug) ?>"><?= $here[$m['hub']][0] ?></span>°</span></span>
        <span class="cp-read__km">about <span class="cp-fig" data-cp-km="<?= e($slug) ?>"><?= number_format($here[$m['hub']][1]) ?></span> km in a straight line from <span data-cp-hub><?= e($m['label']) ?></span></span>
      </p>
    </div>
<?php endif; ?>

    <div class="cp-hero__act">
      <p class="ur-badges"><?php foreach (ur_trip_badges($trip) as $b): ?><span class="ur-badge"><?= e($b) ?></span> <?php endforeach; ?></p>
<?php if (count($m['hubs']) > 1): cp_hub_chips($m, 'cp-form'); ?>
      <button type="submit" form="cp-form" class="ur-btn ur-btn--ghost cp-nojs">Update</button>
<?php endif; ?>
      <p class="ur-actions cp-cta"><a class="ur-btn ur-btn--primary" href="#quote" data-quote-open data-package="<?= e($slug) ?>">Get my quote</a>
        <a class="ur-wa-link" href="<?= e(ur_wa(ur_page()['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
      <p class="ur-muted cp-hours"><?= e(UR_HOURS) ?></p>
    </div>
  </div>
</section>

<section class="cp-sec" aria-labelledby="cp-facts-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-facts-h">The facts</h2>
    <dl class="cp-facts" data-reveal-group>
<?php if (ur_trip_length($trip)): ?>
      <div data-reveal><dt>Length</dt><dd><?= e(ur_trip_length($trip)) ?></dd></div>
<?php endif; if ($trip['departures_from']): ?>
      <div data-reveal><dt>Departures</dt><dd>From <?= e(ur_month_label($trip['departures_from'])) ?></dd></div>
<?php endif; ?>
      <div data-reveal><dt>Price</dt><dd>On request <small>The price depends on your dates and stay; the quote is free.</small></dd></div>
<?php if ($type): ?>
      <div data-reveal><dt>Who it’s for</dt><dd><?= e(CP_FOR[$trip['type']]) ?><?php if ($trip['type'] === 'group'): ?> <small>Groups of 8–10 · ages 18–35</small><?php endif; ?></dd></div>
<?php endif; if ($has('stay_category')): ?>
      <div data-reveal><dt>Stays</dt><dd><?= e($trip['stay_category']) ?></dd></div>
<?php endif; if ($has('best_season')): ?>
      <div data-reveal><dt>Best season</dt><dd><?= e($trip['best_season']) ?></dd></div>
<?php endif; ?>
    </dl>
  </div>
</section>

<?php if ($see): ?>
<section class="cp-sec" aria-labelledby="cp-see-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-see-h">See it day by day</h2>
    <div>
      <ul class="pl-grid"><?php pl_card("/plans/{$see['region']}/{$see['slug']}/", $see['slug'], 'p-' . $see['slug'], $see['title'], pl_length($see), 'h3', true, PL_WIDE); ?></ul>
<?php if ($trip['type'] === 'group'): ?>
      <p>The plan is the same route as a private trip, for only your own group.</p>
<?php endif; pl_credits([$see['slug']]); ?>
    </div>
  </div>
</section>
<?php endif; ?>

<?php if ($has('summary') || $has('highlights')): ?>
<section class="cp-sec" aria-labelledby="cp-why-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-why-h">Why this trip</h2>
    <div data-reveal>
<?php if ($has('summary')): ?>
      <p class="ur-lede"><?= e($trip['summary']) ?></p>
<?php endif; if ($has('highlights')): ?>
      <ul class="ur-ticks"><?php foreach (array_slice($trip['highlights'], 0, 3) as $h): ?><li><?= e($h) ?></li><?php endforeach; ?></ul>
<?php endif; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<?php if ($has('itinerary')):
    $day = function (array $d): void { ?>
        <li><span class="cp-days__n">Day <?= e((string) ($d['day'] ?? '')) ?></span><h3><?= e($d['title'] ?? '') ?></h3><?php if (!empty($d['body'])): ?><p><?= e($d['body']) ?></p><?php endif; ?></li>
<?php };
    $days = array_values($trip['itinerary']); ?>
<section class="cp-sec" aria-labelledby="cp-days-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-days-h">Day by day</h2>
    <div data-reveal>
      <ol class="cp-days"><?php array_map($day, array_slice($days, 0, 2)); ?></ol>
<?php if (count($days) > 2): ?>
      <details class="cp-fold">
        <summary>Show all <?= count($days) ?> days</summary>
        <ol class="cp-days"><?php array_map($day, array_slice($days, 2)); ?></ol>
      </details>
<?php endif; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<?php if ($has('included') || $has('not_included') || $has('likely_extras')): ?>
<section class="cp-sec" aria-labelledby="cp-inc-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-inc-h">What’s included, and what’s not</h2>
    <div class="cp-inc" data-reveal>
<?php foreach (['included' => 'Included', 'not_included' => 'Not included', 'likely_extras' => 'Likely extras'] as $k => $label): if ($has($k)): ?>
      <div><h3><?= $label ?></h3><ul class="<?= $k === 'included' ? 'ur-ticks' : 'cp-list cp-list--' . ($k === 'not_included' ? 'no' : 'extra') ?>"><?php foreach ($trip[$k] as $line): ?><li><?= e($line) ?></li><?php endforeach; ?></ul></div>
<?php endif; endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<?php if ($missing): ?>
<section class="cp-sec" aria-labelledby="cp-yet-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-yet-h">What we can’t show you yet</h2>
    <div data-reveal>
      <ul class="cp-list cp-list--yet"><?php foreach ($missing as $line): ?><li><?= e($line) ?></li><?php endforeach; ?></ul>
      <p><a class="ur-btn ur-btn--ghost" href="#quote" data-quote-open data-package="<?= e($slug) ?>">Ask with my quote</a></p>
    </div>
  </div>
</section>
<?php endif; ?>

<section class="cp-sec" aria-labelledby="cp-pay-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-pay-h">Cancellation and payment</h2>
    <div class="cp-inc" data-reveal>
      <div><h3>Cancellation</h3><p>How cancellations and refunds work is on one page. Read it before you pay.</p><p><a class="cp-doc" href="/cancellation-policy/">Cancellation policy</a></p></div>
      <div><h3>Payment</h3><p>30–50% advance. Pay only to our business account, with a numbered invoice. Voucher in 2 hours, or a full refund.</p><p><a class="cp-doc" href="/payment-terms/">Payment terms</a></p></div>
    </div>
  </div>
</section>

<?php if ($has('faq')): ?>
<section class="cp-sec" aria-labelledby="cp-faq-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-faq-h">Questions</h2>
    <div data-reveal>
<?php foreach ($trip['faq'] as $f): ?>
      <details class="cp-fold"><summary><?= e($f['q'] ?? '') ?></summary><p><?= e($f['a'] ?? '') ?></p></details>
<?php endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<section class="cp-sec cp-sec--last" aria-labelledby="cp-else-h">
  <div class="ur-wrap cp-sec__in">
    <h2 id="cp-else-h">The other directions</h2>
    <ul class="cp-else" data-reveal-group>
<?php foreach (ur_packages() as $p): if ($p['slug'] === $slug) { continue; } $o = $m['places'][$p['slug']] ?? null; $soon = $p['status'] === 'waitlist'; ?>
      <li data-reveal><a href="/trips/<?= e($p['slug']) ?>/<?= e($q) ?>" data-cp-keep>
        <span class="cp-else__n<?= $soon ? ' cp-name--soon' : '' ?>"><?= e(cp_name($p)[0]) ?></span>
        <span class="cp-else__f"><?php if ($o): ?><span data-cp-dir="<?= e($p['slug']) ?>"><?= e($o[$m['hub']][2]) ?></span> · <span class="cp-fig"><span data-cp-deg="<?= e($p['slug']) ?>"><?= $o[$m['hub']][0] ?></span>°</span><?php endif; ?><?= $soon ? ' · ' . e($p['summary']) : '' ?></span>
      </a></li>
<?php endforeach; ?>
      <li data-reveal><a href="/custom-trip/"><span class="cp-else__n cp-else__n--any">Somewhere else</span><span class="cp-else__f">Not seeing your trip? Plan my custom trip</span></a></li>
    </ul>
  </div>
</section>
</div>
<?php ur_closing(['heading' => 'Price on request — we quote for your exact dates in 24 hours.', 'text' => '', 'quote' => true, 'package' => $slug]);
ur_page_end();
