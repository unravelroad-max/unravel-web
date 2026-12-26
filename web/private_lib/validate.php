<?php
/* Checks one enquiry against the rules in TRD section 6 and turns it into a row for the leads table.
   Every message tells the visitor what to do. Nothing here reads or writes a file. */
declare(strict_types=1);

const UR_LEAD_TYPES   = ['quote', 'custom', 'waitlist'];
const UR_LEAD_HUBS    = ['jaipur' => 'Jaipur', 'delhi' => 'Delhi', 'self' => 'Own travel'];
const UR_LEAD_BUDGETS = ['lt15' => 'under ₹15k', '15_25' => '₹15–25k', '25_40' => '₹25–40k', '40_60' => '₹40–60k', '60p' => '₹60k+'];
const UR_LEAD_STAYS   = ['homestay' => 'Homestay', '3star' => '3★', '4star' => '4★', 'boutique' => 'Boutique', 'unsure' => 'Not sure'];
const UR_LEAD_MONTHS  = ['feb' => 'Feb', 'mar' => 'Mar', 'apr' => 'Apr', 'later' => 'Later'];
const UR_LEAD_PARTIES = ['couple', 'group'];
// APP_FLOW section 4 lists the first six, the Bunny questions and the form use the last two as well.
const UR_LEAD_VIBES   = ['slow', 'adventure', 'culture', 'honeymoon', 'snow', 'desert', 'beach', 'hills'];

/** One field as clean text: a string, valid UTF-8, no control characters, trimmed. */
function ur_lead_text(array $in, string $key, bool $multiline = false): string
{
    $v = $in[$key] ?? '';
    $v = is_bool($v) ? ($v ? '1' : '') : (is_scalar($v) ? (string) $v : '');
    $v = str_replace(["\r\n", "\r"], "\n", mb_scrub($v, 'UTF-8'));
    // Control characters only: the joiners that Indian scripts and emoji need are left alone.
    $v = preg_replace($multiline ? '/[^\P{Cc}\n]/u' : '/\p{Cc}/u', $multiline ? '' : ' ', $v) ?? '';
    return trim($v);
}

/** '+91XXXXXXXXXX', or null when it is not a 10-digit Indian mobile number. */
function ur_lead_phone(string $raw): ?string
{
    if (preg_match('/[^0-9+\-\s().]/', $raw)) {
        return null;
    }
    $d = preg_replace('/\D/', '', $raw);
    // Only a number that is too long carries a prefix: 9123456789 is a real number that starts with 91.
    if (strlen($d) === 12 && str_starts_with($d, '91')) {
        $d = substr($d, 2);
    } elseif (strlen($d) === 11 && $d[0] === '0') {
        $d = substr($d, 1);
    }
    return preg_match('/^[6-9]\d{9}$/', $d) ? '+91' . $d : null;
}

/** 'YYYY-MM-DD' when it is a real date, else null. */
function ur_lead_date(string $v): ?string
{
    return preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? $v : null;
}

/**
 * @param array      $in      the posted fields
 * @param array|null $catalog slug => title, or null when packages.json cannot be read
 * @return array{errors: array<string,string>, lead: array, extra: array}
 *   lead:  the columns of the `leads` table that come from the form
 *   extra: answers with no column of their own, kept for the email and the WhatsApp message
 */
