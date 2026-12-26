<?php
/* The enquiry form: quote, custom trip and waitlist in one. Posts to /api/lead.php (TRD section 6).
   Works with no JavaScript as a plain form; site.js turns it into two steps and posts JSON.
   $f: id (prefix, unique on the page), type (quote|custom|waitlist), package (slug or ''),
       switchable (true only in the quote sheet: every group is printed so site.js can change type). */
$id   = $f['id'];
$type = in_array($f['type'], ['quote', 'custom', 'waitlist'], true) ? $f['type'] : 'custom';
$slug = (string) $f['package'];
$all  = !empty($f['switchable']);
$page = ur_page();

/* Is a group printed at all, and the attributes that switch it off when it is not for this type. */
$has = fn(string $types): bool => $all || in_array($type, explode(' ', $types), true);
$for = fn(string $types): string => ' data-for="' . $types . '"' . (in_array($type, explode(' ', $types), true) ? '' : ' hidden disabled');

/* Sent without JavaScript and refused: the endpoint sends the visitor back with their answers and the
   reasons (see formtoken.php). The first form on the page shows them. */
$flash  = ur_flash_errors();
$old    = is_array($flash['old'] ?? null) ? $flash['old'] : [];
$errors = is_array($flash['errors'] ?? null) ? $flash['errors'] : [];
$pre    = !$flash && is_array($page['prefill'] ?? null) ? $page['prefill'] : []; // answers a page fills in (a stay page: which stay, how many people)
$v      = fn(string $k): string => is_string($old[$k] ?? null) ? $old[$k] : (string) ($pre[$k] ?? '');
if ($flash && $all && $v('type') === 'waitlist') {
    $type = 'waitlist';
}
if ($flash && $type !== 'waitlist') {
    $slug = $v('package_slug');
    $type = $slug === '' ? 'custom' : 'quote';
}
$fields = ['package_slug', 'destination_idea', 'vibe', 'travel_month', 'date_from', 'date_to', 'pax', 'hub', 'budget_band',
    'stay_category', 'preferred_month', 'party', 'name', 'whatsapp', 'note', 'consent'];
$bad  = fn(string ...$names): string => array_intersect_key($errors, array_flip($names)) ? ' is-bad' : '';
$errp = function (string $key, string ...$names) use ($errors, $id): void {
    $msg = '';
    foreach ($names ?: [$key] as $n) {
        $msg = $msg !== '' ? $msg : (is_string($errors[$n] ?? null) ? $errors[$n] : '');
    }
    echo '<p class="ur-error" id="' . e($id . '-' . $key) . '-err"' . ($msg === '' ? ' hidden' : '') . '>' . e($msg) . '</p>';
};

$token = function_exists('ur_form_token') ? ur_form_token() : ['ts' => '', 'sig' => ''];
$get   = fn(string $k): string => mb_substr(is_string($_GET[$k] ?? null) ? $_GET[$k] : '', 0, 120);

/* Months on offer: this month to twelve months on, and never before February 2027. */
$first  = max(new DateTimeImmutable('first day of this month'), new DateTimeImmutable('2027-02-01'));
$last   = new DateTimeImmutable('first day of +12 months');
$months = [];
for ($m = $first; $m <= $last; $m = $m->modify('+1 month')) {
    $months[$m->format('Y-m')] = $m->format('F Y');
}
$minDate = max(new DateTimeImmutable('today'), new DateTimeImmutable('2027-02-01'))->format('Y-m-d');

$open = array_filter(ur_packages(), fn($p) => $p['status'] !== 'waitlist');

/* Radio chips. $opts: value => label. */
$chips = function (string $name, array $opts, string $checked = '', bool $required = false) use ($v, $errp): void {
    echo '<div class="ur-chips">';
    $checked = $v($name) !== '' ? $v($name) : $checked;
    $i = 0;
    foreach ($opts as $value => $label) {
        echo '<label class="ur-chip"><input type="radio" name="' . e($name) . '" value="' . e((string) $value) . '"'
            . ((string) $value === $checked ? ' checked' : '') . ($required && $i++ === 0 ? ' required' : '') . '><span>' . e($label) . '</span></label>';
    }
    echo '</div>';
    $errp($name);
};
?>
<form class="ur-form" id="<?= e($id) ?>" method="post" action="/api/lead.php#form-error" data-ur-form data-type="<?= e($type) ?>">
  <input type="hidden" name="type" value="<?= e($type) ?>">
  <input type="hidden" name="utm_source" value="<?= e($get('utm_source')) ?>">
  <input type="hidden" name="utm_medium" value="<?= e($get('utm_medium')) ?>">
  <input type="hidden" name="utm_campaign" value="<?= e($get('utm_campaign')) ?>">
  <input type="hidden" name="referrer" value="<?= e(mb_substr((string) ($_SERVER['HTTP_REFERER'] ?? ''), 0, 120)) ?>">
  <input type="hidden" name="landing_path" value="<?= e(mb_substr($page['path'], 0, 120)) ?>">
  <input type="hidden" name="form_ts" value="<?= e((string) $token['ts']) ?>">
  <input type="hidden" name="form_sig" value="<?= e((string) $token['sig']) ?>">
  <div class="ur-hp" aria-hidden="true"><label>Leave this empty <input type="text" name="hp_website" tabindex="-1" autocomplete="off"></label></div>

