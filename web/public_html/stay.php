<?php
/* One stay: /stays/{slug}/, the slug in $_GET['code'] (ur-s-0142). Optional ?guests=&checkin=&nights=.
   The property's name and address are not in the data this page can read (ur_stay_public()); they are
   shared after a booking is confirmed. Booking is by enquiry: "Request this stay" opens the site's
   enquiry form with the stay code, the title and the number of people filled in. No hotel markup for
   search engines, no map, no reviews. */
require __DIR__ . '/../private_lib/render.php';
require __DIR__ . '/../private_lib/pages/stays-public.php';

$now  = ur_stays_now();
$p    = st_params(substr($now, 0, 10));
$pdo  = ur_stays_db();
$code = is_string($_GET['code'] ?? null) ? $_GET['code'] : '';
try {
    $stay = $pdo ? ur_stay_public($pdo, $code, $now) : null;
    $stay = $stay ? st_price_rooms($pdo, [$stay], $now, $p['checkin'], $p['nights'])[0] : null;
} catch (Throwable $e) {
    error_log('ur-stays: a stay could not be read (' . get_class($e) . ')');
    $pdo = null;
}
if (!$pdo) {
    st_down();
}
if (!$stay) {
    ur_not_found();
}

$guests = $p['guests'];
$nights = $p['nights'];
$dated  = $p['checkin'] !== '';
$when   = $dated ? date('j M Y', strtotime($p['checkin'])) : '';
$best   = st_best($stay, $guests, $nights);                    // null: no room has a price for these dates
$plain  = ['rooms' => array_map(fn($r) => ['p' => $r['price']] + $r, $stay['rooms'])];
$open   = st_best($plain, $guests, 1);                         // the weekday price: always there
$place  = implode(', ', array_unique(array_filter([$stay['area'], str_contains($stay['state'], $stay['region']) ? '' : $stay['region'], $stay['state']]))); // not "Himachal, Himachal Pradesh"
$month  = DateTimeImmutable::createFromFormat('!Y-m', $stay['visited']);
$where  = mb_substr('Stay ' . $stay['code'] . ' · ' . $stay['title'], 0, 106);   // the enquiry's "where" answer holds 120 characters
$time   = fn(string $hm): string => $hm === '' ? '' : date('g:i A', strtotime($hm));
$lines  = fn(string $text): array => array_values(array_filter(array_map('trim', preg_split('/\R/', $text))));

ur_page_start([
    'title'       => $stay['title'] . ' | Unraveled Road',
    'description' => $stay['kind_label'] . ' in ' . $place . ', visited by our team. From ' . ur_stay_money(st_best($plain, 2, 1)['ppn']) . ' a person a night for 2 people. The name and exact address are shared after your booking is confirmed.',
    'family'      => 'compass',
    'path'        => '/stays/' . $stay['slug'] . '/',
    'css'         => ['brand', 'stays'],
    'js'          => ['stays'],
    'image'       => $stay['photos'][0]['src'] ?? '/assets/brand/og-default.png',
    'wa_text'     => 'Hi Unraveled Road, I’m looking at stay ' . $stay['code'] . ' (' . $stay['title'] . ').',
    'prefill'     => array_filter([
        'destination_idea' => $where . ' · ' . st_people($guests),
        'pax'              => (string) $guests,
        'travel_month'     => substr($p['checkin'], 0, 7),
        'note'             => $dated ? 'Check-in ' . $when . ', ' . st_nights($nights) . '.' : '',
    ]),
]);
[$fig, $per, $for] = st_from(($best ?? $open)['ppn'], $guests);
?>
<article class="st st-one" data-st-one="<?= e(json_encode(['nights' => $nights, 'when' => $when, 'where' => $where, 'title' => $stay['title']], JSON_UNESCAPED_UNICODE)) ?>">
  <div class="ur-wrap">
    <p class="st-back"><a href="/stays/<?= e(st_query($p)) ?>" data-st-link="/stays/">All stays</a></p>

<?php if ($stay['photos']): $count = count($stay['photos']); ?>
    <div class="st-gal" data-st-gal>
      <div class="st-gal__track" tabindex="0" role="group" aria-label="Photos of this stay: <?= $count ?>. Use the left and right arrow keys." data-st-track>
