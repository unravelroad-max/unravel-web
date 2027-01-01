<?php
/* All stays the public may see, around a budget slider: per person, per night.
   Every stay is printed as a card; assets/js/stays.js then filters and re-prices them in the browser as
   the slider moves. With no JavaScript the same choices are a GET form:
   ?budget=&guests=&kind=&region=&checkin=&nights=. Dates always come back here: each stay is then priced
   for those nights (weekend nights cost more) and a room with any unpriced night is left out.
   Nothing here names a property: the data comes from ur_stays_public(), which cannot read the hidden facts. */
require __DIR__ . '/../private_lib/render.php';
require __DIR__ . '/../private_lib/pages/stays-public.php';

$now = ur_stays_now();
$p   = st_params(substr($now, 0, 10));
$pdo = ur_stays_db();
try {
    $all = $pdo ? st_price_rooms($pdo, ur_stays_public($pdo, $now), $now, $p['checkin'], $p['nights']) : null;
} catch (Throwable $e) {
    error_log('ur-stays: the list could not be read (' . get_class($e) . ')');
    $all = null;
}
if ($all === null) {
    st_down();
}

foreach ($all as &$s) { // cards price the rooms anyone can book; a women-only room is shown on the stay's own page
    $s['rooms'] = ur_stay_open_rooms($s['rooms']);
}
unset($s);

$guests = $p['guests'];
$nights = $p['nights'];
$dated  = $p['checkin'] !== '';
$stays  = array_values(array_filter($all, fn($s) => st_best($s, $guests, $nights) !== null));
$noDate = count($all) - count($stays); // stays with no price for the chosen dates

/* The slider runs from the lowest to the highest price any party of 1 to 10 would pay, in ₹50 steps. */
$lo = PHP_INT_MAX;
$hi = 0;
foreach ($stays as $s) {
    for ($g = 1; $g <= ST_MAX_GUESTS; $g++) {
        $ppn = st_best($s, $g, $nights)['ppn'];
        $lo  = min($lo, $ppn);
        $hi  = max($hi, $ppn);
    }
}
$min = $stays ? intdiv($lo, 5000) * 50 : 0;
$max = $stays ? max($min + 50, intdiv($hi + 4999, 5000) * 50) : 50;
$budget = is_string($_GET['budget'] ?? null) && ctype_digit($_GET['budget']) && strlen($_GET['budget']) < 8
    ? max($min, min($max, (int) (round((int) $_GET['budget'] / 50) * 50))) : $max;

$kinds   = array_intersect_key(UR_STAY_KINDS, array_column($stays, 'kind', 'kind'));
$regions = array_values(array_unique(array_column($stays, 'region')));
sort($regions);
$kind   = is_string($_GET['kind'] ?? null) && isset($kinds[$_GET['kind']]) ? $_GET['kind'] : '';
$region = is_string($_GET['region'] ?? null) && in_array($_GET['region'], $regions, true) ? $_GET['region'] : '';

foreach ($stays as &$s) {
    $s['best'] = st_best($s, $guests, $nights);
    $s['pool'] = ($kind === '' || $s['kind'] === $kind) && ($region === '' || $s['region'] === $region);
    $s['fits'] = $s['pool'] && $s['best']['ppn'] <= $budget * 100;
}
unset($s);
usort($stays, fn($a, $b) => [$a['best']['ppn'], $a['title']] <=> [$b['best']['ppn'], $b['title']]); // cheapest first
$fit    = count(array_filter($stays, fn($s) => $s['fits']));
$pool   = array_filter($stays, fn($s) => $s['pool']);
$lowest = $pool ? min(array_map(fn($s) => $s['best']['ppn'], $pool)) : 0;
$money  = fn(int $rupees): string => '₹' . number_format($rupees);
$when   = $dated ? date('j M Y', strtotime($p['checkin'])) : '';
$status = $fit . ' of ' . count($stays) . ' stays fit ' . $money($budget) . ' a person a night for ' . st_people($guests) . '.';
$keep   = array_filter(['kind' => $kind, 'region' => $region]);

ur_page_start([
    'title'       => 'Stays by budget | Unraveled Road',
    'description' => 'Stays our team has visited, with prices. Set your budget per person, per night. The name and exact address are shared after your booking is confirmed.',
    'family'      => 'compass',
    'path'        => '/stays/',
    'css'         => ['brand', 'stays'],
    'js'          => ['stays'],
    'bar'         => false, // phones: the budget slider stays on screen instead
    'wa_text'     => 'Hi Unraveled Road, I’d like to ask about a stay.',
]);
?>
<div class="st" data-st="<?= e(json_encode(['min' => $min, 'max' => $max, 'nights' => $nights, 'dated' => $dated, 'checkin' => $p['checkin']])) ?>">
<section class="st-top">
  <div class="ur-wrap">
    <h1 class="st-title" data-rise>Stays that fit your budget.</h1>
    <p class="ur-lede st-lede">Set what you want to pay per person, per night. We have been to every stay here.</p>
  </div>