<?php if ($flash):
    $count = count(array_intersect_key($errors, array_flip($fields)));
    $loose = array_filter(array_diff_key($errors, array_flip($fields)), 'is_string'); // type, form: no input of their own
    if (is_string($flash['error'] ?? null)) {
        $loose[] = $flash['error'];
    }
    $waBack = is_string($flash['wa_url'] ?? null) && str_starts_with($flash['wa_url'], 'https://wa.me/') ? $flash['wa_url'] : ur_wa($page['wa_text']);
?>
  <div class="ur-alert" id="form-error" data-form-alert role="alert" tabindex="-1">
<?php if ($count): ?>
    <p><?= $count === 1 ? '1 thing' : $count . ' things' ?> to fix below. What you typed is kept.</p>
<?php elseif (!$loose): ?>
    <p>Couldn’t send. Your details are safe in this form — try again, or message us on WhatsApp.</p>
<?php endif; ?>
<?php foreach ($loose as $msg): ?>
    <p><?= e($msg) ?></p>
<?php endforeach; ?>
    <a class="ur-wa-link" href="<?= e($waBack) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Or skip the form: chat on WhatsApp</span></a>
  </div>
<?php else: ?>
  <div class="ur-alert" data-form-alert role="alert" tabindex="-1" hidden></div>
<?php endif; ?>

<?php if ($has('quote custom')): ?>
  <fieldset class="ur-step" data-step="1"<?= $for('quote custom') ?>>
    <legend class="ur-step__legend" tabindex="-1"><span data-js>Step 1 of 2: </span>the trip</legend>

    <div class="ur-field<?= $bad('package_slug') ?>" data-field="package_slug">
      <label class="ur-label" for="<?= e($id) ?>-trip">Which trip?</label>
      <select class="ur-input" id="<?= e($id) ?>-trip" name="package_slug" aria-describedby="<?= e($id) ?>-package_slug-err">
        <option value="">Not sure yet, or somewhere else</option>
<?php foreach ($open as $p): ?>
        <option value="<?= e($p['slug']) ?>"<?= $p['slug'] === $slug ? ' selected' : '' ?>><?= e($p['title']) ?></option>
<?php endforeach; ?>
      </select>
      <?php $errp('package_slug'); ?>

    </div>

    <fieldset class="ur-group" data-for="custom"<?= $type === 'custom' ? '' : ' hidden disabled' ?>>
      <div class="ur-field<?= $bad('destination_idea') ?>" data-field="destination_idea">
        <label class="ur-label" for="<?= e($id) ?>-where">Where do you want to go? <span class="ur-opt">Optional</span></label>
        <input class="ur-input" id="<?= e($id) ?>-where" name="destination_idea" type="text" maxlength="120" autocomplete="off" value="<?= e($v('destination_idea')) ?>" aria-describedby="<?= e($id) ?>-destination_idea-err">
        <?php $errp('destination_idea'); ?>

      </div>
<?php if (!$all): /* the sheet stays short; the custom trip page asks this too */ ?>
      <fieldset class="ur-field<?= $bad('vibe') ?>" data-field="vibe">
        <legend class="ur-label">What kind of place? <span class="ur-opt">Optional</span></legend>
        <?php $chips('vibe', ['snow' => 'Snow', 'desert' => 'Desert', 'beach' => 'Beach', 'hills' => 'Hills', 'culture' => 'Culture']); ?>

      </fieldset>
<?php endif; ?>
    </fieldset>

    <div class="ur-field<?= $bad('travel_month', 'date_from', 'date_to') ?>" data-field="travel_month date_from date_to">
      <div data-when="month">
        <label class="ur-label" for="<?= e($id) ?>-month">When?</label>
        <select class="ur-input" id="<?= e($id) ?>-month" name="travel_month" required aria-describedby="<?= e($id) ?>-when-err">
          <option value="">Choose a month</option>
<?php foreach ($months as $value => $label): ?>
          <option value="<?= e($value) ?>"<?= $value === $v('travel_month') ? ' selected' : '' ?>><?= e($label) ?></option>
