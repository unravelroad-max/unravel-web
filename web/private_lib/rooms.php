<?php
/* How many rooms are free, night by night, and the owner's sold-out dates.
   Free = units_total minus every sold-out row that covers the night, never below 0: two rows over the
   same night add up. Room counts are never public: only /ops/, /partner/ and their API read this. */
declare(strict_types=1);

require_once __DIR__ . '/stays.php';
require_once __DIR__ . '/notices.php';
require_once __DIR__ . '/validate.php';

const UR_ROOMS_DAYS = [7, 14, 30]; // the ranges the screens offer
const UR_ROOMS_NEWS = 20;          // times a day the team hears about one room, so nobody can fill their list

/**
 * Rooms with their nights from $from for $days nights. Limit it to one vendor and/or one stay.
 * Rooms that are switched off are left out. Each row: room_id, name, public_name, unit, status, total,
 * stay_id, code, stay_status, public_title, vendor_id, hotel, nights ('Y-m-d' => [total, sold, free]).
 */
function ur_rooms_nights(PDO $pdo, string $from, int $days, ?int $vendorId = null, ?int $stayId = null): array
{
    $where = ["r.status <> 'off'"];
    $args  = [];
    foreach (['s.vendor_id' => $vendorId, 's.id' => $stayId] as $col => $v) {
        if ($v !== null) {
            $where[] = $col . ' = ?';
            $args[]  = $v;
        }
    }
    $q = $pdo->prepare(
        'SELECT r.id AS room_id, r.name, r.public_name, r.unit, r.status, r.units_total AS total, s.id AS stay_id, s.code, s.status AS stay_status,
                s.public_title, s.vendor_id, v.name AS hotel
           FROM stay_rooms r JOIN stays s ON s.id = r.stay_id JOIN vendors v ON v.id = s.vendor_id
          WHERE ' . implode(' AND ', $where) . ' ORDER BY s.id, r.id'
    );
    $q->execute($args);
    $rooms = $q->fetchAll();
    if (!$rooms) {
        return [];
    }
    $nights = [];
    for ($i = 0; $i < $days; $i++) {
        $nights[] = date('Y-m-d', strtotime($from . ' +' . $i . ' days'));
    }
    $ids = array_column($rooms, 'room_id');
    $q   = $pdo->prepare('SELECT room_id, date_from, date_to, units FROM stay_blocks WHERE date_from <= ? AND date_to >= ? AND room_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
    $q->execute([end($nights), $nights[0], ...$ids]);
    $sold = [];
    foreach ($q as $b) {
        foreach ($nights as $n) {
            if ($n >= $b['date_from'] && $n <= $b['date_to']) { // date_to is the last sold-out night itself
                $sold[$b['room_id']][$n] = ($sold[$b['room_id']][$n] ?? 0) + (int) $b['units'];
            }
        }
    }
    foreach ($rooms as &$r) {
        foreach (['room_id', 'stay_id', 'vendor_id', 'total'] as $k) {
            $r[$k] = (int) $r[$k];
        }
        foreach ($nights as $n) {
            $s = min($r['total'], $sold[$r['room_id']][$n] ?? 0);
            $r['nights'][$n] = ['total' => $r['total'], 'sold' => $s, 'free' => $r['total'] - $s];
        }
    }
    return $rooms;
}

/** A first night from the address, or null when it is no date we have rooms for. */
function ur_rooms_from(string $typed): ?string
{
    $d = ur_lead_date($typed);
    return $d !== null && $d >= '2025-01-01' && $d <= '2099-12-31' ? $d : null;
}

/** One night over many rooms, rooms and beds apart: ['room' => [total, sold, free], 'bed' => [...]]. */
function ur_rooms_sum(array $rooms, string $night): array
{
    $sum = array_fill_keys(['room', 'bed'], ['total' => 0, 'sold' => 0, 'free' => 0]);
    foreach ($rooms as $r) {
        $k = $r['unit'] === 'bed_night' ? 'bed' : 'room';
        foreach ($sum[$k] as $what => $n) {
            $sum[$k][$what] = $n + $r['nights'][$night][$what];
        }
    }
    return $sum;
}

/** "3 rooms", "1 bed" */
function ur_rooms_say(int $n, string $unit): string
{
    return $n . ($unit === 'bed_night' || $unit === 'bed' ? ' bed' : ' room') . ($n === 1 ? '' : 's');
}

/** "14 rooms and 26 beds" from ur_rooms_sum(); only the kinds there are. */
function ur_rooms_sum_say(array $sum, string $what): string
{
    $out = [];
    foreach ($sum as $unit => $n) {
        if ($n['total'] > 0) {
            $out[] = ur_rooms_say($n[$what], $unit);
        }
    }
    return implode(' and ', $out);
}

/** Tell the team about a change to one room's sold-out dates, up to UR_ROOMS_NEWS times a day. The change itself is always saved. */
function ur_rooms_tell(PDO $pdo, int $roomId, string $kind, string $title, string $link, string $key, string $now): void
{
    try {
        $q = $pdo->prepare("SELECT COUNT(*) FROM notices WHERE recipient = 'founder' AND dedupe_key LIKE ? AND created_at >= ?");
        $q->execute(["room:$roomId:%", substr($now, 0, 10)]);
        if ((int) $q->fetchColumn() >= UR_ROOMS_NEWS) {
            return;
        }
    } catch (PDOException) {
        return; // no news is no reason to fail a change that is already saved
    }
    ur_notify($pdo, 'us', $kind, $title, $link, "room:$roomId:$key", $now);
}

/** "3 Feb 2027", or "3 Feb 2027 to 5 Feb 2027". */
function ur_rooms_span(string $from, string $to): string
{
    return date('j M Y', strtotime($from)) . ($from === $to ? '' : ' to ' . date('j M Y', strtotime($to)));
}

/**
 * Mark nights as sold out, from the page or the API. $in: room, date_from, date_to, units.
 * Returns [errors by field, the sentence that says what was done].
 */
function ur_block_add(PDO $pdo, int $vendorId, array $in, string $now): array
{
    $today  = substr($now, 0, 10);
    $last   = ur_partner_last_day($today);
    $errors = [];
    $room   = ur_partner_own($pdo, $vendorId, 'room', (int) ur_lead_text($in, 'room'));
    if (!$room || $room['room_status'] === 'off') {
        $errors['room'] = 'Choose one of your rooms';
    }
    if ($room) {
        $q = $pdo->prepare('SELECT COUNT(*) FROM stay_blocks WHERE room_id = ?');
        $q->execute([$room['room_id']]);
        if ((int) $q->fetchColumn() >= 100) {
            $errors['room'] = 'This room has 100 sets of sold-out dates, which is the most we keep. Remove old ones first';
        }
    }
    $from = ur_lead_date(ur_lead_text($in, 'date_from'));
    if ($from === null || $from < $today || $from > $last) {
        $errors['date_from'] = 'Choose a first night from today to ' . ur_partner_day($last);
    }
    $to = ur_lead_date(ur_lead_text($in, 'date_to'));
    if ($to === null || ($from !== null && $to < $from) || $to > $last) {
        $errors['date_to'] = 'Choose a last night on or after the first night, up to ' . ur_partner_day($last);
    }
    $most  = $room ? (int) $room['units_total'] : 1;
    $units = ur_partner_int($in, 'units', 1, $most);
    if ($units === null) {
        $errors['units'] = $most === 1 ? 'Enter 1: you have one of these' : 'Enter how many are sold out, from 1 to ' . $most;
    }
    if ($errors) {
        return [$errors, ''];
    }
    $days   = (int) round((strtotime($to) - strtotime($from)) / 86400) + 1;
    $free   = fn(): array => array_map(fn($n) => $n['free'], array_column(ur_rooms_nights($pdo, $from, $days, $vendorId, (int) $room['stay_id']), 'nights', 'room_id')[(int) $room['room_id']]);
    $before = $free();
    $pdo->prepare('INSERT INTO stay_blocks (room_id, date_from, date_to, units, created_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$room['room_id'], $from, $to, $units, $now]);
    $id   = (int) $pdo->lastInsertId();
    $what = $room['code'] . ', “' . $room['name'] . '”';
    $see  = '/ops/rooms/?' . http_build_query(['stay' => $room['stay_id'], 'from' => $from]);
    ur_rooms_tell($pdo, (int) $room['room_id'], 'soldout', $what . ': ' . ur_rooms_say($units, $room['unit']) . ' marked sold out, ' . ur_rooms_span($from, $to) . '.', $see, "block:$id:add", $now);
    // The nights this row used up the last free one.
    $gone = array_keys(array_filter($free(), fn($n, $night) => $n === 0 && $before[$night] > 0, ARRAY_FILTER_USE_BOTH));
    if ($gone) {
        $when = count($gone) === 1 || count($gone) === $days ? ur_rooms_span($gone[0], end($gone)) : count($gone) . ' nights between ' . ur_partner_day($gone[0]) . ' and ' . ur_partner_day(end($gone));
        ur_rooms_tell($pdo, (int) $room['room_id'], 'full', $what . ' is fully sold out: ' . $when . '.', $see, "block:$id:full", $now);
        ur_notify($pdo, $vendorId, 'full', '“' . $room['name'] . '” is fully sold out: ' . $when . '.', '/partner/dates/?' . http_build_query(['stay' => $room['stay_id'], 'room' => $room['room_id'], 'month' => substr($gone[0], 0, 7)]), "block:$id:full", $now);
    }
    return [[], '“' . $room['name'] . '” is marked sold out from ' . ur_partner_day($from) . ' to ' . ur_partner_day($to) . '.'];
}

/** Take one row of sold-out dates away. Null when it is not this owner's, otherwise the sentence that says it is gone. */
function ur_block_remove(PDO $pdo, int $vendorId, int $id, string $now): ?string
{
    $block = ur_partner_own($pdo, $vendorId, 'block', $id);
    if (!$block) {
        return null;
    }
    $q = $pdo->prepare('SELECT date_from, date_to FROM stay_blocks WHERE id = ?');
    $q->execute([$id]);
    $b = $q->fetch();
    $d = $pdo->prepare('DELETE FROM stay_blocks WHERE id = ?');
    $d->execute([$id]);
    if ($b && $d->rowCount() === 1) {
        ur_rooms_tell($pdo, (int) $block['room_id'], 'open', $block['code'] . ', “' . $block['name'] . '”: open again, ' . ur_rooms_span($b['date_from'], $b['date_to']) . '.',
            '/ops/rooms/?' . http_build_query(['stay' => $block['stay_id'], 'from' => max(substr($now, 0, 10), $b['date_from'])]), "block:$id:del", $now);
    }
    return 'Those sold-out dates for “' . $block['name'] . '” are removed.';
}
