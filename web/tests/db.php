<?php
/* The database path against a real MariaDB or MySQL. Included by run.php when UR_TEST_DB is set:

     UR_TEST_DB='host=127.0.0.1;port=33061;name=ur_test;user=root;pass=...' php tests/run.php

   The database must have "new DOCS/schema.sql" imported, and its name must contain "test":
   this file EMPTIES the leads and lead_events tables before it starts.
   Optional: UR_TEST_PORT=8035 serves the endpoint on that port instead of a free one, and
   UR_TEST_DB_STOP='docker stop ur-test-mariadb' is a command that stops the database, run at the
   end to prove that a lead then lands in the CSV. Every name and number is made up. */
declare(strict_types=1);

parse_str(str_replace(';', '&', (string) getenv('UR_TEST_DB')), $dbc);
$dbc += ['host' => '127.0.0.1', 'port' => '3306', 'name' => '', 'user' => '', 'pass' => ''];

group('Real database: setup');
if (!str_contains($dbc['name'], 'test')) {
    ok(false, 'UR_TEST_DB names a database with "test" in its name (this run empties the leads table)', $dbc['name']);
    return;
}
$root = new_root(['secret' => 'db-test-secret-0123456789abcdef', 'mail' => ['transport' => 'file'], 'db' => $dbc]);
$pdo  = ur_db(ur_config());
$pdo->exec('DELETE FROM lead_events');
$pdo->exec('DELETE FROM leads');
$s = start_server($root, (int) getenv('UR_TEST_PORT'));
$r = http($s, 'GET', '/api/lead.php?health=1');
same([200, 'up'], [$r['status'], $r['json']['db'] ?? null], 'health: the database is up and the leads table is there (' . $pdo->query('SELECT VERSION()')->fetchColumn() . ')');