<?php endforeach; ?>
        </select>
      </div>
      <p class="ur-hint" data-nojs>Or exact dates, if you know them.</p>
      <div class="ur-dates" data-when="dates">
        <div><label class="ur-label" for="<?= e($id) ?>-from">From</label><input class="ur-input" id="<?= e($id) ?>-from" name="date_from" type="date" min="<?= e($minDate) ?>" value="<?= e($v('date_from')) ?>" aria-describedby="<?= e($id) ?>-when-err"></div>
        <div><label class="ur-label" for="<?= e($id) ?>-to">To</label><input class="ur-input" id="<?= e($id) ?>-to" name="date_to" type="date" min="<?= e($minDate) ?>" value="<?= e($v('date_to')) ?>" aria-describedby="<?= e($id) ?>-when-err"></div>
      </div>
      <button type="button" class="ur-textbtn" data-when-toggle data-js>Use exact dates instead</button>
      <?php $errp('when', 'travel_month', 'date_from', 'date_to'); ?>

    </div>

    <div class="ur-field<?= $bad('pax') ?>" data-field="pax">
      <label class="ur-label" for="<?= e($id) ?>-pax">How many travellers?</label>
      <div class="ur-stepper">
        <button type="button" data-pax="-1" data-js aria-label="One traveller fewer">−</button>
        <input id="<?= e($id) ?>-pax" name="pax" type="number" inputmode="numeric" min="1" max="20" value="<?= e($v('pax') !== '' ? $v('pax') : '2') ?>" required aria-describedby="<?= e($id) ?>-pax-note <?= e($id) ?>-pax-err">
        <button type="button" data-pax="1" data-js aria-label="One more traveller">+</button>
      </div>
      <p class="ur-hint ur-pax-note" id="<?= e($id) ?>-pax-note" data-pax-note aria-live="polite">We run groups of 8–10. Tell us more and we’ll suggest a split or a private trip.</p>
      <?php $errp('pax'); ?>

    </div>

    <fieldset class="ur-field<?= $bad('hub') ?>" data-field="hub">
      <legend class="ur-label">Starting from</legend>
      <?php $chips('hub', ['jaipur' => 'Jaipur', 'delhi' => 'Delhi', 'self' => 'I’ll reach on my own'], in_array($_GET['hub'] ?? '', ['jaipur', 'delhi'], true) ? $_GET['hub'] : '', true); // ?hub= keeps a no-JS visitor's city ?>

    </fieldset>
  </fieldset>
<?php endif; ?>

  <fieldset class="ur-step" data-step="2">
    <legend class="ur-step__legend" tabindex="-1"><span data-js data-step-count<?= $type === 'waitlist' ? ' hidden' : '' ?>>Step 2 of 2: </span><?= $type === 'waitlist' ? 'your details' : 'you' ?></legend>

<?php if ($has('quote custom')): ?>
    <fieldset class="ur-group"<?= $for('quote custom') ?>>
      <fieldset class="ur-field<?= $bad('budget_band') ?>" data-field="budget_band">
        <legend class="ur-label">Budget per person</legend>
        <?php $chips('budget_band', ['lt15' => 'Under ₹15k', '15_25' => '₹15–25k', '25_40' => '₹25–40k', '40_60' => '₹40–60k', '60p' => '₹60k+'], '', true); ?>

      </fieldset>
      <fieldset class="ur-field<?= $bad('stay_category') ?>" data-field="stay_category">
        <legend class="ur-label">Stay</legend>
        <?php $chips('stay_category', ['homestay' => 'Homestay', '3star' => '3★', '4star' => '4★', 'boutique' => 'Boutique', 'unsure' => 'Not sure'], 'unsure'); ?>

      </fieldset>
    </fieldset>
<?php endif; ?>

<?php if ($has('waitlist')): ?>
    <fieldset class="ur-group"<?= $for('waitlist') ?>>
      <input type="hidden" name="package_slug" value="<?= e($type === 'waitlist' && $slug !== '' ? $slug : 'meghalaya') ?>" data-waitlist-slug>
      <fieldset class="ur-field<?= $bad('preferred_month') ?>" data-field="preferred_month">
        <legend class="ur-label">Which month suits you?</legend>
        <?php $chips('preferred_month', ['feb' => 'February', 'mar' => 'March', 'apr' => 'April', 'later' => 'Later'], '', true); ?>

      </fieldset>
      <fieldset class="ur-field<?= $bad('party') ?>" data-field="party">
        <legend class="ur-label">Who’s travelling?</legend>
        <?php $chips('party', ['couple' => 'A couple', 'group' => 'A group'], '', true); ?>

      </fieldset>
    </fieldset>
