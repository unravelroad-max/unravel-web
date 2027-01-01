<?php
/* The plan pages (/plans/…): reads private_data/plans.json and prints the shared parts.
   Every plan is a draft until a vendor confirms it, and is enquiry-only: no price, no fixed date.
   Photos are licensed pictures of the place. Their credits are in private_data/plan-photos.json. */
declare(strict_types=1);

/* A plan's "for" in plans.json says who sees it, and nobody else does. Solo and friends get the lesser-known places,
   honeymoons only the slow trips. A plan with an empty "for" is a well-known place: it shows only when nobody has been chosen. */
const PL_FOR = [ // key => [chip, how the WhatsApp message says it, what we do for them, heading]
    'solo'      => ['Solo', 'travelling solo', 'Lesser-known places, planned for one person. You travel at your own pace. We’ll say honestly how each place works when you’re alone.', 'Solo plans'],
    'group'     => ['Friends', 'travelling with friends', 'Places most trips miss. A private trip for your own group: nobody you don’t know is added.', 'Plans for friends'],
    'couple'    => ['Couple', 'travelling as a couple', 'A private trip for two, at your own pace.', 'Plans for couples'],
    'honeymoon' => ['Honeymoon', 'on our honeymoon', 'Slow days, planned around better stays. Ask for a candle-light dinner, flowers or a photo shoot. We tell you what each one adds before you pay.', 'Honeymoon plans'],
];

const PL_TRIP = ['goa-couple-getaway' => 'goa-couple-getaway', 'kashmir-couple' => 'kashmir-snow', 'jaisalmer-desert-camp' => 'jaisalmer-desert-camp']; // trip => the plan that shows it day by day

/* How wide a card is drawn. 35vw is a little under the truth, so phones take the 420px file and the home page stays light. */
const PL_TILE = '(max-width:639px) 35vw, (max-width:1023px) 33vw, 300px';
const PL_WIDE = '(max-width:639px) 92vw, 600px';

/** How wide card number $i (from 0) of a .pl-flow list is drawn: plans.css gives phones a full-width card in every five, wide screens a double one in every three. */
function pl_flow_sizes(int $i): string
{
    return ($i % 5 === 0 ? '(max-width:639px) 70vw' : '(max-width:639px) 35vw') . ', (max-width:1023px) 33vw, ' . (in_array($i % 6, [0, 5], true) ? '600px' : '300px');
}

function pl_json(string $file): array
{
    static $read = [];
    return $read[$file] ??= json_decode((string) file_get_contents(dirname(__DIR__) . '/private_data/' . $file), true, 512, JSON_THROW_ON_ERROR);
}

/** Is the plan for this traveller? '' is everyone. */
function pl_fits(array $plan, string $for): bool
{
    return $for === '' || in_array($for, $plan['for'], true);
}

/** Plans by slug, narrowed to a region and a traveller when given. */
function pl_plans(string $region = '', string $for = ''): array
{
    $all = array_column(pl_json('plans.json')['plans'], null, 'slug');
    return array_filter($all, fn($p) => ($region === '' || $p['region'] === $region) && pl_fits($p, $for));
}

/** The plans of a mood (moods in plans.json). "short" is worked out: every plan of one or two nights. */
function pl_mood_plans(string $mood, string $for = ''): array
{
    $all = pl_plans('', $for);
    return $mood === 'short'
        ? array_filter($all, fn($p) => $p['nights'] <= 2)
        : array_intersect_key($all, array_flip(pl_json('plans.json')['moods'][$mood]['plans']));
}

function pl_length(array $plan): string
{
    return $plan['nights'] . ($plan['nights'] === 1 ? ' night' : ' nights') . ' · ' . ($plan['nights'] + 1) . ' days';
}

function pl_wa(array $plan, string $who = ''): string
{
    return ur_wa('Hi Unraveled Road, I’d like a quote for ' . $plan['title'] . ' (' . pl_length($plan) . ')' . ($who !== '' ? ', ' . $who : '') . '.');
}

