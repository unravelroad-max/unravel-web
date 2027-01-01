<?php
/* Logins: owners in /partner/, the founder and the team in /ops/. One PHP session carries both.

   Every page under /partner/ and /ops/ calls ur_auth_start() before any output.
   Every request there that changes something must pass ur_auth_post_ok(): it is a POST, it comes
   from our own pages, and it carries the token of THIS session (the public form token in
   formtoken.php is not tied to a visitor and is not enough here).

   Nothing here logs an email, a name or an IP address. */
declare(strict_types=1);

require_once dirname(__DIR__) . '/private_config/load.php';
require_once __DIR__ . '/leads.php'; // ur_lead_same_origin(), ur_lead_ip_hash(), ur_lead_rate_file(), ur_lead_dir()
require_once __DIR__ . '/mail.php';

const UR_AUTH_IDLE  = 1800; // seconds without a request before a login ends
const UR_AUTH_TRIES = 8;    // tries of one kind from one address in 10 minutes (the enquiry limiter's window)

/** Start the session and mark the page as private. Call before any output. $here: false for a request nobody made
    by hand (the bell asking for news), which must not keep an idle login alive. */
function ur_auth_start(bool $here = true): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $dir = ur_lead_dir() . '/sessions'; // outside the web root, not the server's shared /tmp
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    session_save_path($dir);
    session_name('ur_sid');
    session_set_cookie_params([
        'lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax',
        // Always on the real site, whatever the proxy says: a login cookie must never travel over plain http.
        'secure'   => PHP_SAPI !== 'cli-server' || ($_SERVER['HTTPS'] ?? '') === 'on',
    ]);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', (string) UR_AUTH_IDLE);
    ini_set('session.gc_probability', '1'); // some hosts switch clean-up off and clean their own folder only: ours must empty itself
    ini_set('session.gc_divisor', '50');
    session_start();
    if (time() - (int) ($_SESSION['seen'] ?? time()) > UR_AUTH_IDLE) {
        ur_auth_logout();
    }
    if ($here || !isset($_SESSION['seen'])) {
        $_SESSION['seen'] = time();
    }
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
}

/** The hidden "csrf" value for every form in /partner/ and /ops/. */
function ur_auth_csrf(): string
{
    return hash_hmac('sha256', 'csrf:' . session_id(), ur_secret());
}

/** True when this request may change something: a POST from our own pages carrying this session's token. */
function ur_auth_post_ok(array $cfg): bool
{
    $sent = $_POST['csrf'] ?? '';
    return ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST'
        && ur_lead_same_origin($cfg, $_SERVER)
        && is_string($sent) && hash_equals(ur_auth_csrf(), $sent);
}

/**
 * Count one try of $what ('login', 'signup', 'forgot', 'ops') from this address. True when there
 * have been too many: answer 429 and do nothing. An account is never locked, only the address is
 * slowed, so nobody can lock an owner out by guessing at their password.
 */
function ur_auth_throttled(string $what, array $cfg, array $server, ?int $now = null): bool
{
    $now ??= time();
    $key   = 'auth:' . $what . ':' . ur_lead_ip_hash($cfg, $server);
    $out   = ur_lead_rate_file(function (array &$all) use ($key, $now): array {
        $hits = $all[$key]['hits'] ?? [];
        if (count($hits) >= UR_AUTH_TRIES) {
            return [];
        }
        $hits[]    = $now;
        $all[$key] = ['hits' => $hits];
        return ['ok' => true];
    }, $now);
    return empty($out['ok']); // also when the count file cannot be opened: no counting, no guessing
}

/** A one-time token for an emailed link: [what goes in the link, what is stored]. */
function ur_auth_token(): array
{
    $raw = bin2hex(random_bytes(16));
    return [$raw, hash('sha256', $raw)];
}

/** The stored form of a token that came back in a link. */
function ur_auth_token_hash(string $raw): string
{
    return hash('sha256', $raw);
}

/** Send one plain-text email to $to (an owner). The founder's own notices use ur_mail_send() directly. */
function ur_auth_mail(array $cfg, string $to, string $subject, string $body): bool
{
    $cfg['mail']['to'] = $to;
    return ur_mail_send($cfg, $subject, $body);
}

/** A real hash that no password matches, as slow to check as a real one: so a wrong email takes as long as a wrong password. */
const UR_AUTH_DUMMY = '$2y$12$1f38.Dspe3t3s6fL.VmjL.z3IZknjVqN3zQu4RoUaRq9XlSCp0Cr6';

/** Hash a password. One fixed cost everywhere, so UR_AUTH_DUMMY matches it on every PHP version. */
function ur_auth_hash(string $password): string
{
    return password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
}

/**
 * Log an owner in. False for a wrong email, a wrong password or an email not yet confirmed: the
 * caller shows one message for all three, so the form cannot be used to test who is a partner.
 */