<?php endif; ?>

    <div class="ur-field<?= $bad('name') ?>" data-field="name">
      <label class="ur-label" for="<?= e($id) ?>-name">Your name</label>
      <input class="ur-input" id="<?= e($id) ?>-name" name="name" type="text" autocomplete="name" minlength="2" maxlength="60" value="<?= e($v('name')) ?>" required aria-describedby="<?= e($id) ?>-name-err">
      <?php $errp('name'); ?>

    </div>

    <div class="ur-field<?= $bad('whatsapp') ?>" data-field="whatsapp">
      <label class="ur-label" for="<?= e($id) ?>-wa">WhatsApp number</label>
      <div class="ur-tel"><span aria-hidden="true">+91</span><input class="ur-input" id="<?= e($id) ?>-wa" name="whatsapp" type="tel" inputmode="numeric" autocomplete="tel-national" pattern="(\+?91|0)?[ \-]?[6-9][0-9]{4}[ \-]?[0-9]{5}" value="<?= e($v('whatsapp')) ?>" required aria-describedby="<?= e($id) ?>-wa-hint <?= e($id) ?>-whatsapp-err"></div>
      <p class="ur-hint" id="<?= e($id) ?>-wa-hint">10 digits. We never ask for your email.</p>
      <?php $errp('whatsapp'); ?>

    </div>

<?php if ($has('quote custom')): ?>
    <fieldset class="ur-group"<?= $for('quote custom') ?>>
      <div class="ur-field<?= $bad('note') ?>" data-field="note">
        <label class="ur-label" for="<?= e($id) ?>-note">Anything else? <span class="ur-opt">Optional</span></label>
        <textarea class="ur-input" id="<?= e($id) ?>-note" name="note" rows="3" maxlength="500" aria-describedby="<?= e($id) ?>-note-err"><?= e($v('note')) ?></textarea>
        <?php $errp('note'); ?>

      </div>
    </fieldset>
<?php endif; ?>

    <div class="ur-field<?= $bad('consent') ?>" data-field="consent">
      <label class="ur-check"><input type="checkbox" name="consent" value="1"<?= in_array($v('consent'), ['1', 'on'], true) ? ' checked' : '' ?> required aria-describedby="<?= e($id) ?>-consent-err"><span>I agree that Unraveled Road may contact me on WhatsApp about this trip. <a href="/privacy/">Privacy policy</a></span></label>
      <?php $errp('consent'); ?>

    </div>
  </fieldset>

  <p class="ur-vh" role="status" data-form-status></p>
  <div class="ur-form__actions">
    <button type="button" class="ur-form__back" data-form-back hidden><?= ur_icon('arrow') ?><span class="ur-vh">Back</span></button>
    <button type="button" class="ur-btn ur-btn--primary" data-form-next hidden>Next: budget and contact</button>
    <?php /* The custom wording only where the visitor asked for a custom trip: a form in a page. The sheet opens as a quote (site.js changes it by entry point). */ ?>
    <button type="submit" class="ur-btn ur-btn--primary" data-form-send
      data-label-quote="Send — get my quote in 24 hours" data-label-custom="Send — plan my custom trip" data-label-waitlist="Join the waitlist"><?= $type === 'waitlist' ? 'Join the waitlist' : ($type === 'custom' && !$all ? 'Send — plan my custom trip' : 'Send — get my quote in 24 hours') ?></button>
  </div>
<?php if ($has('quote custom')): ?>
  <p class="ur-hint" data-for="custom"<?= $type === 'custom' ? '' : ' hidden' ?>>If we don’t have checked stays there yet, we’ll tell you honestly.</p>
<?php endif; ?>
  <p class="ur-form__alt">Rather talk? <a class="ur-wa-link" href="<?= e(ur_wa($page['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a> <span>We reply 9 AM–9 PM.</span></p>
</form>

<div class="ur-done" data-form-done="<?= e($id) ?>" tabindex="-1" role="group" aria-label="Request received" aria-describedby="<?= e($id) ?>-done-ref" hidden>
  <svg class="ur-done__tick" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="21"/><path d="M14 25l7 7 14-15"/></svg>
  <p class="ur-done__title">You’re done.</p>
  <p class="ur-done__ref" id="<?= e($id) ?>-done-ref">Got it, <span data-done-name></span>. <span data-done-what>Your request</span>: <strong data-done-ref></strong></p>
  <p>We reply on WhatsApp 9 AM–9 PM, usually within the hour. <span data-done-quote>Your full quote comes within 24 hours.</span></p>
  <p data-done-late hidden>It’s late — expect us by 10 AM.</p>
  <a class="ur-btn ur-btn--wa" data-done-wa href="<?= e(ur_wa($page['wa_text'])) ?>"><?= ur_icon('wa') ?>Continue on WhatsApp</a>
  <p class="ur-done__more">While you wait: <a href="/how-it-works/">How it works</a> · <a href="/cancellation-policy/">Cancellation policy</a></p>
</div>