function pl_img(string $photo, string $size): string
{
    return e(ur_asset("/assets/img/plans/$photo-$size.webp"));
}

/** The full-screen photo behind a page. $name is shared with the card that was clicked, so the browser grows one into the other. */
function pl_scene(string $photo, string $name): void
{
    ?>
<div class="pl-scene" style="view-transition-name:<?= e($name) ?>">
  <picture><source media="(max-aspect-ratio:4/5)" srcset="<?= pl_img($photo, 'tall') ?>" width="860" height="1290"><img src="<?= pl_img($photo, 'wide') ?>" width="1920" height="1200" alt="<?= e(pl_json('plan-photos.json')[$photo]['alt']) ?>" fetchpriority="high"></picture>
</div>
<?php
}

/** The cards of a list of plans. $for goes with the link, so the plan page keeps talking to the same traveller. */
function pl_plan_cards(array $plans, string $for, string $h = 'h2', bool $place = false, bool $lazy = false): void
{
    $n = 0;
    foreach ($plans as $p) {
        pl_card("/plans/{$p['region']}/{$p['slug']}/" . ($for !== '' ? "?for=$for" : ''), $p['slug'], 'p-' . $p['slug'], $p['title'],
            ($place ? pl_json('plans.json')['regions'][$p['region']]['name'] . "\u{00A0}· " : '') . pl_length($p) . (empty($p['soon']) ? '' : ' · coming soon'),
            $h, $lazy || $n > 3, count($plans) === 1 ? PL_WIDE : pl_flow_sizes($n));
        $n++;
    }
}

function pl_card(string $href, string $photo, string $name, string $title, string $sub, string $h, bool $lazy = true, string $sizes = PL_TILE): void
{
    ?>
<li class="pl-card"><a href="<?= e($href) ?>" style="--card:c-<?= e($name) ?>">
  <img src="<?= pl_img($photo, 'card') ?>" srcset="<?= pl_img($photo, 'small') ?> 420w, <?= pl_img($photo, 'card') ?> 600w" sizes="<?= $sizes ?>" width="600" height="750" alt=""<?= $lazy ? ' loading="lazy"' : '' ?> style="view-transition-name:<?= e($name) ?>">
  <span class="pl-card__t"><<?= $h ?>><?= e($title) ?></<?= $h ?>><span><?= e($sub) ?></span></span>
</a></li>
<?php
}

/** "Who's travelling?" as plain links, so the choice works with no JavaScript and can be shared. $plans: what the page can show; a traveller with none of them gets no link. */
function pl_chips(string $path, string $for, array $plans): void
{
    echo '<nav class="pl-chips" aria-label="Who’s travelling?">';
    foreach (['' => ['Everyone']] + PL_FOR as $key => $t) {
        if ($key !== $for && !array_filter($plans, fn($p) => pl_fits($p, $key))) {
            continue;
        }
        echo '<a href="' . e($path . ($key !== '' ? (str_contains($path, '?') ? '&' : '?') . 'for=' . $key : '')) . '"' . ($key === $for ? ' aria-current="true"' : '') . '>' . e($t[0]) . '</a>';
    }
    echo '</nav>';
}

/** The licences ask for the photographer, the licence and a link, for every photo on the page. */
function pl_credits(array $photos): void
{
    echo '<details class="pl-credits"><summary>Photo credits</summary><p>These are pictures of the places, not of our trips. Cropped and resized.</p><ul>';
    foreach (array_unique($photos) as $photo) {
        $c = pl_json('plan-photos.json')[$photo];
        echo '<li>' . e($c['alt']) . ': <a href="' . e($c['page']) . '" rel="noopener">' . e($c['artist']) . '</a>, '
            . ($c['licurl'] !== '' ? '<a href="' . e($c['licurl']) . '" rel="noopener">' . e($c['lic']) . '</a>' : e($c['lic'])) . '</li>';
    }
    echo '</ul></details>';
}