function ur_lead_validate(array $in, ?array $catalog, int $now): array
{
    $e = [];

    $type = strtolower(ur_lead_text($in, 'type'));
    if (!in_array($type, UR_LEAD_TYPES, true)) {
        $e['type'] = 'This form is out of date. Reload the page and try again.';
        $type = 'quote';
    }

    $slug = strtolower(ur_lead_text($in, 'package_slug'));
    if ($slug === '' && $type === 'quote') {
        $type = 'custom'; // "Not sure yet, or somewhere else" in the quote form is a custom request
    }
    if ($slug === '') {
        if ($type === 'waitlist') {
            $e['package_slug'] = 'Choose a trip';
        }
    } elseif ($catalog !== null ? !isset($catalog[$slug]) : !preg_match('/^[a-z0-9-]{1,80}$/', $slug)) {
        // With no readable catalogue the lead still gets through if the slug at least looks like one.
        $e['package_slug'] = 'Choose a trip from our list';
    }

    $name = preg_replace('/\s+/u', ' ', str_replace('’', "'", ur_lead_text($in, 'name')));
    // Two people may share one form ("Asha & Ravi"). \p{Cf} is the joiners Indian scripts need.
    if (mb_strlen($name) < 2 || mb_strlen($name) > 60 || !preg_match('/^[\p{L}\p{M}][\p{L}\p{M}\p{Nd}\p{Cf} .,\'&()-]*$/u', $name)) {
        $e['name'] = "Enter your name in 2 to 60 characters: letters, numbers, spaces and . , ' - & ( )";
    }

    $whatsapp = ur_lead_phone(ur_lead_text($in, 'whatsapp'));
    if ($whatsapp === null) {
        $e['whatsapp'] = 'Enter a 10-digit Indian mobile number';
    }

    if (!in_array($in['consent'] ?? null, [1, '1', true, 'on'], true)) {
        $e['consent'] = 'Tick the box so we can contact you on WhatsApp';
    }

    $lead = [
        'type' => $type, 'source' => $type === 'waitlist' ? 'waitlist' : 'web_form',
        'package_slug' => $slug === '' ? null : $slug, 'name' => $name, 'whatsapp' => $whatsapp,
        'travel_month' => null, 'date_from' => null, 'date_to' => null, 'pax' => null, 'hub' => null,
        'budget_band' => null, 'stay_category' => null, 'traveller_type' => 'unknown',
        'destination_idea' => null, 'note' => null,
    ];
    $extra  = ['preferred_month' => null, 'party' => null, 'vibe' => [], 'note' => ''];
    $labels = [];

    if ($type === 'waitlist') {
        // PRD 6.2: name, WhatsApp, preferred month, couple or group, consent. Nothing else is asked.
        $pm = strtolower(ur_lead_text($in, 'preferred_month'));
        if (!isset(UR_LEAD_MONTHS[$pm])) {
            $e['preferred_month'] = 'Choose a month: Feb, Mar, Apr or Later';
        } else {
            $extra['preferred_month'] = UR_LEAD_MONTHS[$pm];
            $labels[] = '[Preferred month: ' . UR_LEAD_MONTHS[$pm] . ']';
            if ($pm !== 'later') { // the next such month, counting this one
                $mon = ['feb' => 2, 'mar' => 3, 'apr' => 4][$pm];
                $lead['travel_month'] = sprintf('%04d-%02d', (int) date('Y', $now) + ($mon < (int) date('n', $now) ? 1 : 0), $mon);
            }
        }
        $party = strtolower(ur_lead_text($in, 'party'));
        if (!in_array($party, UR_LEAD_PARTIES, true)) {
            $e['party'] = 'Choose couple or group';
        } else {
            $extra['party'] = $party;
            $labels[] = '[Party: ' . $party . ']';
            // 'group' has no honest match in traveller_type (friends? solo joining a group?), so it stays 'unknown'.
            $lead['traveller_type'] = $party === 'couple' ? 'couple' : 'unknown';
        }
    } else {
        $month = ur_lead_text($in, 'travel_month');
        $from  = ur_lead_text($in, 'date_from');
        $to    = ur_lead_text($in, 'date_to');
        $first = date('Y-m', $now);
        $last  = date('Y-m', strtotime('first day of +12 months', $now));
        if ($month === '' && $from === '' && $to === '') {
            $e['travel_month'] = 'Choose a month or exact dates';
        }
        if ($month !== '') {
            if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) || $month < $first || $month > $last) {
                $e['travel_month'] = 'Choose a month between ' . date('F Y', $now) . ' and ' . date('F Y', strtotime($last . '-01'));
            } else {
                $lead['travel_month'] = $month;
            }
        }
        if ($from !== '' || $to !== '') {
            if (ur_lead_date($from) === null || $from < date('Y-m-d', $now)) {
                $e['date_from'] = 'Enter a start date from today onwards';
            } elseif (substr($from, 0, 7) > $last) {
                $e['date_from'] = 'Choose a start date within the next 12 months';
            } else {
                $lead['date_from'] = $from;
                $lead['travel_month'] ??= isset($e['travel_month']) ? null : substr($from, 0, 7);
            }
            if ($to !== '') {
                if (ur_lead_date($to) === null || (ur_lead_date($from) !== null && $to < $from)) {
                    $e['date_to'] = 'Enter an end date on or after the start date';
                } else {
                    $lead['date_to'] = $to;
                }
            }
        }

        $pax = ur_lead_text($in, 'pax');
        if (!ctype_digit($pax) || strlen($pax) > 3 || (int) $pax < 1 || (int) $pax > 20) {
            $e['pax'] = 'Enter the number of travellers, from 1 to 20';
        } else {
            $lead['pax'] = (int) $pax;
        }

        foreach ([
            'hub'           => [UR_LEAD_HUBS, true, 'Choose where you start from'],
            'budget_band'   => [UR_LEAD_BUDGETS, true, 'Choose a budget range'],
            'stay_category' => [UR_LEAD_STAYS, false, 'Choose a stay type'],
        ] as $field => [$allowed, $required, $message]) {
            $v = strtolower(ur_lead_text($in, $field));
            if ($v === '' ? $required : !isset($allowed[$v])) {
                $e[$field] = $message;
            } elseif ($v !== '') {
                $lead[$field] = $v;
            }
        }

        if ($type === 'custom') {
            $idea = ur_lead_text($in, 'destination_idea'); // kept as typed: every output escapes it
            if (mb_strlen($idea) > 120) {
                $e['destination_idea'] = 'Keep the place to 120 characters or fewer';
            } elseif ($idea !== '') {
                $lead['destination_idea'] = $idea;
            }
            // One chip or several: "snow", "snow,desert" or ["snow", "desert"].
            $vibe = $in['vibe'] ?? [];
            $vibe = is_array($vibe) ? $vibe : explode(',', is_scalar($vibe) ? (string) $vibe : '');
            $vibe = array_values(array_unique(array_filter(array_map(
                fn($v) => is_scalar($v) ? strtolower(trim((string) $v)) : '?',
                $vibe
            ), fn($v) => $v !== '')));
            if (array_diff($vibe, UR_LEAD_VIBES)) {
                $e['vibe'] = 'Choose from the kinds of trip shown';
            } elseif ($vibe) {
                $extra['vibe'] = $vibe;
                $labels[] = '[Vibe: ' . implode(', ', $vibe) . ']';
            }
        }

        $note = ur_lead_text($in, 'note', true); // kept as typed ("Budget <40k"): every output escapes it
        if (mb_strlen($note) > 500) {
            $e['note'] = 'Keep the note to 500 characters or fewer';
        }
        $extra['note'] = $note;
    }

    // shortcut: answers with no column go in front of the note, and the column holds 500 characters,
    // so a very long note loses its tail there (the email keeps all of it). Add columns to stop this.
    $stored = trim(implode(' ', $labels) . ' ' . $extra['note']);
    $lead['note'] = $stored === '' ? null : mb_substr($stored, 0, 500);

    // Where the visitor came from: optional, never worth an error, cut to 120 characters.
    foreach (['utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'landing_path'] as $field) {
        $v = mb_substr(ur_lead_text($in, $field), 0, 120);
        $lead[$field] = $v === '' ? null : $v;
    }

    return ['errors' => $e, 'lead' => $lead, 'extra' => $extra];
}
