<?php
/* /plans/ (every state), /plans/{region}/ (a scene and its plans), /plans/{region}/{plan}/ (one plan).
   ?for=solo|group|couple|honeymoon shows only the plans tagged for them: /plans/ then lists those plans, not the states. /plans/?mood=snow is a scene like a state's, across India.
   /plans/?region=goa&for=couple is where the home page's search form lands: it is sent on to the state's own address. */
require __DIR__ . '/../private_lib/render.php';
require __DIR__ . '/../private_lib/plans.php';

$get     = fn(string $k): string => is_string($_GET[$k] ?? null) ? $_GET[$k] : '';
$regions = pl_json('plans.json')['regions'];
$key     = $get('region');
$for     = isset(PL_FOR[$get('for')]) ? $get('for') : '';
$q       = $for !== '' ? '?for=' . $for : '';
if (strtok($_SERVER['REQUEST_URI'] ?? '', '?') === '/plans/' && isset($_GET['region'])) {
    header('Location: /plans/' . (isset($regions[$key]) ? $key . '/' : '') . $q, true, 303);
    exit;
}
$moods   = pl_json('plans.json')['moods'];
$mood    = $key === '' && isset($moods[$get('mood')]) ? $get('mood') : '';
$region  = $regions[$key] ?? $moods[$mood] ?? null;
$plan    = $key !== '' && $get('plan') !== '' ? (pl_plans($key)[$get('plan')] ?? null) : null;
if (($key !== '' && !$region) || ($get('plan') !== '' && !$plan)) {
    ur_not_found();
}
$count = fn(int $n): string => $n . ($n === 1 ? ' plan' : ' plans');
$page  = ['family' => 'compass', 'css' => ['brand', 'plans', 'journey'], 'js' => ['scenes', 'photos'], 'head_js' => 'nav-gate', 'bar' => false];

/* ------------------------------------------------------------------ every state */
if (!$region) {
    ur_page_start($page + [
        'title'       => ($for !== '' ? PL_FOR[$for][3] : 'Plans by state') . ' | Unraveled Road',
        'description' => $for !== '' ? PL_FOR[$for][2] . ' Price on request.' : 'Day-by-day plans across India for solo travellers, friends, couples and honeymoons. Price on request.',
        'path'        => '/plans/',
    ]);
    $mine  = $for !== '' ? pl_plans('', $for) : []; // a traveller was chosen: their plans, not the states
    $tiles = array_map(fn($k) => count(pl_plans($k)), array_combine(array_keys($regions), array_keys($regions)));
    ?>
<section class="ur-section pl-index">
  <div class="ur-wrap">
    <h1 data-rise><?= $for !== '' ? e(PL_FOR[$for][3]) : 'Pick a place. Step into it.' ?></h1>
    <p class="ur-lede"><?= $for !== '' ? e(PL_FOR[$for][2]) : $count(array_sum($tiles)) . ' in ' . count($tiles) . ' places. Price on request: we quote for your exact dates in 24 hours.' ?></p>
    <?php pl_chips('/plans/', $for, pl_plans()); ?>
    <ul class="pl-grid pl-flow">
<?php if ($mine): pl_plan_cards($mine, $for, 'h2', true); else: ?>
<?php $i = 0; foreach ($tiles as $k => $n) { pl_card("/plans/$k/$q", $regions[$k]['photo'], 'r-' . $k, $regions[$k]['name'], $count($n), 'h2', $i > 3, pl_flow_sizes($i++)); } endif; ?>
    </ul>
    <?php pl_credits($mine ? array_keys($mine) : array_map(fn($k) => $regions[$k]['photo'], array_keys($tiles))); ?>
  </div>
</section>
<?php
    ur_closing();
    ur_page_end();
    return;
}

