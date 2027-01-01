<?php
/* Page shell. A page calls ur_page_start([...]), prints its body, then calls ur_page_end().
   The contract for page authors is in web/README-BUILD.md. */
declare(strict_types=1);

require_once __DIR__ . '/site.php';
if (is_file(__DIR__ . '/formtoken.php')) {
    require_once __DIR__ . '/formtoken.php'; // provides ur_form_token(), built with the enquiry endpoint
}

/** The current page's settings, set once by ur_page_start(). */
function ur_page(?array $set = null): array
{
    static $page = [];
    if ($set !== null) {
        $page = $set;
    }
    return $page;
}

/** URL of a file under public_html with a version stamp, or '' when the file does not exist yet. */
function ur_asset(string $path): string
{
    $file = dirname(__DIR__) . '/public_html' . $path;
    return is_file($file) ? $path . '?v=' . base_convert((string) filemtime($file), 10, 36) : '';
}

/** An icon from the sprite in partials/icons.php. Decorative: the text next to it carries the meaning. */
function ur_icon(string $name): string
{
    return '<svg class="ur-icon" aria-hidden="true" focusable="false"><use href="#ur-i-' . e($name) . '"/></svg>';
}

/**
 * What the enquiry endpoint left for a visitor without JavaScript (see formtoken.php), or null.
 * Safe to call more than once, and before ur_page_start().
 */
function ur_flash(): ?array
{
    static $read = false, $flash = null;
    if (!$read) {
        $read  = true;
        $flash = function_exists('ur_form_flash') ? ur_form_flash() : null;
    }
    return $flash;
}

/** The refused-send details, once: the first form on the page shows them, any other form stays clean. */
function ur_flash_errors(): ?array
{
    static $given = false;
    $flash = ur_flash();
    if ($given || !$flash || !empty($flash['ok'])) {
        return null;
    }
    $given = true;
    return $flash;
}

function ur_page_start(array $page): void
{
    $page += [
        'title'       => UR_NAME,
        'description' => 'Small-group & couple trips across India. Checked stays. One person on WhatsApp.',
        'family'      => 'road',      // road | person | compass
        'path'        => strtok($_SERVER['REQUEST_URI'] ?? '/', '?'),
        'css'         => [],          // extra files in assets/css, without ".css"
        'js'          => [],          // extra files in assets/js, without ".js"
        'head_js'     => '',          // one file in assets/js that must run before the first paint
        'package'     => '',          // trip slug this page is about
        'form_type'   => '',          // quote | custom | waitlist; worked out from 'package' when empty
        'wa_text'     => '',          // prefilled WhatsApp message for this page
        'jsonld'      => [],          // list of arrays, printed as JSON-LD
        'noindex'     => false,
        'bar'         => true,        // phone bottom bar
        'intro'       => false,       // the tunnel intro, once per browser session (home page)
        'image'       => '/assets/brand/og-default.png',
    ];
    if (in_array('brand', $page['css'], true)) { // the public pages, not the panels: how they answer a touch
        $page['css'][] = 'alive';
        $page['js'][]  = 'alive';
    }
    if (!in_array($page['family'], ['road', 'person', 'compass'], true)) {
        $page['family'] = 'road';
    }
    $trip = $page['package'] !== '' ? ur_package($page['package']) : null;
    $page['package'] = $trip['slug'] ?? '';
    if ($page['form_type'] === '') {
        $page['form_type'] = !$trip ? 'custom' : ($trip['status'] === 'waitlist' ? 'waitlist' : 'quote');
    }
    if ($page['wa_text'] === '') {
        $page['wa_text'] = $trip ? 'Hi Unraveled Road, I’m looking at ' . $trip['title'] . '.' : UR_WA_DEFAULT;
    }
    ur_page($page);
    header('Content-Type: text/html; charset=utf-8');
    if (ur_flash()) { // read before any output: it clears its cookie. A page that shows it is for one visitor only.
        header('Cache-Control: no-store');
    }
    require __DIR__ . '/partials/head.php';
    require __DIR__ . '/partials/icons.php';
    require __DIR__ . '/partials/header.php';
    echo '<main id="main" tabindex="-1">' . "\n";
}

