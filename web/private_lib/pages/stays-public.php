<?php
/* Helpers for the two public stays pages (public_html/stays.php and stay.php): the traveller's choices,
   prices for a party and for dates, and the words both pages share. Stays are read only through
   private_lib/stays.php; nothing here queries a stay table. assets/js/stays.js repeats st_best() and
   st_party() so the page can answer at once: change one, change the other (tests/stays-pages.php and
   tools/checks/stays/behaviour.mjs compare them). */
declare(strict_types=1);

require_once dirname(__DIR__) . '/stays.php';

const ST_MAX_GUESTS = 10;
const ST_MAX_NIGHTS = 14;

/** The traveller's choices from the address, made safe: guests 1-10, nights 1-14, checkin 'Y-m-d' or ''. */
function st_params(string $today): array
{
    $int = fn(string $k, int $def, int $max): int => is_string($_GET[$k] ?? null) && ctype_digit($_GET[$k]) ? max(1, min($max, (int) $_GET[$k])) : $def;
    $first   = ur_stay_first_night($today);
    $last    = date('Y-m-d', strtotime($first . ' +1 year'));
    $in      = is_string($_GET['checkin'] ?? null) ? $_GET['checkin'] : '';
    $d       = DateTimeImmutable::createFromFormat('!Y-m-d', $in);
    $checkin = $d && $d->format('Y-m-d') === $in && $in >= $first && $in <= $last ? $in : '';
    return ['guests' => $int('guests', 2, ST_MAX_GUESTS), 'nights' => $checkin === '' ? 1 : $int('nights', 1, ST_MAX_NIGHTS),
        'checkin' => $checkin, 'first' => $first, 'last' => $last];
}

/** The choices as a query string for a link ('' or '?guests=3&checkin=...'), defaults left out. */
function st_query(array $p, array $more = []): string
{
    $q = $more + array_filter(['guests' => $p['guests'] === 2 ? null : $p['guests'], 'checkin' => $p['checkin'] ?: null,
        'nights' => $p['checkin'] === '' ? null : $p['nights']]);
    return $q ? '?' . http_build_query($q) : '';
}

/**
 * Give every room 'p': what one room or bed costs for the whole stay, in paise. With no dates that is
 * the weekday price of one night; with dates it is the sum of those nights (weekend nights cost more),
 * or null when any night has no price. Never under-charge: a null room is not offered for those dates.
 */
function st_price_rooms(PDO $pdo, array $stays, string $now, string $checkin, int $nights): array
{
    $rates = [];
    if ($checkin !== '') {
        $ids = [];
        foreach ($stays as $s) {
            $ids = array_merge($ids, array_column($s['rooms'], 'id'));
        }
        $rates = ur_stay_live_rates($pdo, $ids, $now);
    }
    foreach ($stays as &$s) {
        foreach ($s['rooms'] as &$r) {
            $r['p'] = $checkin === '' ? $r['price'] : (ur_stay_quote($r, $rates[$r['id']] ?? [], $checkin, $nights, 1)['total'] ?? null);
        }
    }
    return $stays;
}

/**
 * The cheapest way for $guests people to stay: ['ppn' => paise per person per night, 'total' => paise for
 * everyone and every night], or null when no room has a price. Equal to ur_stay_from_price() without dates
 * and to the lowest ur_stay_quote() with them.
 */
function st_best(array $stay, int $guests, int $nights): ?array
{
    $best = null;
    foreach ($stay['rooms'] as $room) {
        if ($room['p'] === null) {
            continue;
        }
        $total = ur_stay_units($room, $guests) * $room['p'];
        $ppn   = (int) ceil($total / ($guests * $nights));
        if (!$best || $ppn < $best['ppn']) {
            $best = ['ppn' => $ppn, 'total' => $total];
        }
    }
    return $best;
}

function st_people(int $n): string
{
    return $n === 1 ? '1 person' : $n . ' people';
}

function st_nights(int $n): string
{
    return $n === 1 ? '1 night' : $n . ' nights';
}

/** "from ₹575 a person a night for 2 people": the three parts, so the page can mark the figure. */
function st_from(int $ppn, int $guests): array
{
    return [ur_stay_money($ppn), $guests === 1 ? 'a night' : 'a person a night', 'for ' . st_people($guests)];
}

/** One room's price for the party, in words. $nights and $when ('12 Feb 2027') are set only with dates. */
function st_party(array $room, int $guests, int $nights = 1, string $when = ''): string
{
    $units = ur_stay_units($room, $guests);
    $what  = $units . ' ' . ($room['unit'] === 'bed_night' ? 'bed' : 'room') . ($units === 1 ? '' : 's');
    if ($when !== '' && $room['p'] === null) {
        return 'No price yet for these dates.';
    }
    $total = $units * ($when === '' ? $room['price'] : $room['p']);
    $text  = 'For ' . st_people($guests) . ($when === '' ? '' : ', ' . st_nights($nights) . ' from ' . $when) . ': ' . $what . ', '
        . ur_stay_money($total) . ($when === '' ? ' a night.' : ' in total.');
    if ($guests === 1) {
        return $text . ($room['unit'] === 'room_night' && $room['max_guests'] > 1 ? ' One person pays for the whole room.' : '');
    }
    return $text . ' That is ' . ur_stay_money((int) ceil($total / ($guests * $nights))) . ' a person' . ($when === '' ? '.' : ' a night.');
}

/** "Visited by our team · Nov 2026" from 'Y-m'. */
function st_badge(string $ym): string
{
    $d = DateTimeImmutable::createFromFormat('!Y-m', $ym);
    return 'Visited by our team' . ($d ? ' · ' . $d->format('M Y') : '');
}

/** Stays cannot be read (the database is down or not set up): say so plainly, with 503, and stop. */
function st_down(): never
{
    http_response_code(503);
    header('Retry-After: 600');
    ur_page_start([
        'title'   => 'Stays cannot be shown right now | Unraveled Road',
        'family'  => 'compass',
        'css'     => ['brand', 'stays'],
        'noindex' => true,
        'wa_text' => 'Hi Unraveled Road, I’d like to ask about a stay.',
    ]);
    ?>
<section class="ur-section">
  <div class="ur-wrap ur-read">
    <h1>Stays cannot be shown right now.</h1>
    <p class="ur-lede">Please try again in a little while. You can still ask us about a stay.</p>
    <p class="ur-actions" data-bar-after><a class="ur-btn ur-btn--secondary" href="#quote" data-quote-open data-type="custom">Ask about a stay</a>
      <a class="ur-wa-link" href="<?= e(ur_wa(ur_page()['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
  </div>
</section>
    <?php
    ur_page_end();
    exit;
}
