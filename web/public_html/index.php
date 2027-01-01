<?php
/* Home: a full-screen place and a search, then ways in to the plans: who is going, what kind of trip, which place, how short.
   Every card is a plan-page card (private_lib/plans.php), so a click opens its photo to full screen. Colours and cards: plans.css. */
require __DIR__ . '/../private_lib/render.php';
require __DIR__ . '/../private_lib/plans.php';
require_once __DIR__ . '/../private_lib/bunny.php';
$bunny   = ur_bunny_on(ur_config());
$data    = pl_json('plans.json');
$regions = $data['regions'];
$all     = pl_plans();
$count   = fn(array $plans): string => count($plans) . (count($plans) === 1 ? ' plan' : ' plans');

$hero   = 'manali-sissu';
$who    = ['solo' => 'bir-billing', 'group' => 'gokarna', 'couple' => 'udaipur-kumbhalgarh', 'honeymoon' => 'andaman']; // traveller => photo
$places = ['rajasthan', 'uttarakhand', 'himachal', 'kashmir', 'goa', 'kerala'];
$short  = ['rishikesh', 'amritsar', 'varanasi', 'pondicherry'];
$photos = array_merge([$hero], array_values($who), array_column($data['moods'], 'photo'), array_column($regions, 'photo'), $short); // every state's: the search can show it (lake.js)

ur_page_start([
    'title'  => 'Unraveled Road: small-group and couple trips across India',
    'family' => 'road',
    'path'   => '/',
    'css'    => ['brand', 'plans', 'home', 'bunny'],
    'js'     => ['scenes', 'photos', 'lake', 'hello'],
    'head_js' => 'nav-gate',
    'intro'  => true, // the founder's tunnel intro, once per session. A fixed rule: it stays on the home page
    'jsonld' => [ur_jsonld_agency()],
]);
?>
<div class="hm">

<section class="hm-hero pl-over">
  <?php pl_scene($hero, 'hero'); ?>
  <div class="ur-wrap pl-hero">
    <h1 data-rise><?= e(UR_TAGLINE) ?></h1>
    <p class="ur-lede">Small-group &amp; couple trips across India. Checked stays. One person on WhatsApp.</p>
    <form class="hm-find" action="/plans/" method="get" data-bar-after>
      <div class="ur-field">
        <label class="ur-label" for="hm-where">Where to?</label>
        <select class="ur-input" id="hm-where" name="region">
          <option value="">Anywhere in India</option>
<?php $byName = array_map(fn($r) => $r['name'], $regions); asort($byName); foreach ($byName as $k => $name): ?>
          <?php $to = $regions[$k]['photo']; ?><option value="<?= e($k) ?>" data-wide="<?= pl_img($to, 'wide') ?>" data-tall="<?= pl_img($to, 'tall') ?>" data-alt="<?= e(pl_json('plan-photos.json')[$to]['alt']) ?>"><?= e($name) ?></option>
<?php endforeach; ?>
        </select>
      </div>
      <div class="ur-field">
        <label class="ur-label" for="hm-who">Who’s going?</label>
        <select class="ur-input" id="hm-who" name="for">
          <option value="">Everyone</option>
<?php foreach (PL_FOR as $k => [$label]): ?>
          <option value="<?= e($k) ?>"><?= e($label) ?></option>
<?php endforeach; ?>
        </select>
      </div>
      <button class="ur-btn ur-btn--primary">See plans</button>
    </form>
  </div>
</section>

<section class="ur-section" aria-labelledby="who-h">
  <div class="ur-wrap">
    <h2 id="who-h">Who’s going?</h2>
    <ul class="pl-grid">
<?php foreach ($who as $k => $photo) { pl_card("/plans/?for=$k", $photo, "f-$k", PL_FOR[$k][0], $count(pl_plans('', $k)), 'h3'); } ?>
    </ul>
    <p class="ur-muted">Women-first trips are coming, with a named female trip captain. <a href="<?= e(ur_wa('Hi Unraveled Road, please add me to the Women-first list.')) ?>">Join the list</a>.</p>
  </div>
</section>

<?php /* Bunny, the AI guide. With no key in config.php the questions go to adi on WhatsApp, and the section says so. */
$ask = fn(string $q): string => e($bunny ? '/plan-my-trip/?q=' . rawurlencode($q) : ur_wa($q)); ?>
<section class="ur-section" id="bunny" aria-labelledby="bunny-h">
  <div class="ur-wrap">
    <div class="bn-hello">
      <img src="<?= e(ur_asset('/assets/img/bunny/hello-still.webp')) ?>" data-hello="<?= e(ur_asset('/assets/img/bunny/hello.webp')) ?>" alt="Bunny, our cartoon rabbit guide, in a travel vest covered in badges, with a camera" width="576" height="576" loading="lazy">
      <div class="bn-hello__say">
        <h2 id="bunny-h">Hi, I’m Bunny. Where to next?</h2>
        <p class="ur-lede">I’m your AI travel buddy. Ask about trips, stays or hidden places in India.</p>
        <form class="bn-hello__ask" data-hello-ask data-js<?= $bunny ? ' action="/plan-my-trip/"' : '' ?>>
          <label class="ur-vh" for="bn-q">Your question for Bunny</label>
          <textarea class="ur-input" id="bn-q" name="q" rows="2" maxlength="<?= UR_BUNNY_TEXT_MAX ?>" placeholder="Ask Bunny about your next trip" required></textarea>
          <button class="ur-btn ur-btn--primary"><?= $bunny ? 'Ask Bunny' : 'Ask on WhatsApp' ?></button>
        </form>
        <ul class="bn-hello__ideas" aria-label="Questions to start with">