<?php foreach ($stay['photos'] as $i => $ph): ?>
        <img class="st-gal__img" src="<?= e($ph['src']) ?>" alt="<?= e($ph['alt']) ?>" width="<?= $ph['width'] ?>" height="<?= $ph['height'] ?>"<?= $i ? ' loading="lazy"' : ' fetchpriority="high"' ?> decoding="async">
<?php endforeach; ?>
      </div>
<?php if ($count > 1): ?>
      <div class="st-gal__nav" data-js>
        <button type="button" class="st-gal__btn" data-st-go="-1" aria-label="Previous photo" disabled><?= ur_icon('arrow') ?></button>
        <p class="st-fig st-gal__count" aria-hidden="true"><span data-st-at>1</span> / <?= $count ?></p>
        <button type="button" class="st-gal__btn" data-st-go="1" aria-label="Next photo"><?= ur_icon('arrow') ?></button>
      </div>
<?php endif; ?>
    </div>
<?php else: ?>
    <p class="ur-standin"><span>Photos: not added yet</span></p>
<?php endif; ?>

    <div class="st-cols">
      <header class="st-head">
        <p class="ur-eyebrow"><?= e($stay['kind_label']) ?> · <?= e($place) ?></p>
        <h1 class="st-title" data-rise><?= e($stay['title']) ?></h1>
        <p class="ur-badge st-badge"><?= ur_icon('check') ?><?= e(st_badge($stay['visited'])) ?></p>
        <p class="st-badge-note">Someone from our team visited<?= $month ? ' in ' . e($month->format('F Y')) : '' ?> and checked the rooms, the photos and the listed amenities.</p>
        <p class="st-secret"><strong>The name and exact address are shared after your booking is confirmed.</strong> Until then we show the area: <?= e($stay['area'] ?: $stay['region']) ?>. Stay code <span class="st-code"><?= e($stay['code']) ?></span>.</p>
      </header>

      <aside class="ur-panel st-book" aria-label="Price and request">
        <p class="st-book__from">from <strong class="st-fig" data-st-price><?= e($fig) ?></strong> <span data-st-per><?= e($per . ' ' . $for) ?></span></p>
        <p class="st-book__total" data-st-sum<?= $dated ? '' : ' hidden' ?>><?= $dated ? ($best ? e(ur_stay_money($best['total'])) . ' in total for ' . e(st_nights($nights)) . ' from ' . e($when) . '.' : 'No price yet for these dates. The price above is for a weekday night.') : '' ?></p>
        <form class="st-book__form" method="get" action="/stays/<?= e($stay['slug']) ?>/" data-st-form>
          <div class="ur-field">
            <label class="ur-label" for="st-guests">People</label>
            <div class="ur-stepper">
              <button type="button" data-st-step="-1" data-js aria-label="One person fewer">−</button>
              <input id="st-guests" name="guests" type="number" inputmode="numeric" min="1" max="<?= ST_MAX_GUESTS ?>" value="<?= $guests ?>" data-st-guests>
              <button type="button" data-st-step="1" data-js aria-label="One more person">+</button>
            </div>
          </div>
          <div class="ur-field">
            <div class="ur-dates">
              <div><label class="ur-label" for="st-checkin">Check-in <span class="ur-opt">Optional</span></label>
                <input class="ur-input" id="st-checkin" name="checkin" type="date" min="<?= e($p['first']) ?>" max="<?= e($p['last']) ?>" value="<?= e($p['checkin']) ?>" data-st-date></div>
              <div><label class="ur-label" for="st-nights">Nights</label>
                <select class="ur-input" id="st-nights" name="nights" data-st-date>
<?php for ($n = 1; $n <= ST_MAX_NIGHTS; $n++): ?>
                  <option value="<?= $n ?>"<?= $n === $nights ? ' selected' : '' ?>><?= $n ?></option>
<?php endfor; ?>
                </select></div>
            </div>
          </div>
          <button type="submit" class="ur-btn ur-btn--ghost st-nojs">Update the price</button>
        </form>
        <p class="st-book__go" data-bar-after><a class="ur-btn ur-btn--primary ur-btn--block" href="#quote" data-quote-open data-type="custom">Request this stay</a></p>
        <p class="ur-hint">You pay nothing now. We reply on WhatsApp with a quote for your dates.</p>
      </aside>

      <div class="st-main">
<?php if ($stay['description'] !== ''): ?>
        <p class="ur-lede st-desc"><?= nl2br(e($stay['description'])) ?></p>