</section>

<?php if (!$all): ?>
<section class="st-none">
  <div class="ur-wrap ur-read">
    <p class="ur-lede">We have not listed any stays yet. We only list places someone from our team has visited.</p>
    <p>Looking for a stay somewhere? Tell us where and when, and we will tell you honestly what we have.</p>
    <p class="ur-actions"><a class="ur-btn ur-btn--secondary" href="#quote" data-quote-open data-type="custom">Ask about a stay</a>
      <a class="ur-wa-link" href="<?= e(ur_wa(ur_page()['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
  </div>
</section>
<?php else: ?>
<div class="ur-wrap st-body">
  <form class="st-side" id="st-form" method="get" action="/stays/" data-st-form>
<?php if ($stays): ?>
    <div class="st-budget">
      <div class="st-budget__row">
        <label class="ur-label" for="st-budget">Budget per person, per night</label>
        <output class="st-fig st-budget__val" for="st-budget" data-st-val><?= e($money($budget)) ?></output>
      </div>
      <input class="st-range" id="st-budget" name="budget" type="range" min="<?= $min ?>" max="<?= $max ?>" step="50" value="<?= $budget ?>"
        aria-valuetext="<?= e($money($budget)) ?> a person a night" style="--st-f:<?= round(($budget - $min) / ($max - $min), 4) ?>" data-st-range>
      <div class="st-budget__ends" aria-hidden="true"><span><?= e($money($min)) ?></span><span><?= e($money($max)) ?></span></div>
      <p class="st-status" data-st-status><?= e($status) ?></p>
    </div>
<?php endif; ?>

    <div class="st-filters">
      <h2 class="ur-vh">Who, what kind, where and when</h2>
      <div class="ur-field">
        <label class="ur-label" for="st-guests">People</label>
        <div class="ur-stepper">
          <button type="button" data-st-step="-1" data-js aria-label="One person fewer">−</button>
          <input id="st-guests" name="guests" type="number" inputmode="numeric" min="1" max="<?= ST_MAX_GUESTS ?>" value="<?= $guests ?>" data-st-guests>
          <button type="button" data-st-step="1" data-js aria-label="One more person">+</button>
        </div>
      </div>
<?php if (count($kinds) > 1): ?>
      <fieldset class="ur-field">
        <legend class="ur-label">Kind of stay</legend>
        <div class="ur-chips">
<?php foreach (['' => 'Any'] + $kinds as $value => $label): ?>
          <label class="ur-chip"><input type="radio" name="kind" value="<?= e($value) ?>"<?= $value === $kind ? ' checked' : '' ?> data-st-kind><span><?= e($label) ?></span></label>
<?php endforeach; ?>
        </div>
      </fieldset>
<?php endif; ?>
<?php if (count($regions) > 1): ?>
      <div class="ur-field">
        <label class="ur-label" for="st-region">Region</label>
        <select class="ur-input" id="st-region" name="region" data-st-region>
          <option value="">All regions</option>
<?php foreach ($regions as $r): ?>
          <option value="<?= e($r) ?>"<?= $r === $region ? ' selected' : '' ?>><?= e($r) ?></option>
<?php endforeach; ?>
        </select>
      </div>
<?php endif; ?>
      <div class="ur-field">
        <div class="ur-dates">
          <div><label class="ur-label" for="st-checkin">Check-in <span class="ur-opt">Optional</span></label>
            <input class="ur-input" id="st-checkin" name="checkin" type="date" min="<?= e($p['first']) ?>" max="<?= e($p['last']) ?>" value="<?= e($p['checkin']) ?>" aria-describedby="st-dates-hint" data-st-date></div>
          <div><label class="ur-label" for="st-nights">Nights</label>
            <select class="ur-input" id="st-nights" name="nights" data-st-date>
<?php for ($n = 1; $n <= ST_MAX_NIGHTS; $n++): ?>
              <option value="<?= $n ?>"<?= $n === $nights ? ' selected' : '' ?>><?= $n ?></option>