<?php foreach (['Plan a Goa trip', 'Weekend in the hills', 'Hidden places in Rajasthan', 'Solo trip ideas'] as $q): ?>
          <li><a href="<?= $ask($q) ?>"><?= e($q) ?></a></li>
<?php endforeach; ?>
        </ul>
        <p class="ur-hint"><?= $bunny ? 'Bunny is an AI and can make mistakes. adi confirms every plan and price.' : 'Bunny’s own chat opens soon. Until then, your question opens in WhatsApp and adi answers it.' ?></p>
      </div>
    </div>
  </div>
</section>

<section class="ur-section hm-moods" aria-labelledby="mood-h">
  <div class="ur-wrap">
    <h2 id="mood-h">What kind of trip?</h2>
    <ul class="hm-mosaic">
<?php foreach ($data['moods'] as $k => $m) { if ($k !== 'short') { pl_card("/plans/?mood=$k", $m['photo'], "m-$k", $m['name'], $count(pl_mood_plans($k)), 'h3', true, $k === 'mountains' ? '(max-width:639px) 70vw, 420px' : '(max-width:639px) 40vw, 320px'); } } ?>
    </ul>
  </div>
</section>

<section class="ur-section pl-index" aria-labelledby="place-h">
  <div class="ur-wrap">
    <h2 id="place-h">Pick a place. Step into it.</h2>
    <ul class="pl-grid pl-flow">
<?php $i = 0; foreach ($places as $k) { pl_card("/plans/$k/", $regions[$k]['photo'], "r-$k", $regions[$k]['name'], $count(pl_plans($k)), 'h3', true, pl_flow_sizes($i++)); } ?>
    </ul>
    <p><a class="ur-btn ur-btn--ghost" href="/plans/">See all <?= count($regions) ?> places</a></p>
  </div>
</section>

<section class="ur-section hm-dark" aria-labelledby="short-h">
  <div class="ur-wrap">
    <h2 id="short-h">Only a weekend?</h2>
    <p class="ur-lede"><?= e($data['moods']['short']['line']) ?></p>
    <ul class="pl-grid">
<?php foreach ($short as $k) { pl_card("/plans/{$all[$k]['region']}/$k/", $k, "p-$k", $all[$k]['title'], pl_length($all[$k]), 'h3'); } ?>
    </ul>
    <p><a class="hm-more" href="/plans/?mood=short">See all <?= count(pl_mood_plans('short')) ?> short trips</a></p>
  </div>
</section>

<section class="ur-section" id="how" aria-labelledby="how-h">
  <div class="ur-wrap">
    <h2 id="how-h">How it works</h2>
    <ol class="hm-steps">
<?php /* the step titles are those of /how-it-works/, word for word */
foreach (['Enquire' => 'Two short steps, then it carries on in WhatsApp.',
    'Your quote, in 24 hours' => 'For your exact dates, with what’s included and what costs extra.',
    'A 30–50% advance' => 'Only to our business account, with a numbered invoice.',
    'Your voucher in 2 hours, or a full refund' => 'If we can’t confirm your booking, your money comes back.'] as $step => $text): ?>
      <li><h3><?= e($step) ?></h3><p><?= e($text) ?></p></li>
<?php endforeach; ?>
    </ol>
    <div class="hm-trust">
      <div>
        <h2>Why travel with us</h2>
        <ul class="ur-ticks">
          <li>One person on WhatsApp, usually a reply within the hour</li>
          <li>Stays we’ve checked ourselves</li>
          <li>What’s included, what’s not, what extras cost — before you pay</li>
          <li>Pay only to our business account, with a numbered invoice</li>
        </ul>
      </div>
      <div id="founder">
        <h2>Hi, I’m adi.</h2>
        <p class="ur-lede">About two years of independent travel across India. Based in Jaipur. I’m the one person on WhatsApp for your whole trip.</p>
        <p><strong>We’re new.</strong> First departures are from February 2027, so there are no reviews yet. What protects you: you pay only to the business account, you get a numbered invoice, and your voucher comes within 2 hours of confirmation or you get a full refund.</p>
        <p class="hm-links"><a href="/about/">Read our story</a> <a href="https://www.instagram.com/<?= e(UR_IG_FOUNDER) ?>/">@<?= e(UR_IG_FOUNDER) ?> on Instagram</a></p>
      </div>
    </div>
    <p class="ur-muted">Photos show the places, not our trips. Every plan is a draft until our local partners confirm it.</p>
    <?php pl_credits($photos); ?>
  </div>
</section>

<section class="ur-section hm-hotels" aria-labelledby="hotels-h">
  <div class="ur-wrap hm-hotels__in">
    <div>
      <h2 id="hotels-h">Own a hotel or a homestay?</h2>
      <p class="ur-lede">Connect with us. Tell us about your place and the price you want to receive. We check it ourselves, then you join.</p>
    </div>
    <p class="ur-actions"><a class="ur-btn ur-btn--secondary" href="/partners/">Connect your hotel</a> <a href="/partner/login/">Partner log in</a></p>
  </div>
</section>

</div>
<?php
ur_closing();
ur_page_end();
