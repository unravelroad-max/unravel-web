<?php
/* Stays: the price rule and the ONLY code that may read stays for a public page.

   The price rule (founder, 24 Dec 2026): the owner proposes the amount they receive per night,
   lower than their regular price. We add our share on top; that is the traveller's price.
   Nothing an owner types reaches the site by itself: a price is live only when the founder has
   approved it, at our suggested price or his own (28 Dec 2026; before that it went live after 48 hours).

   Hidden until a booking is confirmed: everything in the table stay_private, the owner's own room
   names, how many rooms exist, and which vendor a stay belongs to. ur_stays_public() reads a
   fixed list of columns and never touches stay_private. Do not add a column to it without
   checking that tests/stays.php (the leak test) still passes. */
declare(strict_types=1);

require_once dirname(__DIR__) . '/private_config/load.php';
require_once __DIR__ . '/db.php';

const UR_STAY_MARGIN_PCT      = 10;            // our share of the traveller's price
const UR_STAY_ROUND_PAISE     = 5000;          // the traveller's price is rounded up to ₹50
const UR_STAY_FIRST_NIGHT     = '2027-02-01';  // no stay before February 2027
const UR_STAY_BADGE_MONTHS    = 12;            // a visit older than this no longer counts
const UR_STAY_TERMS_VERSION   = 'p2';

const UR_STAY_KINDS = [
    'hotel' => 'Hotel', 'homestay' => 'Homestay', 'hostel' => 'Hostel or dormitory', 'pg' => 'PG', 'camp' => 'Camp',
];
const UR_STAY_MEALS = [
    'EP' => 'Room only', 'CP' => 'Breakfast included', 'MAP' => 'Breakfast and dinner included', 'AP' => 'All meals included',
];
const UR_STAY_AMENITIES = [
    'wifi' => 'Wi-Fi', 'hot_water' => 'Hot water', 'heater' => 'Room heater', 'ac' => 'Air conditioning',
    'power_backup' => 'Power backup', 'parking' => 'Parking', 'kitchen' => 'Kitchen you can use',
    'meals' => 'Meals on request', 'laundry' => 'Laundry', 'lockers' => 'Lockers', 'common_room' => 'Common room',
    'view' => 'Mountain or valley view', 'bonfire' => 'Bonfire area', 'pets' => 'Pets welcome',
];

/** The database, or null when it is not set up or cannot be reached: the caller shows a plain "try again later". */
function ur_stays_db(): ?PDO
{
    static $pdo = false;
    if ($pdo === false) {
        try {
            $pdo = ur_db(ur_config());
        } catch (Throwable $e) {
            error_log('ur-stays: the database cannot be reached (' . get_class($e) . ')');
            $pdo = null;
        }
    }
    return $pdo;
}

/** Now in Jaipur time, 'Y-m-d H:i:s'. UR_TEST_NOW fixes the clock for the checks, on the local server only. */
function ur_stays_now(): string
{
    $fake = in_array(PHP_SAPI, ['cli', 'cli-server'], true) ? (string) getenv('UR_TEST_NOW') : '';
    return date('Y-m-d H:i:s', $fake !== '' ? strtotime($fake) : time());
}

/** "UR-S-0142" for stay 142. */
function ur_stay_code(int $id): string
{
    return sprintf('UR-S-%04d', $id);
}

/** What the traveller pays for a night the owner receives $netPaise for. */
function ur_stay_sell(int $netPaise): int
{
    $raw = intdiv($netPaise * 100 + (100 - UR_STAY_MARGIN_PCT) - 1, 100 - UR_STAY_MARGIN_PCT); // net ÷ 0.90, rounded up
    return intdiv($raw + UR_STAY_ROUND_PAISE - 1, UR_STAY_ROUND_PAISE) * UR_STAY_ROUND_PAISE;
}

/** The most an owner may ask for a night they normally sell at $regularPaise, so we are never dearer than them. */
function ur_stay_max_net(int $regularPaise): int
{
    $sell = intdiv($regularPaise, UR_STAY_ROUND_PAISE) * UR_STAY_ROUND_PAISE; // the highest rounded price not above regular
    return intdiv($sell * (100 - UR_STAY_MARGIN_PCT), 100);
}

/** null when a proposed pair of prices is acceptable, otherwise the sentence to show the owner. */
function ur_stay_rate_problem(int $regularPaise, int $netPaise): ?string
{
    if ($regularPaise < 10000 || $regularPaise > 10000000) {
        return 'Enter your regular price per night, between ₹100 and ₹1,00,000.';
    }
    if ($netPaise <= 0 || $netPaise > ur_stay_max_net($regularPaise)) {
        return 'Your price for us can be at most ₹' . number_format(intdiv(ur_stay_max_net($regularPaise), 100))
            . ' for this regular price, so a traveller never pays more with us than with you.';
    }
    return null;
}

/**
 * Who on our side is making this request: ['who' => 'founder' | 'team:5', 'name', 'role'], or null for an
 * owner and for the public. Set once by ur_ops_run() and the API; read by the history and by ur_notify().
 */