/* ------------------------------------------------------------------ one state: the scene, and its plans in it */
if (!$plan) {
    $path  = $mood !== '' ? "/plans/?mood=$mood" : "/plans/$key/";
    $name  = $mood !== '' ? "m-$mood" : "r-$key"; // the card that opens this scene has the same name
    $plans = $mood !== '' ? pl_mood_plans($mood, $for) : pl_plans($key, $for);
    $here  = $mood !== '' ? pl_mood_plans($mood) : pl_plans($key);
    $none  = !$plans; // nothing here for this traveller: say so, and show their plans elsewhere, never another traveller's
    $plans = $plans ?: pl_plans('', $for);
    uksort($plans, fn($a, $b) => ($a === $region['photo']) <=> ($b === $region['photo'])); // the plan with the scene's own photo goes last
    ur_page_start($page + [
        'title'       => $region['name'] . ' plans | Unraveled Road',
        'description' => $region['line'] . ' Day-by-day plans, price on request.',
        'path'        => $path,
        'image'       => "/assets/img/plans/{$region['photo']}-share.jpg",
        'wa_text'     => 'Hi Unraveled Road, I’d like to plan a trip' . ($mood !== '' ? ': ' : ' to ') . $region['name'] . ($for !== '' ? ', ' . PL_FOR[$for][1] : '') . '.',
    ]);
    pl_scene($region['photo'], $name);
    ?>
<div class="pl-over">
  <section class="ur-wrap pl-hero">
    <p class="pl-crumb"><a href="/plans/<?= e($q) ?>">‹ <?= $for !== '' ? e(PL_FOR[$for][3]) : 'All places' ?></a></p>
    <h1 data-rise><?= e($region['name']) ?></h1>
    <p class="ur-lede"><?= e($region['line']) ?></p>
    <?php pl_chips($path, $for, $here); ?>
  </section>
  <section class="ur-wrap pl-plans" aria-label="Plans">
<?php if ($none): ?>
    <p class="pl-for">We have no <?= e(lcfirst(PL_FOR[$for][3])) ?> here yet. These are the ones we have in other places. Or <a href="/custom-trip/">start from your own idea</a>.</p>
<?php elseif ($for !== ''): ?>
    <p class="pl-for"><?= e(PL_FOR[$for][2]) ?></p>
<?php endif; ?>
    <ul class="pl-grid pl-flow">
<?php pl_plan_cards($plans, $for, 'h2', $none || $mood !== ''); ?>
    </ul>
    <?php pl_credits(array_merge([$region['photo']], array_keys($plans))); ?>
  </section>
</div>
<?php
    ur_closing();
    ur_page_end();
    return;
}

/* ------------------------------------------------------------------ one plan */
$slug = $plan['slug'];
$soon = !empty($plan['soon']);
$for  = in_array($for, $plan['for'], true) ? $for : ''; // a traveller this plan is not for: talk to everyone it is for
$q    = $for !== '' ? "?for=$for" : '';
$who  = array_intersect_key(PL_FOR, array_flip($for !== '' ? [$for] : ($plan['for'] ?: array_keys(PL_FOR))));
$more = array_diff_key(pl_plans($key, $for), [$slug => 1]);
ur_page_start([
    'bar'         => !$soon, // phones: the quote button stays in reach on a long page
    'image'       => "/assets/img/plans/$slug-share.jpg",
    'prefill'     => ['destination_idea' => $plan['title']], // the quote sheet knows which plan it was opened from
    'title'       => $plan['title'] . ' · ' . pl_length($plan) . ' | Unraveled Road',
    'description' => $plan['line'] . ' ' . pl_length($plan) . ' from ' . $plan['start'] . '. Price on request.',
    'path'        => "/plans/$key/$slug/",
    'wa_text'     => 'Hi Unraveled Road, I’m looking at ' . $plan['title'] . '.',
] + $page);
pl_scene($slug, 'p-' . $slug);
?>
<div class="pl-over">
  <section class="ur-wrap pl-hero pl-hero--full">
    <p class="pl-crumb"><a href="<?= $for !== '' ? '/plans/' . e($q) : '/plans/' . e($key) . '/' ?>">‹ <?= e($for !== '' ? PL_FOR[$for][3] : $region['name']) ?></a></p>
    <h1 data-rise><?= e($plan['title']) ?></h1>
    <p class="ur-lede"><?= e($plan['line']) ?></p>
    <p class="ur-badges"><span class="ur-badge"><?= e(pl_length($plan)) ?></span> <span class="ur-badge">Price on request</span> <span class="ur-badge<?= $soon ? ' ur-badge--soon' : '' ?>"><?= $soon ? 'Coming Feb–Mar 2027' : 'Departures from February 2027' ?></span></p>
    <p class="ur-actions" data-bar-after>
<?php if ($soon): ?>
      <a class="ur-btn ur-btn--primary" href="/trips/<?= e($slug) ?>/">Join the waitlist</a>