<?php endif; ?>

        <section class="st-sec" aria-labelledby="st-rooms-h">
          <h2 id="st-rooms-h">Rooms and prices</h2>
          <p class="st-sec__note"><?php if ($p['first'] === UR_STAY_FIRST_NIGHT): ?>Prices are for stays from 1 February 2027. Check-in cannot be earlier. <?php endif; ?>One price for the room or bed, per night. Nothing is added later.</p>
          <ul class="st-rooms">
<?php foreach ($stay['rooms'] as $r):
    $bed = $r['unit'] === 'bed_night';
    $facts = array_filter([$bed ? 'One bed, for one person' : 'Sleeps ' . $r['max_guests'], $r['bathroom'] === 'shared' ? 'Shared bathroom' : 'Private bathroom', $r['women_only'] ? 'Women only' : '']);
?>
            <li class="st-room" data-st-room="<?= ($bed ? 1 : 0) . ':' . $r['max_guests'] . ':' . $r['price'] . ':' . ($dated ? (string) $r['p'] : '') ?>">
              <h3><?= e($r['name']) ?></h3>
              <p class="st-room__facts"><?= e(implode(' · ', $facts)) ?></p>
              <p class="st-room__rate"><strong class="st-fig"><?= e(ur_stay_money($r['price'])) ?></strong> a <?= $bed ? 'bed a ' : '' ?>night<?= $r['weekend_price'] !== null ? ' · ' . e(ur_stay_money($r['weekend_price'])) . ' on Friday and Saturday nights' : '' ?></p>
              <p class="st-room__party" data-st-party><?= e(st_party($r, $guests, $nights, $when)) ?></p>
            </li>
<?php endforeach; ?>
          </ul>
        </section>

        <section class="st-sec" aria-labelledby="st-here-h">
          <h2 id="st-here-h">What is here</h2>
          <div class="st-pair">
<?php if ($stay['amenities']): ?>
            <div><h3>Amenities</h3><ul class="ur-ticks"><?php foreach ($stay['amenities'] as $label): ?><li><?= e($label) ?></li><?php endforeach; ?></ul></div>
<?php endif; ?>
            <div>
              <h3>Meals and times</h3>
              <dl class="st-facts">
<?php if ($stay['meal_label'] !== ''): ?>
                <div><dt>Meals</dt><dd><?= e($stay['meal_label']) ?></dd></div>
<?php endif; ?>
<?php if ($stay['checkin_time'] !== ''): ?>
                <div><dt>Check-in</dt><dd>from <?= e($time($stay['checkin_time'])) ?></dd></div>
<?php endif; ?>
<?php if ($stay['checkout_time'] !== ''): ?>
                <div><dt>Check-out</dt><dd>by <?= e($time($stay['checkout_time'])) ?></dd></div>
<?php endif; ?>
              </dl>
            </div>
          </div>
        </section>

<?php if ($stay['house_rules'] !== '' || $stay['nearby'] !== ''): ?>
        <section class="st-sec" aria-labelledby="st-rules-h">
          <h2 id="st-rules-h">House rules and what is nearby</h2>
          <div class="st-pair">
<?php if ($stay['house_rules'] !== ''): ?>
            <div><h3>House rules</h3><ul class="st-list"><?php foreach ($lines($stay['house_rules']) as $line): ?><li><?= e($line) ?></li><?php endforeach; ?></ul></div>
<?php endif; ?>
<?php if ($stay['nearby'] !== ''): ?>
            <div><h3>Nearby</h3><?php foreach ($lines($stay['nearby']) as $line): ?><p><?= e($line) ?></p><?php endforeach; ?><p class="ur-muted">Rough distances. We show no map until your booking is confirmed.</p></div>
<?php endif; ?>
          </div>
        </section>
<?php endif; ?>

        <section class="st-sec" aria-labelledby="st-know-h">
          <h2 id="st-know-h">Before you book</h2>
          <ul class="st-list">
            <li>Valid government photo ID for every adult at check-in; passport and visa for foreign nationals.</li>
            <li>Cancellation terms are written in plain % on your quote before you pay.</li>
            <li>There is no online payment here. You send a request, we reply on WhatsApp, and you pay only after you have the quote.</li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</article>
<?php
// No closing band here: "Request this stay" is already on screen the whole way down (the panel on wide
// screens, the bottom bar on phones), and a band would put a second yellow button beside it.
ur_page_end();