function ur_actor(?array $set = null): ?array
{
    static $actor = null;
    return $actor = $set ?? $actor;
}

/** Add one line to a vendor's history. $kind is 'system' for what the site did, or a contact typed in /ops/. */
function ur_vendor_event(PDO $pdo, int $vendorId, string $note, string $now, string $kind = 'system'): void
{
    $pdo->prepare('INSERT INTO vendor_events (vendor_id, kind, actor, note, created_at) VALUES (?, ?, ?, ?, ?)')->execute([$vendorId, $kind, ur_actor()['name'] ?? null, $note, $now]);
}

/** The first night anyone can book, seen from $today ('Y-m-d'). Prices on cards are for the week after it. */
function ur_stay_first_night(string $today): string
{
    return max($today, UR_STAY_FIRST_NIGHT);
}

/** The weekday night and the Friday night that cards and the admin checklist price: the first on or after the first bookable night. */
function ur_stay_card_nights(string $today): array
{
    $first = ur_stay_first_night($today);
    return [date('Y-m-d', strtotime($first . ' tuesday')), date('Y-m-d', strtotime($first . ' friday'))];
}

/**
 * The rooms a "from" price may use: not the women-only ones, unless every room is women-only.
 * A mixed group must be able to book the price it is shown.
 */
function ur_stay_open_rooms(array $rooms): array
{
    $open = array_values(array_filter($rooms, fn($r) => empty($r['women_only'])));
    return $open ?: $rooms;
}

/**
 * The live (approved) rate rows of the given rooms, oldest start first: [room_id => [row, ...]].
 */
function ur_stay_live_rates(PDO $pdo, array $roomIds): array
{
    if (!$roomIds) {
        return [];
    }
    $q = $pdo->prepare(
        "SELECT room_id, valid_from, sell_paise, weekend_sell_paise FROM stay_rates
          WHERE room_id IN (" . implode(',', array_fill(0, count($roomIds), '?')) . ")
            AND status = 'approved'
          ORDER BY valid_from, decided_at, id"
    );
    $q->execute(array_map('intval', array_values($roomIds)));
    $out = [];
    foreach ($q as $row) {
        $out[(int) $row['room_id']][] = $row;
    }
    return $out;
}

/** The traveller's price in paise for one unit on $night ('Y-m-d'), or null when no live rate covers it. */
function ur_stay_night_price(array $rates, string $night): ?int
{
    $hit = null;
    foreach ($rates as $r) { // oldest first, so the newest row that has started wins
        if ($r['valid_from'] <= $night) {
            $hit = $r;
        }
    }
    if (!$hit) {
        return null;
    }
    $weekend = in_array(date('N', strtotime($night)), ['5', '6'], true); // Friday and Saturday nights
    return (int) ($weekend && $hit['weekend_sell_paise'] !== null ? $hit['weekend_sell_paise'] : $hit['sell_paise']);
}

/** How many rooms or beds $guests people need of this room type. */
function ur_stay_units(array $room, int $guests): int
{
    return $room['unit'] === 'bed_night' ? $guests : (int) ceil($guests / max(1, (int) $room['max_guests']));
}

/**
 * The price of a room type for a party and dates.
 *   $room   needs unit, max_guests
 *   $rates  that room's rows from ur_stay_live_rates()
 * Returns ['units' => int, 'total' => paise, 'per_person_night' => paise] or null when any night has no price.
 */
function ur_stay_quote(array $room, array $rates, string $checkin, int $nights, int $guests): ?array
{
    $units = ur_stay_units($room, $guests);
    $total = 0;
    for ($i = 0; $i < $nights; $i++) {
        $price = ur_stay_night_price($rates, date('Y-m-d', strtotime($checkin . ' +' . $i . ' day')));
        if ($price === null) {
            return null; // refuse, never under-charge
        }
        $total += $price * $units;
    }
    return ['units' => $units, 'total' => $total, 'per_person_night' => (int) ceil($total / ($guests * $nights))];
}

/**
 * Every stay the public may see, newest visit first. A stay is public when it is live, was visited
 * within UR_STAY_BADGE_MONTHS, has at least one live room with a live price, and has a photo.
 *
 * Each stay: code, slug (the code in lower case, for /stays/{slug}/), kind, kind_label, title, region,
 * area, state, description, nearby, house_rules, amenities [key => label], meal, meal_label,
 * checkin_time, checkout_time ('H:i' or ''), visited ('Y-m'),
 * photos [[src, alt, width, height, room]], and
 * rooms [[id, name, unit, max_guests, bathroom, women_only, price, weekend_price]] where price is the
 * traveller's price in paise for one unit on a weekday night in the first bookable week, and
 * weekend_price is null unless Friday and Saturday nights cost something else.
 */