<?php else: ?>
      <a class="ur-btn ur-btn--primary" href="<?= e(pl_wa($plan)) ?>">Get my quote on WhatsApp</a>
<?php endif; ?>
      <a href="#days">See the plan</a>
    </p>
<?php if (!$soon): ?>
    <p class="pl-hours"><?= e(UR_HOURS) ?></p>
<?php endif; ?>
  </section>

  <div class="pl-paper">
    <div class="ur-wrap">
      <dl class="pl-facts">
        <div><dt>Starts from</dt><dd><?= e($plan['start']) ?></dd></div>
        <div><dt>When to go</dt><dd><?= e($plan['season']) ?></dd></div>
        <div><dt>Price</dt><dd>On request <small>Tell us your budget per person and we’ll say what fits. The quote is free.</small></dd></div>
        <div><dt>Going together?</dt><dd><a href="https://wa.me/?text=<?= e(rawurlencode($plan['title'] . ', ' . pl_length($plan) . ': ' . UR_ORIGIN . "/plans/$key/$slug/")) ?>">Send this plan on WhatsApp</a></dd></div>
      </dl>

      <section class="pl-sec" id="days" aria-labelledby="days-h">
        <h2 id="days-h"><?= isset($plan['days']) ? 'Day by day' : 'The route' ?></h2>
        <div>
          <ol class="pl-days">
<?php foreach ($plan['days'] ?? $plan['stops'] as $i => $line): ?>
            <li data-reveal><b><?= isset($plan['days']) ? 'Day ' . ($i + 1) : 'Stop ' . ($i + 1) ?></b><p><?= e($line) ?></p></li>
<?php endforeach; ?>
          </ol>
          <p class="ur-muted"><?= isset($plan['days']) ? 'This is a draft plan. We confirm the stays, drives and timings with local partners before you pay.' : 'We’re still writing the day-by-day plan with local partners.' . ($soon ? ' Join the waitlist and we’ll send it to you.' : ' Ask for it with your quote.') ?></p>
        </div>
      </section>

<?php if (!empty($plan['note'])): ?>
      <section class="pl-sec" aria-labelledby="note-h"><h2 id="note-h">Good to know</h2><p class="ur-lede"><?= e($plan['note']) ?></p></section>
<?php endif; if (!$soon): ?>
      <section class="pl-sec" aria-labelledby="inc-h">
        <h2 id="inc-h">What’s included</h2>
        <div class="pl-inc">
<?php if (isset($plan['in'])): ?>
          <div><h3>Usually included</h3><ul class="ur-ticks"><?php foreach ($plan['in'] as $line): ?><li><?= e($line) ?></li><?php endforeach; ?></ul></div>
<?php else: ?>
          <div><h3>In your quote</h3><p>We’re still agreeing the list for this plan. Your quote names every stay, meal, drive and ticket before you pay.</p></div>
<?php endif; ?>
          <div><h3>Usually extra</h3><ul><?php foreach ($plan['out'] ?? ['Travel to the starting point and back'] as $line): ?><li><?= e($line) ?></li><?php endforeach; ?></ul></div>
        </div>
      </section>
<?php endif; ?>

      <section class="pl-sec" aria-labelledby="who-h">
        <h2 id="who-h"><?= count($who) === 1 ? 'Planned for you' : 'Who’s travelling?' ?></h2>
        <ul class="pl-who">
<?php foreach ($who as $k => [$label, $say, $text]): ?>
          <li><h3><?= e($label) ?></h3><p><?= e($text) ?></p>
<?php if (!$soon): ?>
            <a href="<?= e(pl_wa($plan, $say)) ?>">Ask for this plan<span class="ur-vh">, <?= e($say) ?></span></a>
<?php endif; ?>
          </li>
<?php endforeach; ?>
        </ul>
      </section>

<?php if ($more): ?>
      <section class="pl-more" aria-labelledby="more-h">
        <h2 id="more-h">More in <?= e($region['name']) ?><?= $for !== '' ? ', ' . e(lcfirst(PL_FOR[$for][3])) : '' ?></h2>
        <ul class="pl-grid pl-flow">
<?php pl_plan_cards($more, $for, 'h3', false, true); ?>
        </ul>
      </section>
<?php endif; ?>
      <?php pl_credits(array_merge([$slug], array_keys($more))); ?>
    </div>
  </div>
</div>
<?php ur_closing();
ur_page_end();
