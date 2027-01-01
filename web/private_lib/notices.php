<?php
/* Notifications inside the two dashboards. ur_notify() is the only writer.

   A recipient is 'founder' (the login in config.php), 'team:5' (a row of team_users) or 'owner:7'
   (vendor 7). What goes to an owner is about their own hotel only: never a note of ours, our share,
   or how we set a price.

   Call ur_notify() AFTER the main change is committed: it catches its own failures, but a deadlock
   inside someone else's transaction would undo that change too. */
declare(strict_types=1);

const UR_NOTICE_LIST = 100; // shortcut: the newest 100 are shown, add paging when people miss older ones

/**
 * Tell people about one event. $to: 'us' (the founder and every active team member) or a vendor's id.
 * $key names the event: the same key tells the same person once, however often it is sent.
 * Whoever caused it gets the row too, already read. Never throws.
 */
function ur_notify(PDO $pdo, string|int $to, string $kind, string $title, string $link, string $key, string $now): void
{
    try {
        $people = ['owner:' . $to];
        if ($to === 'us') {
            $people = ['founder'];
            foreach ($pdo->query('SELECT id FROM team_users WHERE active = 1') as $r) {
                $people[] = 'team:' . $r['id'];
            }
        }
        $self = ur_actor()['who'] ?? '';
        $q = $pdo->prepare('INSERT INTO notices (recipient, kind, title, link, dedupe_key, read_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
                            ON DUPLICATE KEY UPDATE id = id');
        foreach ($people as $who) {
            $q->execute([$who, $kind, mb_strimwidth($title, 0, 200, '…', 'UTF-8'), $link, $key, $who === $self ? $now : null, $now]);
        }
    } catch (Throwable $e) {
        error_log('ur-notify: ' . get_class($e) . ' for "' . $kind . '"'); // the change it is about stands
    }
}

/** How many this person has not read. */
function ur_notices_unread(PDO $pdo, string $who): int
{
    $q = $pdo->prepare('SELECT COUNT(*) FROM notices WHERE recipient = ? AND read_at IS NULL');
    $q->execute([$who]);
    return (int) $q->fetchColumn();
}

/** The newest ones: id, kind, title, link, read (bool), created_at. */
function ur_notices(PDO $pdo, string $who, int $limit = UR_NOTICE_LIST): array
{
    $q = $pdo->prepare('SELECT id, kind, title, link, read_at IS NOT NULL AS `read`, created_at FROM notices WHERE recipient = ? ORDER BY id DESC LIMIT ' . max(1, $limit));
    $q->execute([$who]);
    return array_map(fn($r) => ['id' => (int) $r['id'], 'read' => (bool) $r['read']] + $r, $q->fetchAll());
}

/** Mark one of this person's own ($id), or all of them (null), as read. False when that one is not theirs. */
function ur_notices_read(PDO $pdo, string $who, ?int $id, string $now): bool
{
    if ($id === null) {
        $pdo->prepare('UPDATE notices SET read_at = ? WHERE recipient = ? AND read_at IS NULL')->execute([$now, $who]);
        return true;
    }
    $q = $pdo->prepare('SELECT 1 FROM notices WHERE id = ? AND recipient = ?');
    $q->execute([$id, $who]);
    if (!$q->fetch()) {
        return false;
    }
    $pdo->prepare('UPDATE notices SET read_at = ? WHERE id = ? AND recipient = ? AND read_at IS NULL')->execute([$now, $id, $who]);
    return true;
}
