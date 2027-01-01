<?php
/* The shell of both dashboards, /ops/ and /partner/: side menu on a computer, tabs along the bottom on a
   phone, the bell, and the parts they share. The public pages have their own shell in render.php.
   Styles: assets/css/dash.css. Script: assets/js/dash.js. Everything here works without the script. */
declare(strict_types=1);

require_once __DIR__ . '/render.php';
require_once __DIR__ . '/notices.php';

/** Line icons, 24 × 24, drawn for this file. Decorative: the word beside each carries the meaning. */
function ur_dash_icon(string $name): string
{
    $d = [
        'home'   => 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
        'hotel'  => 'M4 20V5h10v15M14 10h6v10M3 20h18M7 9h4M7 13h4M17 14h0M17 17h0',
        'stay'   => 'M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
        'rooms'  => 'M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5M7 12.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z',
        'dates'  => 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M8 17h6',
        'price'  => 'M7 5h10M7 9h10M7 5h3a4 4 0 0 1 0 8H7l7 7',
        'team'   => 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500a6 6 0 0 1 3.500 5.500',
        'bell'   => 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
        'person' => 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
        'add'    => 'M12 5v14M5 12h14',
        'menu'   => 'M4 7h16M4 12h16M4 17h16',
        'out'    => 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
    ][$name];
    return '<svg class="dash-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' . $d . '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

/**
 * Start a page. $o: title (the tab), side ('ops' or 'partner'), css (extra files), here (the menu link this
 * page belongs under), who (recipient for the bell; '' when nobody is logged in), name and sub (at the foot of the menu),
 * links ([href => [label, icon, how many are waiting]]), tabs (the four hrefs along the bottom of a phone),
 * main (class of <main>'s inner box).
 */
function ur_dash_start(array $o): void
{
    $o   += ['css' => [], 'here' => '', 'who' => '', 'name' => '', 'sub' => '', 'links' => [], 'tabs' => [], 'main' => '', 'add' => []];
    $base = '/' . $o['side'] . '/';
    $in   = $o['who'] !== '';
    ur_page([ // every key the shared <head> reads
        'title' => $o['title'], 'description' => 'Private.', 'family' => 'person', 'path' => $base, 'css' => array_merge(['brand', 'dash'], $o['css']), 'js' => [],
        'head_js' => '', 'package' => '', 'form_type' => 'custom', 'wa_text' => '', 'jsonld' => [], 'noindex' => true, 'bar' => false, 'intro' => false, 'image' => '/assets/brand/og-default.png',
    ]);
    header('Content-Type: text/html; charset=utf-8');
    require __DIR__ . '/partials/head.php';
    $logo = fn(string $file): string => '<a class="dash-logo" href="' . ($in ? $base : '/') . '"><img src="' . e(ur_asset('/assets/brand/' . $file . '.svg')) . '" alt="' . e(UR_NAME) . ($in ? ', overview' : ', the public site') . '" width="122" height="51"></a>';
    if (!$in) { // log in, a one-time link, or an error with nobody logged in: one narrow column
        echo '<div class="dash dash--out"><header class="dash-top">' . $logo('logo') . '</header><main id="main" tabindex="-1" class="dash-body ' . e($o['main']) . "\">\n";
        return;
    }
    $csrf   = '<input type="hidden" name="csrf" value="' . e(ur_auth_csrf()) . '">';
    $logout = '<form class="dash-logout" method="post" action="' . $base . 'logout/">' . $csrf . '<button>' . ur_dash_icon('out') . 'Log out</button></form>';
    $link   = function (string $href) use ($o): string {
        [$label, $icon, $n] = $o['links'][$href] + [2 => 0];
        return '<a href="' . e($href) . '"' . (strtok($href, '?') === $o['here'] ? ' aria-current="page"' : '') . '>' . ur_dash_icon($icon) . '<span>' . e($label) . '</span>'
            . ($n > 0 ? ' <span class="dash-n">' . (int) $n . '<span class="ur-vh"> waiting</span></span>' : '') . '</a>';
    };
    $me     = '<p class="dash-me"><strong>' . e($o['name']) . '</strong><span>' . e($o['sub']) . '</span></p>';
    $unread = 0;
    try {
        $pdo    = ur_stays_db();
        $unread = $pdo ? ur_notices_unread($pdo, $o['who']) : 0;
    } catch (PDOException $e) {
        error_log('ur-dash: the bell cannot be read (' . get_class($e) . ')'); // the page itself still works
    }
    echo '<div class="dash"><div class="dash-side">' . $logo('logo-on-dark') . '<nav aria-label="Menu">' . implode('', array_map($link, array_keys($o['links']))) . '</nav>' . $me . $logout . "</div>\n"
        . '<div class="dash-main"><header class="dash-top">' . $logo('logo')
        . ($o['add'] ? '<a class="ur-btn ur-btn--secondary ur-btn--sm dash-add" href="' . e($o['add'][0]) . '">' . ur_dash_icon('add') . e($o['add'][1]) . '</a>' : '')
        . '<div class="dash-bellbox"><a class="dash-bell" href="' . $base . 'notices/" data-bell data-api="/api/' . $o['side'] . '.php" data-csrf="' . e(ur_auth_csrf()) . '">' . ur_dash_icon('bell')
        . '<span class="ur-vh">Notifications, </span><span class="dash-n" data-bell-n' . ($unread ? '' : ' hidden') . '>' . $unread . '</span><span class="ur-vh" data-bell-say>' . ($unread ? 'unread' : 'nothing new') . '</span></a>'
        . '<div class="dash-pop" data-bell-pop hidden tabindex="-1" role="region" aria-label="Newest notifications"></div></div></header>' . "\n"
        . '<main id="main" tabindex="-1" class="dash-body ' . e($o['main']) . "\">\n";
    // Printed at the end, after the page's own content, so that it is last in the tab order too.
    $tabs = '<nav class="dash-tabs" aria-label="Menu for phones">' . implode('', array_map($link, $o['tabs']))
        . '<details class="dash-more" data-more><summary>' . ur_dash_icon('menu') . '<span>Menu</span></summary><div class="dash-sheet">'
        . implode('', array_map($link, array_values(array_diff(array_keys($o['links']), $o['tabs'])))) . $me . $logout . '</div></details></nav>';
    ur_dash_foot($tabs);
}

/** Keeps the bottom tabs between the start and the end of a page. */
function ur_dash_foot(?string $set = null): string
{
    static $foot = '';
    return $foot = $set ?? $foot;
}

function ur_dash_end(): void
{
    $foot = ur_dash_foot();
    echo "</main>\n" . ($foot !== '' ? '</div>' . $foot : '') . '</div>' . "\n" . '<script src="' . e(ur_asset('/assets/js/dash.js')) . '" defer></script>' . "\n</body>\n</html>\n";
}

/** A row of figures. $items: [label, figure, a few words under it, link or '']. Every figure comes from a query. */
function ur_dash_figures(array $items): void
{
    echo '<ul class="dash-figures">';
    foreach ($items as [$label, $n, $say, $href]) {
        $in = '<span class="dash-figures__l">' . e($label) . '</span> <strong>' . e(preg_replace('/(?<=\d) (?=[a-z])| (?=·)/u', "\u{A0}", (string) $n)) . '</strong> <span class="dash-figures__s">' . e($say) . '</span>';
        echo '<li>' . ($href !== '' ? '<a href="' . e($href) . '">' . $in . '</a>' : '<div>' . $in . '</div>') . '</li>';
    }
    echo "</ul>\n";
}

/** The page of all notifications, for either side: plain forms, so it works without the script. $base is '/ops/' or '/partner/'. */
function ur_dash_notices(PDO $pdo, string $who, string $base): void
{
    $rows = ur_notices($pdo, $who);
    $csrf = '<input type="hidden" name="csrf" value="' . e(ur_auth_csrf()) . '">';
    if (!$rows) {
        echo '<div class="dash-empty"><p><strong>Nothing yet.</strong></p><p>' . ($base === '/ops/'
            ? 'New applications, price proposals and sold-out dates are listed here as they happen.'
            : 'We tell you here when we approve your account, decide on a price, or a room is fully sold out.') . '</p></div>';
        return;
    }
    if (array_filter($rows, fn($r) => !$r['read'])) {
        echo '<form method="post" action="' . $base . 'notices/">' . $csrf . '<button class="ur-btn ur-btn--secondary" name="do" value="all">Mark all as read</button></form>';
    }
    echo '<ul class="dash-notices">';
    foreach ($rows as $r) {
        echo '<li' . ($r['read'] ? '' : ' class="is-new"') . '><div><a href="' . e($r['link']) . '" data-notice="' . $r['id'] . '">' . e($r['title']) . '</a><span>' . ($r['read'] ? '' : '<strong>New</strong> · ')
            . e(date('j M Y, H:i', strtotime($r['created_at']))) . '</span></div>'
            . ($r['read'] ? '' : '<form method="post" action="' . $base . 'notices/">' . $csrf . '<input type="hidden" name="id" value="' . $r['id'] . '"><button class="ur-textbtn" name="do" value="one">Mark as read<span class="ur-vh">: ' . e($r['title']) . '</span></button></form>') . '</li>';
    }
    echo '</ul>';
    if (count($rows) === UR_NOTICE_LIST) {
        echo '<p class="ur-hint">The newest ' . UR_NOTICE_LIST . ' are shown.</p>';
    }
}
