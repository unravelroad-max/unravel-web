<?php
/* The plan pages' data and pages. From web/, with the local server up:  BASE=http://127.0.0.1:8000 php tests/plans.php */
declare(strict_types=1);
require __DIR__ . '/../private_lib/site.php';
require __DIR__ . '/../private_lib/render.php';
require __DIR__ . '/../private_lib/plans.php';

$bad  = [];
$ok   = function (bool $pass, string $what) use (&$bad): void { if (!$pass) { $bad[] = $what; } };
$data = pl_json('plans.json');
$pics = pl_json('plan-photos.json');
$img  = __DIR__ . '/../public_html/assets/img/plans/';
$live = file_get_contents(__DIR__ . '/../public_html/assets/js/scenes.js');

$ok(count(pl_plans()) === count($data['plans']), 'every slug is used once');
$ok(!preg_match('/₹|\bRs\.?\s|\bGST\b|margin|\bDMC\b/i', json_encode($data, JSON_UNESCAPED_UNICODE)), 'no price or internal word in plans.json');
foreach ($data['plans'] as $p) {
    $ok(isset($data['regions'][$p['region']]), "{$p['slug']}: known region");
    $ok(isset($p['days']) !== isset($p['stops']), "{$p['slug']}: days or stops, one of the two");
    $ok(!isset($p['days']) || count($p['days']) === $p['nights'] + 1, "{$p['slug']}: one line for each day");
    $ok(!array_diff($p['for'], array_keys(PL_FOR)), "{$p['slug']}: known travellers");
    $c = $pics[$p['slug']] ?? [];
    $ok(!empty($c['alt']) && !empty($c['artist']) && !empty($c['lic']) && !empty($c['page']), "{$p['slug']}: photo has alt, author, licence, source");
    foreach (['wide', 'tall', 'card'] as $size) {
        $ok(is_file("$img{$p['slug']}-$size.webp"), "{$p['slug']}: $size photo");
    }
    $ok(str_contains($live, "'{$p['slug']}': {"), "{$p['slug']}: scenes.js says what moves in the photo");
}
// Each traveller sees only their own plans.
$tag = fn(string $who): array => array_keys(pl_plans('', $who));
foreach (array_keys(PL_FOR) as $who) {
    $ok(count($tag($who)) >= 8, "$who: a real choice of plans");
}
$ok(!array_intersect($tag('honeymoon'), array_merge($tag('solo'), $tag('group'))), 'no honeymoon plan is shown to solo travellers or friends');
$ok(!array_diff($tag('honeymoon'), $tag('couple')), 'every honeymoon plan also suits a couple');
$ok($tag('solo') !== $tag('group'), 'solo has its own list');
foreach ($data['regions'] as $k => $r) {
    $ok(pl_plans($k) !== [], "$k: has a plan");
    $ok(isset($pics[$r['photo']]), "$k: has a photo");
}

foreach ($data['moods'] as $k => $m) {
    $ok(!array_diff($m['plans'], array_column($data['plans'], 'slug')), "mood $k: only known plans");
    $ok(pl_mood_plans($k) !== [] && isset($pics[$m['photo']]), "mood $k: has plans and a photo");
}

foreach (array_keys($pics) as $k) {
    foreach (['wide.webp', 'tall.webp', 'card.webp', 'small.webp', 'share.jpg'] as $f) {
        $ok(is_file(__DIR__ . "/../public_html/assets/img/plans/$k-$f"), "photo $k-$f is there");
    }
}