function ur_page_end(): void
{
    $page = ur_page();
    echo "</main>\n";
    require __DIR__ . '/partials/sheet.php';
    require __DIR__ . '/partials/footer.php';
    if ($page['bar']) {
        require __DIR__ . '/partials/bar.php';
    }
    foreach (array_merge(['anime.v1.min', 'site', 'footer'], $page['js']) as $name) {
        $src = ur_asset('/assets/js/' . $name . '.js');
        echo $src ? '<script src="' . e($src) . '" defer></script>' . "\n" : '<!-- not built yet: ' . e($name) . ".js -->\n";
    }
    echo "</body>\n</html>\n";
}

/**
 * The enquiry form, for a page that shows it in the page (custom trip, waitlist).
 * $form: id (unique on the page), type (quote|custom|waitlist), package (slug or '').
 * The quote sheet is on every page already; do not call this for it.
 */
function ur_lead_form(array $form): void
{
    $f = $form + ['id' => 'lead', 'type' => 'custom', 'package' => '', 'switchable' => false];
    require __DIR__ . '/partials/lead-form.php';
}

/**
 * The closing band. Call it once, just before ur_page_end(), on every page except /thank-you/, the 404
 * and /custom-trip/. $opt: heading, text ('' leaves the line out), quote (true: the button is
 * "Get my quote" and opens the sheet, for the trip in 'package' when given; false: "Plan my custom trip",
 * a link to /custom-trip/).
 */
function ur_closing(array $opt = []): void
{
    $c = $opt + [
        'heading' => 'Not seeing your trip?',
        'text'    => 'Tell us where and when. If we don’t have checked stays there yet, we’ll tell you honestly.',
        'quote'   => false,
        'package' => '',
    ];
    require __DIR__ . '/partials/closing.php';
}

/** Answer 404 with the 404 page and stop. */
function ur_not_found(): never
{
    http_response_code(404);
    require dirname(__DIR__) . '/public_html/404.php';
    exit;
}

/** JSON-LD: the company. For the home page. */
function ur_jsonld_agency(): array
{
    return [
        '@context'  => 'https://schema.org',
        '@type'     => 'TravelAgency',
        'name'      => UR_NAME,
        'url'       => UR_ORIGIN . '/',
        'slogan'    => UR_TAGLINE,
        'telephone' => '+' . UR_WA_NUMBER,
        'email'     => UR_EMAIL,
        'logo'      => UR_ORIGIN . '/icon-512.png',
        'address'   => ['@type' => 'PostalAddress', 'addressLocality' => 'Jaipur', 'addressRegion' => 'Rajasthan', 'addressCountry' => 'IN'],
        'sameAs'    => ['https://www.instagram.com/' . UR_IG_BRAND . '/', 'https://www.instagram.com/' . UR_IG_FOUNDER . '/'],
    ];
}

/** JSON-LD for one trip: a TouristTrip with no price, plus a FAQPage when the trip has FAQs. */
function ur_jsonld_trip(array $p): array
{
    $out = [[
        '@context'    => 'https://schema.org',
        '@type'       => 'TouristTrip',
        'name'        => $p['title'],
        'description' => $p['seo']['description'] ?? '',
        'url'         => UR_ORIGIN . '/trips/' . $p['slug'] . '/',
        'provider'    => ['@type' => 'TravelAgency', 'name' => UR_NAME, 'url' => UR_ORIGIN . '/'],
    ]];
    if (!empty($p['faq'])) {
        $out[] = [
            '@context'   => 'https://schema.org',
            '@type'      => 'FAQPage',
            'mainEntity' => array_map(fn($q) => [
                '@type'          => 'Question',
                'name'           => $q['q'] ?? '',
                'acceptedAnswer' => ['@type' => 'Answer', 'text' => $q['a'] ?? ''],
            ], $p['faq']),
        ];
    }
    return $out;
}