<?php endfor; ?>
            </select></div>
        </div>
        <p class="ur-hint" id="st-dates-hint"><?= $dated ? 'Prices below are for your dates. Friday and Saturday nights can cost more.' : 'Without dates you see the weekday price.' ?><?= $p['first'] === UR_STAY_FIRST_NIGHT ? ' Check-in is from 1 February 2027.' : '' ?></p>
      </div>
      <button type="submit" class="ur-btn ur-btn--secondary st-nojs">Show stays</button>
    </div>
  </form>

  <div class="st-results">
    <h2 class="ur-vh" id="st-list-h">Stays</h2>
    <p class="ur-vh" role="status" data-st-live></p>
    <p class="st-how">We show the area, not the name. The name and exact address are shared after your booking is confirmed. Every stay here was visited by our team.</p>
<?php if ($noDate): ?>
    <p class="st-how"><?= $noDate === 1 ? '1 stay has' : $noDate . ' stays have' ?> no price for these dates yet<?= $stays ? ', so ' . ($noDate === 1 ? 'it is' : 'they are') . ' not shown' : '' ?>. <a href="/stays/<?= e(st_query(['checkin' => ''] + $p, $keep)) ?>">Clear the dates</a></p>
<?php endif; ?>

    <ul class="st-cards" aria-labelledby="st-list-h" data-st-list>
<?php $shown = 0; foreach ($stays as $s):
    $photo = $s['photos'][0] ?? null;
    $eager = $s['fits'] && $shown++ < 3; // the first row; the rest load as they come near
    [$fig, $per, $for] = st_from($s['best']['ppn'], $guests);
    $rooms = implode(' ', array_map(fn($r) => ($r['unit'] === 'bed_night' ? 1 : 0) . ':' . $r['max_guests'] . ':' . $r['p'], array_filter($s['rooms'], fn($r) => $r['p'] !== null)));
?>
      <li class="st-card" data-st-card data-kind="<?= e($s['kind']) ?>" data-region="<?= e($s['region']) ?>" data-rooms="<?= e($rooms) ?>"<?= $s['fits'] ? '' : ' hidden' ?>>
<?php if ($photo): ?>
        <img class="st-card__img" src="<?= e($photo['src']) ?>" alt="<?= e($photo['alt']) ?>" width="<?= $photo['width'] ?>" height="<?= $photo['height'] ?>"<?= $eager ? ($shown === 1 ? ' fetchpriority="high"' : '') : ' loading="lazy"' ?> decoding="async">
<?php else: ?>
        <p class="ur-standin st-card__img"><span>Photo: not added yet</span></p>
<?php endif; ?>
        <div class="st-card__body">
          <p class="st-card__kind"><?= e($s['kind_label']) ?> · <?= e(implode(', ', array_unique(array_filter([$s['area'], $s['region']])))) ?></p>
          <h3 class="st-card__title"><a href="/stays/<?= e($s['slug']) ?>/<?= e(st_query($p)) ?>" data-st-link="/stays/<?= e($s['slug']) ?>/"><?= e($s['title']) ?></a></h3>
          <p class="st-card__price">from <strong class="st-fig" data-st-price><?= e($fig) ?></strong> <span data-st-per><?= e($per . ' ' . $for) ?></span></p>
<?php if ($dated): ?>
          <p class="st-card__total"><span data-st-total><?= e(ur_stay_money($s['best']['total'])) ?></span> in total for <?= e(st_nights($nights)) ?> from <?= e($when) ?></p>
<?php endif; ?>
          <p class="ur-badge st-badge"><?= ur_icon('check') ?><?= e(st_badge($s['visited'])) ?></p>
        </div>
      </li>
<?php endforeach; ?>
    </ul>

    <div class="ur-panel st-empty" data-st-empty<?= $fit || !$stays ? ' hidden' : '' ?>>
<?php /* stays.js rewrites these two lines as the choices change; the link works without it */ ?>
      <p data-st-empty-text><?= $pool
          ? 'No stay fits ' . e($money($budget)) . ' a person a night for ' . e(st_people($guests)) . '. The lowest price is ' . e(ur_stay_money($lowest)) . '.'
          : 'No stay of this kind in this region yet.' ?></p>
      <p><a class="ur-btn ur-btn--secondary" data-st-raise href="/stays/<?= e(st_query($p, ($pool ? ['budget' => intdiv($lowest + 4999, 5000) * 50] + $keep : []))) ?>"><?= $pool ? 'Show stays from ' . e(ur_stay_money($lowest)) : 'Show every kind and region' ?></a></p>
    </div>
  </div>
</div>
<?php endif; ?>
</div>
<?php
ur_closing(['heading' => 'Not seeing the right stay?']);
ur_page_end();