$one    = fn(string $sql, array $args = []) => (function () use ($pdo, $sql, $args) { $q = $pdo->prepare($sql); $q->execute($args); return $q->fetch(); })();
$all    = fn(string $sql, array $args = []) => (function () use ($pdo, $sql, $args) { $q = $pdo->prepare($sql); $q->execute($args); return $q->fetchAll(); })();
$byRef  = fn(string $ref) => $one('SELECT * FROM leads WHERE lead_ref = ?', [$ref]);
$events = fn(int $id) => $all('SELECT event, from_status, to_status, note, actor, created_at FROM lead_events WHERE lead_id = ? ORDER BY id', [$id]);
$count  = fn() => (int) $pdo->query('SELECT COUNT(*) FROM leads')->fetchColumn();
$recent = fn(?string $t) => $t !== null && abs(strtotime($t) - time()) <= 30; // a DATETIME read back as Jaipur time is "now"
$month  = date('Y-m', strtotime('first day of +2 months'));
$ipHash = hash('sha256', '127.0.0.1' . 'db-test-secret-0123456789abcdef');
$post   = function (array $in) use ($s, $root) {
    reset_rate($root);
    return http($s, 'POST', '/api/lead.php', ['json' => signed($in)]);
};
/** Every column of a leads row against what was sent: $want lists the ones that are not NULL. */
$check = function (array|false $row, array $want, string $what) use ($recent): void {
    if (!$row) {
        ok(false, $what . ' (no such row)');
        return;
    }
    $clock = [];
    foreach (['consent_at', 'created_at', 'updated_at'] as $col) {
        $clock[$col] = $recent($row[$col]);
        unset($row[$col]);
    }
    $nulls = array_fill_keys(['package_slug', 'email', 'travel_month', 'date_from', 'date_to', 'pax', 'hub', 'budget_band', 'stay_category', 'destination_idea', 'note',
        'lost_reason', 'utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'landing_path', 'first_contacted_at', 'quoted_at', 'won_at'], null);
    $want += ['source' => 'web_form', 'traveller_type' => 'unknown', 'status' => 'new', 'consent_version' => 'v1'] + $nulls;
    ksort($want);
    ksort($row);
    same($want, $row, $what);
    same(['consent_at' => true, 'created_at' => true, 'updated_at' => true], $clock, '... and its three times are now, in Jaipur time');
};

// ---------------------------------------------------------------------------------------------
group('Real database: a quote');
$r = $post(quote(['note' => 'Vegetarian food please', 'utm_source' => 'instagram', 'utm_medium' => 'bio', 'utm_campaign' => 'feb-goa', 'referrer' => 'https://instagram.com/', 'landing_path' => '/trips/goa-couple-getaway/']));
$ref = $r['json']['lead_ref'] ?? '';
$row = $byRef($ref);
ok($r['status'] === 200 && $row && $ref === sprintf('UR-%s-%04d', date('ym'), $row['id']), "200, and the reference is UR-{YYMM}-{id, 4 digits}: $ref", $r['body']);
$check($row, ['id' => $row['id'] ?? 0, 'lead_ref' => $ref, 'type' => 'quote', 'package_slug' => 'goa-couple-getaway', 'name' => 'Zubeida Testwala', 'whatsapp' => '+919812300011',
    'travel_month' => $month, 'pax' => 2, 'hub' => 'delhi', 'budget_band' => '15_25', 'stay_category' => '3star', 'note' => 'Vegetarian food please',
    'utm_source' => 'instagram', 'utm_medium' => 'bio', 'utm_campaign' => 'feb-goa', 'referrer' => 'https://instagram.com/', 'landing_path' => '/trips/goa-couple-getaway/', 'ip_hash' => $ipHash],
    'every column of the row is what was sent');
$ev = $events((int) ($row['id'] ?? 0));
ok(count($ev) === 1 && array_slice($ev[0], 0, 5) === ['event' => 'created', 'from_status' => null, 'to_status' => 'new', 'note' => null, 'actor' => 'system'] && $ev[0]['created_at'] === $row['created_at'], "lead_events: one row, 'created', to_status 'new', the lead's own time", $ev);
ok(str_contains(outbox($root)[0] ?? '', "Subject: New lead $ref") && str_contains(outbox($root)[0] ?? '', 'Saved to: the database.') && csv_rows($root) === [], 'the email says "Saved to: the database", and nothing went to the CSV');
$quoteId = (int) ($row['id'] ?? 0);

group('Real database: a waitlist join');
$r = $post(waitlist());
$row = $byRef($r['json']['lead_ref'] ?? '');
$feb = sprintf('%04d-02', (int) date('Y') + (2 < (int) date('n') ? 1 : 0));
$check($row, ['id' => $row['id'] ?? 0, 'lead_ref' => $r['json']['lead_ref'] ?? '', 'type' => 'waitlist', 'source' => 'waitlist', 'package_slug' => 'meghalaya', 'name' => 'Farrukh Nomansland', 'whatsapp' => '+919812300022',
    'travel_month' => $feb, 'traveller_type' => 'couple', 'note' => '[Preferred month: Feb] [Party: couple]', 'ip_hash' => $ipHash], 'every column of the waitlist row');

group('Real database: custom requests');
$from = date('Y-m-d', strtotime('+40 days'));
$to   = date('Y-m-d', strtotime('+45 days'));
$r = $post(quote(['type' => 'custom', 'package_slug' => '', 'name' => 'Asha & Ravi (Testwala)', 'whatsapp' => '9812300044', 'travel_month' => '', 'date_from' => $from, 'date_to' => $to, 'pax' => 4, 'hub' => 'self',
    'budget_band' => '60p', 'stay_category' => '', 'destination_idea' => 'Spiti <June', 'vibe' => ['snow', 'hills'], 'note' => 'Budget <40k per person, veg food']));
$c1 = $byRef($r['json']['lead_ref'] ?? '');
$check($c1, ['id' => $c1['id'] ?? 0, 'lead_ref' => $r['json']['lead_ref'] ?? '', 'type' => 'custom', 'name' => 'Asha & Ravi (Testwala)', 'whatsapp' => '+919812300044', 'travel_month' => substr($from, 0, 7),
    'date_from' => $from, 'date_to' => $to, 'pax' => 4, 'hub' => 'self', 'budget_band' => '60p', 'destination_idea' => 'Spiti <June', 'note' => '[Vibe: snow, hills] Budget <40k per person, veg food', 'ip_hash' => $ipHash],
    'every column of the custom row: no trip, exact dates, a name with & and ( ), "<" kept in the place and the note');
$r = $post(quote(['type' => 'custom', 'package_slug' => '', 'whatsapp' => '9812300044', 'destination_idea' => 'Coorg', 'note' => 'A second, different idea']));
$c2 = $byRef($r['json']['lead_ref'] ?? '');
$c1 = $one('SELECT * FROM leads WHERE id = ?', [$c1['id'] ?? 0]);
ok($c2 && $c1 && $c2['id'] !== $c1['id'] && $c2['destination_idea'] === 'Coorg' && $c2['note'] === 'A second, different idea' && $c1['destination_idea'] === 'Spiti <June' && $c1['note'] === '[Vibe: snow, hills] Budget <40k per person, veg food',
    'a second custom request from the same number is a second row, and the first keeps its place and note', [$c1, $c2]);
same([['created'], ['created']], [array_column($events((int) ($c1['id'] ?? 0)), 'event'), array_column($events((int) ($c2['id'] ?? 0)), 'event')], "each has its own 'created' event, neither an 'updated'");

group('Real database: the same number and trip again within 24 hours');
$pdo->prepare("UPDATE leads SET status = 'contacted', created_at = created_at - INTERVAL 23 HOUR WHERE id = ?")->execute([$quoteId]);
$before = $one('SELECT * FROM leads WHERE id = ?', [$quoteId]);
$n = $count();
$r = $post(quote(['name' => 'Zubeida T', 'pax' => 5, 'hub' => 'jaipur', 'budget_band' => '25_40', 'stay_category' => '', 'note' => 'Now five of us', 'utm_source' => 'google', 'referrer' => 'https://google.com/', 'landing_path' => '/']));
$after = $one('SELECT * FROM leads WHERE id = ?', [$quoteId]);
ok($r['status'] === 200 && ($r['json']['lead_ref'] ?? '') === $ref && $count() === $n, '23 hours later: the same reference comes back and no row is added', $r['body']);
same(['Zubeida T', 5, 'jaipur', '25_40', null, 'Now five of us'], [$after['name'], $after['pax'], $after['hub'], $after['budget_band'], $after['stay_category'], $after['note']], 'the row carries the new answers');
same([$before['status'], $before['lead_ref'], $before['created_at'], $before['consent_at'], $before['utm_source'], $before['referrer'], $before['landing_path'], $before['ip_hash']],
    [$after['status'], $after['lead_ref'], $after['created_at'], $after['consent_at'], $after['utm_source'], $after['referrer'], $after['landing_path'], $after['ip_hash']],
    'status (contacted), reference, first time, first consent and first-touch tracking are untouched');
ok($recent($after['updated_at']), 'updated_at, which the server sets, is now in Jaipur time (SET time_zone works)', $after['updated_at']);
$ev = $events($quoteId);
ok(count($ev) === 2 && array_slice($ev[1], 0, 5) === ['event' => 'updated', 'from_status' => 'contacted', 'to_status' => 'contacted', 'note' => 'Form sent again within 24 hours', 'actor' => 'system'] && $recent($ev[1]['created_at']),
    "lead_events: 'created', then 'updated' with the status left as it was", $ev);
ok(str_contains(implode('', outbox($root)), "Subject: Updated lead $ref"), 'the email is an "Updated lead" one');
$pdo->prepare('UPDATE leads SET created_at = created_at - INTERVAL 2 HOUR WHERE id = ?')->execute([$quoteId]);
$r = $post(quote(['pax' => 6]));
ok($r['status'] === 200 && ($r['json']['lead_ref'] ?? $ref) !== $ref && $count() === $n + 1 && (int) $one('SELECT pax FROM leads WHERE id = ?', [$quoteId])['pax'] === 5, '25 hours later: a new lead with a new reference; the old row is left alone', $r['body']);

group('Real database: a honeypot hit');
$n = $count();
$mails = count(outbox($root));
$r = $post(quote(['hp_website' => 'https://autofill.example', 'whatsapp' => '9812300066', 'package_slug' => 'jaisalmer-desert-camp', 'note' => 'A real person, maybe']));
$spam = $one("SELECT * FROM leads WHERE whatsapp = '+919812300066'");
ok($r['status'] === 200 && ($r['json']['lead_ref'] ?? '') === 'UR-' . date('ym') . '-0000' && $count() === $n + 1 && count(outbox($root)) === $mails, 'the same answer as ever (reference ...-0000), one row more, no email', $r['body']);
$check($spam, ['id' => $spam['id'] ?? 0, 'lead_ref' => sprintf('UR-%s-%04d', date('ym'), $spam['id'] ?? 0), 'type' => 'quote', 'package_slug' => 'jaisalmer-desert-camp', 'name' => 'Zubeida Testwala', 'whatsapp' => '+919812300066',
    'travel_month' => $month, 'pax' => 2, 'hub' => 'delhi', 'budget_band' => '15_25', 'stay_category' => '3star', 'note' => 'A real person, maybe', 'status' => 'spam', 'ip_hash' => $ipHash],
    "the row is complete, with status 'spam'");
same([['event' => 'spam', 'from_status' => null, 'to_status' => 'spam', 'note' => 'The hidden form field was filled', 'actor' => 'system']], array_map(fn($e) => array_slice($e, 0, 5), $events((int) ($spam['id'] ?? 0))), "lead_events: one row, 'spam'");
$r = $post(quote(['whatsapp' => '9812300066', 'package_slug' => 'jaisalmer-desert-camp']));
$real = $byRef($r['json']['lead_ref'] ?? '');
ok($real && $real['id'] !== $spam['id'] && $real['status'] === 'new' && $one('SELECT status FROM leads WHERE id = ?', [$spam['id']])['status'] === 'spam', 'the same number and trip sent properly afterwards is a new lead, not an update hidden in the spam row');
$r = $post(['hp_website' => 'x', 'name' => 'Q', 'whatsapp' => 'call 9812300066', 'type' => 'quote']);
$rows = csv_rows($root);
ok($count() === $n + 2 && count($rows) === 1 && $rows[0]['event'] === 'spam' && $rows[0]['whatsapp'] === 'call 9812300066', 'a honeypot hit that is not a valid form cannot go in the table: it is kept in the CSV as a spam row');
same(1, (int) $pdo->query('SELECT leads FROM v_funnel_weekly')->fetchColumn() > 0 ? 1 : 0, "(the schema's v_funnel_weekly view reads the table, and leaves spam out)");

group('Real database: a 500-character note with "<" and emoji');
$note = 'Budget <40k 🙂 पहाड़ & "quotes" \'single\' \\ back; -- ' . str_repeat('ञ🏔', 226);
$note = mb_substr($note, 0, 500);
$r = $post(quote(['whatsapp' => '9812300055', 'note' => $note, 'name' => 'रीना शर्मा']));
$row = $byRef($r['json']['lead_ref'] ?? '');
ok($r['status'] === 200 && $row && $row['note'] === $note && $row['name'] === 'रीना शर्मा' && mb_strlen($note) === 500 && (int) $one('SELECT CHAR_LENGTH(note) AS n FROM leads WHERE id = ?', [$row['id']])['n'] === 500,
    'it comes back from the table character for character (500 characters, ' . strlen($note) . ' bytes)', [$r['body'], $row['note'] ?? null]);
$r = $post(quote(['type' => 'custom', 'package_slug' => '', 'whatsapp' => '9812300055', 'vibe' => 'snow', 'note' => $note]));
$row = $byRef($r['json']['lead_ref'] ?? '');
ok($r['status'] === 200 && $row && $row['note'] === mb_substr('[Vibe: snow] ' . $note, 0, 500), 'with a label in front the column holds the first 500 characters (the email has the whole note)', $r['body']);
$r = $post(quote(['whatsapp' => '9812300055', 'package_slug' => 'jaisalmer-desert-camp', 'name' => str_repeat('a', 60), 'pax' => 20, 'utm_source' => str_repeat('u', 200), 'referrer' => str_repeat('r', 300), 'landing_path' => str_repeat('p', 300), 'note' => str_repeat('😀', 500)]));
$row = $byRef($r['json']['lead_ref'] ?? '');
ok($r['status'] === 200 && $row && mb_strlen($row['name']) === 60 && (int) $row['pax'] === 20 && mb_strlen($row['utm_source']) === 120 && mb_strlen($row['referrer']) === 120 && mb_strlen($row['landing_path']) === 120 && $row['note'] === str_repeat('😀', 500),
    'every field at its longest fits its column (name 60, pax 20, tracking cut to 120, 500 emoji)', $r['body']);

group('Real database: a row the table refuses');
$n = $count();
$bad = lead_row(quote(['whatsapp' => '9812300055', 'package_slug' => 'meghalaya']), ['meghalaya' => 'Meghalaya'], time());
$thrown = null;
try {
    ur_db_save_lead($pdo, ['name' => str_repeat('n', 61)] + $bad, date('Y-m-d H:i:s'));
} catch (Throwable $e) {
    $thrown = $e;
}
ok($thrown instanceof PDOException && $count() === $n && (int) $pdo->query("SELECT COUNT(*) FROM leads WHERE lead_ref LIKE 'T%'")->fetchColumn() === 0 && !$pdo->inTransaction(),
    'a 61-character name (the validator never lets one through) is refused by the table, and the transaction leaves nothing behind', $thrown ? get_class($thrown) : 'nothing thrown');
$r = ur_lead_store(ur_config(), ['pax' => 21] + $bad, date('Y-m-d H:i:s'));
ok($r['store'] === 'csv' && preg_match('/^UR-\d{4}-C/', $r['ref']) === 1 && $count() === $n, 'a row the table refuses (pax 21 breaks chk_leads_pax) is not lost: it goes to the CSV with a C reference');

group('Real database: nothing went wrong on the way');
$log = (string) @file_get_contents($root . '/php-error.log');
ok(substr_count($log, 'database failed') === 1 && !preg_match('/PHP (Warning|Fatal|Deprecated|Notice)|php error/', $log), 'no SQL error but the one provoked above, and no PHP warning in the log', $log);
same(1, count(array_filter(csv_rows($root), fn($row) => $row['event'] !== 'spam')), 'no lead but that one fell back to the CSV while the database was up');

$stop = (string) getenv('UR_TEST_DB_STOP');
if ($stop === '') {
    echo "  (skipped: stopping the database mid-run. Set UR_TEST_DB_STOP to a command that stops it.)\n";
} else {
    group('Real database: stopped mid-run');
    $pdo = null;
    exec($stop . ' 2>&1', $out, $code);
    same(0, $code, 'the database was stopped (' . $stop . ')');
    $mails = count(outbox($root));
    $t0 = microtime(true);
    $r = $post(quote(['whatsapp' => '9812300033', 'note' => 'Sent while the database was down']));
    $took = microtime(true) - $t0;
    $rows = array_values(array_filter(csv_rows($root), fn($row) => $row['event'] !== 'spam'));
    $last = end($rows) ?: [];
    ok($r['status'] === 200 && preg_match('/^UR-\d{4}-C[2-9A-HJ-NP-Z]{4}$/', $r['json']['lead_ref'] ?? '') === 1 && count($rows) === 2 && $last['lead_ref'] === $r['json']['lead_ref'] && $last['note'] === 'Sent while the database was down' && $last['whatsapp'] === "'+919812300033",
        'still 200, with a C reference, and the lead is in leads.csv (' . round($took, 2) . ' s)', $r['body']);
    ok(str_contains(outbox($root)[$mails] ?? '', 'Saved to: private_leads/leads.csv. The database is not set up or was not reachable.'), 'the email says where the lead is');
    $r = http($s, 'GET', '/api/lead.php?health=1');
    same([200, 'down', 'writable'], [$r['status'], $r['json']['db'] ?? null, $r['json']['csv'] ?? null], 'health: 200, database "down", CSV writable');
    $log = (string) @file_get_contents($root . '/php-error.log');
    ok(str_contains($log, 'ur-lead: database failed: PDOException') && !str_contains($log, '9812300033') && !str_contains($log, 'Zubeida') && !str_contains($log, $dbc['pass']), 'the log names the failure, with no name, number or password in it', $log);
}
stop_server($s);
