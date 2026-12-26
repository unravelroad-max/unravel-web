<?php
/* MySQL / MariaDB through PDO. Tables: leads and lead_events, as in "new DOCS/schema.sql".
   Prepared statements only. Times are written by PHP in Jaipur time, never left to the server's clock. */
declare(strict_types=1);

/** A connection, or null when no database is configured. Throws PDOException when it cannot connect. */
function ur_db(array $cfg): ?PDO
{
    $db = array_map('strval', $cfg['db']); // a number typed without quotes in config.php is still fine
    if ($db['name'] === '' || $db['user'] === '') {
        return null;
    }
    // PDO::ATTR_TIMEOUT below covers the connect only. A database that accepts the connection and
    // then says nothing (frozen, overloaded) would hold the visitor for good without this limit on
    // every later read. It also bounds each query: ours are single-row.
    ini_set('mysqlnd.net_read_timeout', '5');
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $db['host'], $db['port'], $db['name']),
        $db['user'],
        $db['pass'],
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_TIMEOUT            => 3, // a dead database must not hold the visitor: the CSV takes over
        ]
    );
    $pdo->exec("SET time_zone = '+05:30'"); // so updated_at (set by the server) agrees with the rest
    return $pdo;
}

/**
 * Save one lead. The same WhatsApp number and trip within 24 hours updates the earlier lead.
 * A request with no trip (custom) is always a new lead: two of them are two different ideas, and
 * the second must not replace the first. A honeypot hit ($spam) is always a new lead with status 'spam'.
 *
 * @param array  $lead the row from ur_lead_validate() plus consent_at, consent_version, ip_hash
 * @param string $at   now, 'Y-m-d H:i:s'
 * @return array{ref: string, updated: bool}
 */
function ur_db_save_lead(PDO $pdo, array $lead, string $at, bool $spam = false): array
{
    $pdo->beginTransaction();
    try {
        $old = false;
        if ($lead['package_slug'] !== null && !$spam) {
            // Never a spam row: a real lead updated into one would stay hidden as spam.
            $find = $pdo->prepare(
                "SELECT id, lead_ref, status FROM leads
                  WHERE whatsapp = ? AND package_slug = ? AND created_at >= ? AND status <> 'spam'
                  ORDER BY id DESC LIMIT 1"
            );
            $find->execute([$lead['whatsapp'], $lead['package_slug'], date('Y-m-d H:i:s', strtotime($at) - 86400)]);
            $old = $find->fetch();
        }

        if ($old) {
            // What the visitor asked for changes. Where they first came from, their first consent
            // and the lead's status do not.
            $pdo->prepare(
                'UPDATE leads SET type = ?, name = ?, travel_month = ?, date_from = ?, date_to = ?, pax = ?, hub = ?,
                        budget_band = ?, stay_category = ?, traveller_type = ?, destination_idea = ?, note = ?
                  WHERE id = ?'
            )->execute([
                $lead['type'], $lead['name'], $lead['travel_month'], $lead['date_from'], $lead['date_to'], $lead['pax'],
                $lead['hub'], $lead['budget_band'], $lead['stay_category'], $lead['traveller_type'],
                $lead['destination_idea'], $lead['note'], $old['id'],
            ]);
            $pdo->prepare(
                'INSERT INTO lead_events (lead_id, event, from_status, to_status, note, actor, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            )->execute([$old['id'], 'updated', $old['status'], $old['status'], 'Form sent again within 24 hours', 'system', $at]);
            $pdo->commit();
            return ['ref' => $old['lead_ref'], 'updated' => true];
        }

        // lead_ref is NOT NULL and unique, and needs the new id: insert with a throwaway one, then set it.
        $pdo->prepare(
            'INSERT INTO leads (lead_ref, type, source, package_slug, name, whatsapp, travel_month, date_from, date_to,
                    pax, hub, budget_band, stay_category, traveller_type, destination_idea, note, status, consent_at,
                    consent_version, utm_source, utm_medium, utm_campaign, referrer, landing_path, ip_hash, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            'T' . bin2hex(random_bytes(7)), $lead['type'], $lead['source'], $lead['package_slug'], $lead['name'],
            $lead['whatsapp'], $lead['travel_month'], $lead['date_from'], $lead['date_to'], $lead['pax'], $lead['hub'],
            $lead['budget_band'], $lead['stay_category'], $lead['traveller_type'], $lead['destination_idea'],
            $lead['note'], $spam ? 'spam' : 'new', $lead['consent_at'], $lead['consent_version'], $lead['utm_source'], $lead['utm_medium'],
            $lead['utm_campaign'], $lead['referrer'], $lead['landing_path'], $lead['ip_hash'], $at,
        ]);
        $id  = (int) $pdo->lastInsertId();
        $ref = sprintf('UR-%s-%04d', date('ym', strtotime($at)), $id);
        $pdo->prepare('UPDATE leads SET lead_ref = ? WHERE id = ?')->execute([$ref, $id]);
        $pdo->prepare(
            'INSERT INTO lead_events (lead_id, event, from_status, to_status, note, actor, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute($spam
            ? [$id, 'spam', null, 'spam', 'The hidden form field was filled', 'system', $at]
            : [$id, 'created', null, 'new', null, 'system', $at]);
        $pdo->commit();
        return ['ref' => $ref, 'updated' => false];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}
