<?php
/* Bunny, the AI trip guide. The questions below are plain HTML; assets/js/bunny.js asks them one at a time
   as a chat, saves them through /api/bunny.php and then carries the conversation. */
require __DIR__ . '/../private_lib/render.php';
require_once __DIR__ . '/../private_lib/bunny.php';
if (!ur_bunny_on(ur_config())) {
    ur_not_found();
}
ur_page_start([
    'title'       => 'Plan my trip with Bunny, our AI guide | Unraveled Road',
    'description' => 'Tell Bunny your dates, mood and city. It suggests offbeat trips and stays from places we know.',
    'family'      => 'compass',
    'path'        => '/plan-my-trip/',
    'css'         => ['brand', 'bunny'],
    'js'          => ['bunny'],
    'bar'         => false,
]);
$img   = fn(string $name): string => e(ur_asset('/assets/img/bunny/' . $name . '.webp'));
$token = ur_form_token();
$moods = ['slow' => 'Relax', 'adventure' => 'Adventure', 'culture' => 'Culture', 'honeymoon' => 'Romantic', 'snow' => 'Snow', 'hills' => 'Hills', 'desert' => 'Desert', 'beach' => 'Beach'];
$ask   = function (string $emote, string $text, string $id) use ($img): void { ?>
      <div class="bn-msg"><img src="<?= $img($emote) ?>" alt="" width="72" height="72"><p id="<?= e($id) ?>"><?= e($text) ?></p></div>
<?php };
?>
<section class="ur-section bn">
  <div class="ur-wrap bn__in">
    <div class="bn__side">
      <p class="ur-eyebrow">AI trip guide</p>
      <h1 data-rise>Hi, main Bunny!</h1>
      <p class="ur-lede">India ki un jagahon ka plan, jo sabko nahi pata. Dates aur mood batao, baaki mujh par.</p>
      <div class="bn-fig"><img class="bn__body" src="<?= $img('bunny') ?>" alt="Bunny, our cartoon guide, in a red checked shirt and jeans" width="315" height="900">
      <p class="bn-line"><?= e(UR_BUNNY_LINE) ?></p></div>
    </div>
    <div class="ur-panel bn__chat" data-bunny>
      <p data-nojs>The chat needs JavaScript. <a href="<?= e(ur_wa()) ?>">Message us on WhatsApp</a> and adi will plan it with you.</p>
      <div class="bn-log" data-log role="log" aria-label="Chat with Bunny" tabindex="0" data-js></div>
      <form class="bn-ask" data-start data-js novalidate>
        <input type="hidden" name="form_ts" value="<?= e((string) $token['ts']) ?>">
        <input type="hidden" name="form_sig" value="<?= e($token['sig']) ?>">
        <div class="ur-hp" aria-hidden="true"><label>Website <input name="hp_website" tabindex="-1" autocomplete="off"></label></div>

        <fieldset data-q aria-labelledby="bq1">
<?php $ask('good-vibes', 'Sabse pehle: chhutti kab se kab tak hai?', 'bq1'); ?>
          <div class="ur-dates">
            <label><span class="ur-label">From</span><input class="ur-input" type="date" name="date_from" min="<?= date('Y-m-d') ?>" required></label>
            <label><span class="ur-label">To</span><input class="ur-input" type="date" name="date_to" min="<?= date('Y-m-d') ?>" required></label>
          </div>
        </fieldset>
        <fieldset data-q aria-labelledby="bq2" hidden>
<?php $ask('hmm', 'Mood kaisa hai? Ek ya zyada chuno.', 'bq2'); ?>
          <div class="ur-chips">
<?php foreach ($moods as $value => $label): ?>
            <label class="ur-chip"><input type="checkbox" name="vibe" value="<?= e($value) ?>"><span><?= e($label) ?></span></label>
<?php endforeach; ?>
          </div>
        </fieldset>
        <fieldset data-q aria-labelledby="bq3" hidden>
<?php $ask('cool', 'Abhi kis sheher mein rehte ho? Wahin se best route dekhunga.', 'bq3'); ?>
          <label><span class="ur-label">City</span><input class="ur-input" name="city" maxlength="60" autocomplete="address-level2" required></label>
        </fieldset>
        <fieldset data-q aria-labelledby="bq4" hidden>
<?php $ask('smart', 'Kitne log, aur budget per person?', 'bq4'); ?>
          <div class="ur-dates">
            <label><span class="ur-label">People</span><input class="ur-input" type="number" name="pax" min="1" max="20" value="2" inputmode="numeric" required></label>
            <label><span class="ur-label">Budget per person</span><select class="ur-input" name="budget_band" required><option value="">Choose</option>
<?php foreach (UR_LEAD_BUDGETS as $value => $label): ?>
              <option value="<?= e($value) ?>"><?= e($label) ?></option>
<?php endforeach; ?>
            </select></label>
          </div>
        </fieldset>
        <fieldset data-q aria-labelledby="bq5" hidden>
<?php $ask('please', 'Last cheez: naam aur WhatsApp number. Final quote adi wahin bhejega.', 'bq5'); ?>
          <div class="ur-dates">
            <label><span class="ur-label">Name</span><input class="ur-input" name="name" maxlength="60" autocomplete="name" required></label>
            <label><span class="ur-label">WhatsApp number</span><input class="ur-input" type="tel" name="whatsapp" maxlength="20" autocomplete="tel" inputmode="tel" required></label>
          </div>
          <label class="ur-check"><input type="checkbox" name="consent" value="1" required><span>Contact me on WhatsApp about this trip. My answers and this chat, without my name or number, go to an AI service. <a href="/privacy/#bunny">Privacy</a></span></label>
        </fieldset>
        <p class="ur-error" data-error role="alert"></p>
        <div class="ur-form__actions">
          <button type="button" class="ur-form__back" data-back aria-label="Back" hidden><?= ur_icon('arrow') ?></button>
          <button class="ur-btn ur-btn--primary" data-next>Next</button>
        </div>
      </form>
      <form class="bn-say" data-say hidden>
        <div class="bn-quick" data-quick></div>
        <div class="bn-say__row">
          <label class="ur-vh" for="bn-text">Message to Bunny</label>
          <textarea class="ur-input" id="bn-text" name="text" rows="1" maxlength="<?= UR_BUNNY_TEXT_MAX ?>" placeholder="Bunny se poocho" required></textarea>
          <button class="ur-btn ur-btn--primary">Send</button>
        </div>
        <p class="ur-hint">Bunny is an AI and can make mistakes. adi confirms every plan and price.</p>
      </form>
    </div>
  </div>
</section>
<?php ur_page_end();