if ($base = getenv('BASE')) {
    $get = function (string $path) use ($base): array {
        $c = curl_init($base . $path);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20]);
        $body = (string) curl_exec($c);
        return [curl_getinfo($c, CURLINFO_RESPONSE_CODE), $body];
    };
    $paths = ['/', '/plans/?mood=short&for=honeymoon', '/plans/?mood=x', '/plans/', '/plans/?for=honeymoon', '/plans/punjab/?for=honeymoon', '/plans/?for[]=x'];
    foreach (array_keys($data['regions']) as $k) { $paths[] = "/plans/$k/"; }
    foreach (array_keys($data['moods']) as $k) { $paths[] = "/plans/?mood=$k"; }
    foreach ($data['plans'] as $p) { $paths[] = "/plans/{$p['region']}/{$p['slug']}/"; }
    foreach ($paths as $path) {
        [$code, $html] = $get($path);
        $ok($code === 200 && str_contains($html, '</html>') && !preg_match('/(Warning|Notice|Deprecated|Fatal error)<?\/?b?>?:/', $html), "$path: whole page, no PHP error (got $code)");
        $ok(substr_count($html, '<h1') === 1, "$path: one h1");
        preg_match_all('/view-transition-name:([a-z-]+)/', $html, $m);
        $ok(count($m[1]) === count(array_unique($m[1])), "$path: transition names are unique");
        $main = explode('</main>', $html)[0];
        $ok(!str_contains($main, '₹'), "$path: no price");
        $ok(!str_contains($main, 'pl-hero') || $path === '/' || preg_match('~og:image" content="[^"]+/plans/[a-z-]+-share\.jpg~', $html) === 1, "$path: shares its own photo");
        if ($path === '/') { // every card on the home page leads somewhere
            preg_match_all('/<li class="pl-card"><a href="([^"]+)"/', $html, $m);
            $ok(count($m[1]) >= 20, 'home: cards are there');
            foreach (array_unique($m[1]) as $href) { $ok($get(html_entity_decode($href))[0] === 200, "home: $href opens"); }
        }
    }
    // Every list a traveller can reach holds only their plans, and the plan page then speaks to them alone.
    foreach (array_keys(PL_FOR) as $who) {
        $mine  = $tag($who);
        $lists = ["/plans/?for=$who"];
        foreach (array_keys($data['regions']) as $k) { $lists[] = "/plans/$k/?for=$who"; }
        foreach (array_keys($data['moods']) as $k) { $lists[] = "/plans/?mood=$k&for=$who"; }
        foreach ($lists as $path) {
            [$code, $html] = $get($path);
            preg_match_all('~class="pl-card"><a href="/plans/[a-z-]+/([a-z-]+)/\?for=([a-z]+)"~', $html, $m);
            $ok($code === 200 && $m[1] && !array_diff($m[1], $mine) && array_unique($m[2]) === [$who] && count($m[1]) === substr_count($html, 'class="pl-card"'), "$path: only $who plans");
        }
        $p = pl_plans('', $who)[$mine[0]];
        [, $html] = $get("/plans/{$p['region']}/{$p['slug']}/?for=$who");
        preg_match('~<ul class="pl-who">(.*?)</ul>~s', $html, $m);
        $ok(substr_count($m[1] ?? '', '<h3>') === 1 && str_contains($m[1], '>' . PL_FOR[$who][0] . '<'), "a $who plan opened as $who speaks to them alone");
    }
    // The home search shows the chosen state's own photo: the files are there and each has its credit line on the page.
    preg_match_all('~<option value="([a-z-]+)" data-wide="([^"?]+)[^"]*" data-tall="([^"?]+)[^"]*" data-alt="[^"]+"~', $get('/')[1], $m, PREG_SET_ORDER);
    $ok(count($m) === count($data['regions']), 'home: every state in the search has its photo');
    foreach ($m as [, $k, $wide, $tall]) {
        $ok(is_file(__DIR__ . "/../public_html$wide") && is_file(__DIR__ . "/../public_html$tall") && str_contains($wide, $data['regions'][$k]['photo']), "home: $k search photo");
        $ok(str_contains($get('/')[1], e($pics[$data['regions'][$k]['photo']]['page'])), "home: $k search photo is credited");
    }
    // The touch layer is for the public pages only.
    foreach (['/' => true, '/plans/' => true, '/trips/' => true, '/partners/' => true, '/ops/' => false, '/partner/' => false] as $path => $want) {
        $ok(str_contains($get($path)[1], '/js/alive.js') === $want, "$path: alive.js " . ($want ? 'loads' : 'does not load'));
    }
    [, $html] = $get('/plans/kerala/kerala-honeymoon/?for=solo');
    $ok(!str_contains($html, '<h3>Solo</h3>') && str_contains($html, '<h3>Honeymoon</h3>'), 'a honeymoon plan never pretends to be a solo one');
    preg_match_all('~<a href="/plans/\?for=([a-z]+)"[^>]*>\s*<img[^>]*?/plans/([a-z-]+)-(?:card|small)\.webp~', $get('/')[1], $m, PREG_SET_ORDER);
    $ok(count($m) === 4 && !array_filter($m, fn($c) => !in_array($c[2], $tag($c[1]), true)), 'home: each traveller card shows a photo of one of their own plans');
    $ok(str_contains($get('/')[1], 'href="/partners/">Connect your hotel</a>') && $get('/partners/')[0] === 200, 'home: the Connect button opens the page for hotels');
    foreach (['/plans/?region=goa&for=couple' => 303, '/plans/?region=&for=' => 303, '/plans/?region[]=x' => 303, '/plans/?plan=auli' => 404, '/plans/?mood=snow&plan=auli' => 404, '/plans/nowhere/' => 404, '/plans/goa/auli/' => 404, '/plans' => 301, '/plans/goa' => 301, '/plans/uttarakhand/auli' => 301] as $path => $want) {
        $ok($get($path)[0] === $want, "$path answers $want");
    }
}
echo $bad ? "FAIL\n  " . implode("\n  ", $bad) . "\n" : count($data['plans']) . " plans ok\n";
exit($bad ? 1 : 0);