function ur_stays_public(PDO $pdo, string $now): array
{
    $today = substr($now, 0, 10);
    $since = date('Y-m-d', strtotime($today . ' -' . UR_STAY_BADGE_MONTHS . ' months'));
    $q = $pdo->prepare(
        "SELECT id, code, kind, public_title, region, area_label, state, description, nearby, house_rules,
                amenities, meal_plan, checkin_time, checkout_time, verified_on
           FROM stays WHERE status = 'live' AND verified_on >= ? AND public_title <> ''
          ORDER BY verified_on DESC, id DESC"
    );
    $q->execute([$since]);
    $stays = [];
    foreach ($q as $s) {
        $stays[(int) $s['id']] = $s;
    }
    if (!$stays) {
        return [];
    }
    $in = implode(',', array_keys($stays)); // integers from the database

    $rooms = [];
    foreach ($pdo->query(
        "SELECT id, stay_id, public_name, unit, max_guests, bathroom, women_only FROM stay_rooms
          WHERE stay_id IN ($in) AND status = 'live' AND public_name IS NOT NULL AND public_name <> '' ORDER BY id"
    ) as $r) {
        $rooms[(int) $r['id']] = $r;
    }
    $rates  = ur_stay_live_rates($pdo, array_keys($rooms));
    $photos = [];
    foreach ($pdo->query(
        "SELECT stay_id, room_id, file, width, height, alt_text FROM stay_photos WHERE stay_id IN ($in) ORDER BY sort, id"
    ) as $p) {
        $photos[(int) $p['stay_id']][] = [
            'src' => '/assets/stays/' . $p['file'], 'alt' => (string) $p['alt_text'],
            'width' => (int) $p['width'], 'height' => (int) $p['height'],
            'room' => $p['room_id'] === null ? null : (int) $p['room_id'],
        ];
    }

    [$weekday, $friday] = ur_stay_card_nights($today);
    $out     = [];
    foreach ($stays as $id => $s) {
        $list = [];
        foreach ($rooms as $rid => $r) {
            $price = (int) $r['stay_id'] === $id ? ur_stay_night_price($rates[$rid] ?? [], $weekday) : null;
            if ($price === null) {
                continue; // not this stay's room, or no live price yet
            }
            $weekend = ur_stay_night_price($rates[$rid], $friday);
            $list[]  = [
                'id' => $rid, 'name' => (string) $r['public_name'], 'unit' => (string) $r['unit'],
                'max_guests' => (int) $r['max_guests'], 'bathroom' => (string) $r['bathroom'],
                'women_only' => (bool) $r['women_only'], 'price' => $price,
                'weekend_price' => $weekend !== null && $weekend !== $price ? $weekend : null,
            ];
        }
        if (!$list || empty($photos[$id])) {
            continue; // nothing priced, or no photo of ours yet
        }
        $keys  = array_intersect(array_keys(UR_STAY_AMENITIES), explode(',', (string) $s['amenities']));
        $out[] = [
            'code' => (string) $s['code'], 'slug' => strtolower((string) $s['code']),
            'kind' => (string) $s['kind'], 'kind_label' => UR_STAY_KINDS[$s['kind']] ?? 'Stay',
            'title' => (string) $s['public_title'], 'region' => (string) $s['region'],
            'area' => (string) $s['area_label'], 'state' => (string) $s['state'],
            'description' => (string) $s['description'], 'nearby' => (string) $s['nearby'],
            'house_rules' => (string) $s['house_rules'],
            'amenities' => array_intersect_key(UR_STAY_AMENITIES, array_flip($keys)),
            'meal' => (string) $s['meal_plan'], 'meal_label' => UR_STAY_MEALS[$s['meal_plan']] ?? '',
            'checkin_time' => substr((string) $s['checkin_time'], 0, 5), 'checkout_time' => substr((string) $s['checkout_time'], 0, 5),
            'visited' => substr((string) $s['verified_on'], 0, 7),
            'photos' => $photos[$id] ?? [], 'rooms' => $list,
        ];
    }
    return $out;
}

/** One public stay by its slug or code, or null. Same shape as an item of ur_stays_public(). */
function ur_stay_public(PDO $pdo, string $code, string $now): ?array
{
    foreach (ur_stays_public($pdo, $now) as $s) { // shortcut: reads every live stay; fine to a few hundred, then query by code
        if ($s['slug'] === strtolower($code)) {
            return $s;
        }
    }
    return null;
}

/** The lowest price per person per night for $guests people across a stay's rooms, in paise. */
function ur_stay_from_price(array $stay, int $guests): int
{
    $best = PHP_INT_MAX;
    foreach (ur_stay_open_rooms($stay['rooms']) as $room) {
        $best = min($best, (int) ceil(ur_stay_units($room, $guests) * $room['price'] / $guests));
    }
    return $best;
}

/** "₹1,450" or "₹1,00,000" from paise: rounded up to the rupee, commas the Indian way. */
function ur_stay_money(int $paise): string
{
    return '₹' . preg_replace('/(\d)(?=(\d\d)+\d$)/', '$1,', (string) (int) ceil($paise / 100));
}