function ur_auth_owner_login(PDO $pdo, string $email, string $password, string $now): bool
{
    $q = $pdo->prepare('SELECT id, vendor_id, password_hash, session_epoch, email_verified_at FROM vendor_users WHERE email = ?');
    $q->execute([strtolower(trim($email))]);
    $row = $q->fetch();
    // The same work whether or not the email exists, so the answer takes as long either way.
    $ok = password_verify($password, $row['password_hash'] ?? UR_AUTH_DUMMY);
    if (!$row || !$ok || $row['email_verified_at'] === null) {
        return false;
    }
    session_regenerate_id(true);
    $_SESSION['owner'] = ['user' => (int) $row['id'], 'vendor' => (int) $row['vendor_id'], 'epoch' => (int) $row['session_epoch']];
    $pdo->prepare('UPDATE vendor_users SET last_login_at = ? WHERE id = ?')->execute([$now, $row['id']]);
    return true;
}

/**
 * The owner who is logged in, checked against the database on every request, or null.
 * ['user_id', 'vendor_id', 'email', 'status' (pending|approved|suspended), 'name' (the property's)].
 * A password reset or a deleted login ends the session at once. Use 'vendor_id' from here, never
 * from the request, in every query an owner's page makes.
 */
function ur_auth_owner(PDO $pdo): ?array
{
    $s = $_SESSION['owner'] ?? null;
    if (!is_array($s)) {
        return null;
    }
    $q = $pdo->prepare(
        'SELECT u.id AS user_id, u.vendor_id, u.email, u.session_epoch, v.account_status AS status, v.name
           FROM vendor_users u JOIN vendors v ON v.id = u.vendor_id WHERE u.id = ?'
    );
    $q->execute([$s['user'] ?? 0]);
    $row = $q->fetch();
    if (!$row || (int) $row['session_epoch'] !== (int) ($s['epoch'] ?? -1)) {
        unset($_SESSION['owner']);
        return null;
    }
    unset($row['session_epoch']);
    $row['user_id']   = (int) $row['user_id'];
    $row['vendor_id'] = (int) $row['vendor_id'];
    return $row;
}

/** Log the founder in with the user and password hash from config.php ('ops'). No hash set: nobody gets in. */
function ur_auth_admin_login(array $cfg, string $user, string $password): bool
{
    $hash = (string) ($cfg['ops']['pass_hash'] ?? '');
    $name = (string) ($cfg['ops']['user'] ?? '');
    $ok   = password_verify($password, $hash !== '' ? $hash : UR_AUTH_DUMMY);
    if ($hash === '' || $name === '' || !$ok || !hash_equals($name, $user)) {
        return false;
    }
    session_regenerate_id(true);
    unset($_SESSION['team']);
    $_SESSION['admin'] = ['at' => time(), 'key' => hash('sha256', $hash)];
    return true;
}

/** Log a team member in by email. False for a wrong email or password, a login switched off, or no password set yet. */
function ur_auth_team_login(PDO $pdo, string $email, string $password, string $now): bool
{
    $q = $pdo->prepare('SELECT id, password_hash, session_epoch, active FROM team_users WHERE email = ?');
    $q->execute([strtolower(trim($email))]);
    $row = $q->fetch();
    $ok  = password_verify($password, $row['password_hash'] ?? UR_AUTH_DUMMY); // the same work for an unknown email
    if (!$row || !$ok || $row['password_hash'] === null || !$row['active']) {
        return false;
    }
    session_regenerate_id(true);
    unset($_SESSION['admin']);
    $_SESSION['team'] = ['at' => time(), 'user' => (int) $row['id'], 'epoch' => (int) $row['session_epoch']];
    $pdo->prepare('UPDATE team_users SET last_login_at = ? WHERE id = ?')->execute([$now, $row['id']]);
    return true;
}

/**
 * Who is logged in to /ops/, or null: ['who' => 'founder' | 'team:5', 'name', 'role' => 'founder' | 'member'].
 * A team member is read from the database on every request, so switching them off or resetting them ends
 * their session at once. Without a database only the founder of config.php is known.
 */
function ur_auth_staff(?PDO $pdo): ?array
{
    if (ur_auth_admin()) {
        return ['who' => 'founder', 'name' => ucfirst((string) (ur_config()['ops']['user'] ?? 'founder')), 'role' => 'founder'];
    }
    $s = $_SESSION['team'] ?? null;
    if (!is_array($s) || !$pdo || time() - (int) ($s['at'] ?? 0) >= 43200) {
        return null;
    }
    $q = $pdo->prepare('SELECT id, name, role, session_epoch FROM team_users WHERE id = ? AND active = 1');
    $q->execute([$s['user'] ?? 0]);
    $row = $q->fetch();
    if (!$row || (int) $row['session_epoch'] !== (int) ($s['epoch'] ?? -1)) {
        unset($_SESSION['team']);
        return null;
    }
    return ['who' => 'team:' . $row['id'], 'name' => $row['name'], 'role' => $row['role']];
}

/** True while the founder of config.php is logged in: for 12 hours at most, and only until the password in config.php changes. */
function ur_auth_admin(): bool
{
    $a = $_SESSION['admin'] ?? null;
    return is_array($a) && time() - (int) ($a['at'] ?? 0) < 43200
        && hash_equals(hash('sha256', (string) (ur_config()['ops']['pass_hash'] ?? '')), (string) ($a['key'] ?? ''));
}

/** End every login in this browser. */
function ur_auth_logout(): void
{
    $_SESSION = [];
    session_regenerate_id(true);
}
