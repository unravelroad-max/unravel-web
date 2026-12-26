<?php
/* Site constants and small helpers. No secrets here: those live in private_config/config.php. */
declare(strict_types=1);

date_default_timezone_set('Asia/Kolkata'); // pages and the enquiry endpoint agree on "today", whatever the server's zone

const UR_NAME       = 'Unraveled Road';
const UR_TAGLINE    = 'Where every road tells a story.';
const UR_ORIGIN     = 'https://unraveledroad.com';
const UR_WA_NUMBER  = '919509155179';
const UR_WA_DISPLAY = '+91 95091 55179';
const UR_EMAIL      = 'adi@unraveledroad.com';
const UR_IG_BRAND   = 'unraveled.road';
const UR_IG_FOUNDER = 'adityalohia_100';
const UR_BASE_CITY  = 'Based in Jaipur, Rajasthan';
const UR_HOURS      = 'We reply 9 AM–9 PM, usually within the hour.';
const UR_WA_DEFAULT = 'Hi Unraveled Road, I’d like to plan a trip.';

/* The one inline script. Its SHA-256 is in the Content-Security-Policy (router.php computes it,
   .htaccess holds it as text). Change this line and you must change the hash in .htaccess:
   run `php tools/checks/csp-hash.php`.
   It sets the class "js" before the first paint, on trust that site.js will arrive. site.js sets
   window.UR_JS as its last line; if that is missing when the page has loaded (the file was blocked, lost
   or broke), the class comes off again and the visitor has the no-JavaScript page: the form in the page,
   the menu as links. */
const UR_INLINE_JS  = "document.documentElement.className='js';addEventListener('load',function(){window.UR_JS||(document.documentElement.className='')})";

/** Escape for HTML text and attributes. */
if (!function_exists('e')) {
    function e(?string $s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

/** A wa.me link with a prefilled message. */
function ur_wa(string $text = UR_WA_DEFAULT): string
{
    return 'https://wa.me/' . UR_WA_NUMBER . '?text=' . rawurlencode($text);
}

/** The trip catalogue. A broken packages.json falls back to the last good copy (TRD section 5). */
function ur_packages(): array
{
    static $list = null;
    if ($list !== null) {
        return $list;
    }
    $dir  = dirname(__DIR__) . '/private_data/';
    $read = function (string $file): array { // the trips in $file that the public may see
        $all = json_decode((string) @file_get_contents($file), true);
        return is_array($all) ? array_values(array_filter(
            $all,
            fn($p) => is_array($p) && in_array($p['status'] ?? '', ['enquiry_only', 'waitlist', 'bookable'], true)
        )) : [];
    };
    $list = $read($dir . 'packages.json');
    if (!$list) {
        // Broken, or valid JSON with no trip to show: keep serving the last good copy, and leave it alone.
        return $list = $read($dir . 'packages.cache.json');
    }
    // keep a last good copy; only rewrite when the source changed
    if (@filemtime($dir . 'packages.cache.json') < filemtime($dir . 'packages.json')) {
        @copy($dir . 'packages.json', $dir . 'packages.cache.json');
    }
    return $list;
}

/** One trip by slug, or null. Only trips the public may see are returned. */
function ur_package(string $slug): ?array
{
    foreach (ur_packages() as $p) {
        if ($p['slug'] === $slug) {
            return $p;
        }
    }
    return null;
}

/** "2027-02" becomes "February 2027". */
function ur_month_label(string $ym): string
{
    $d = DateTimeImmutable::createFromFormat('!Y-m', $ym);
    return $d ? $d->format('F Y') : '';
}

/** "4 nights · 5 days", or '' when the length is not decided. */
function ur_trip_length(array $p): string
{
    return empty($p['nights']) || empty($p['days']) ? '' : $p['nights'] . ' nights · ' . $p['days'] . ' days';
}

/** The badge texts a trip must show. */
function ur_trip_badges(array $p): array
{
    if ($p['status'] === 'waitlist') {
        return array_values(array_filter([$p['summary'] ?? '']));
    }
    $from = ur_month_label($p['departures_from'] ?? '');
    return array_values(array_filter(['Price on request', $from ? 'Departures from ' . $from : '']));
}
