<?php
/* What a page needs from the enquiry endpoint. Loaded by render.php and by api/lead.php.

   ur_form_token()  fills the hidden form_ts and form_sig fields.
   ur_form_flash()  gives back what the endpoint left for a visitor with no JavaScript: the errors
                    and what they typed after a failed send, or the reference after a good one.

   The flash travels in a cookie named ur_flash: encrypted with the site secret, HttpOnly, gone
   after 10 minutes or the first read. So a name or phone number is never in a URL, a server file
   or a log; it only goes back to the browser that sent it. */
declare(strict_types=1);

require_once dirname(__DIR__) . '/private_config/load.php';

const UR_FORM_MIN_AGE = 3;      // seconds: a faster send is a script
const UR_FORM_MAX_AGE = 7200;   // seconds: two hours
const UR_FLASH_COOKIE = 'ur_flash';
const UR_FLASH_TTL    = 600;

/** ['ts' => render time, 'sig' => its HMAC]. Call it once per form, with no argument. */
function ur_form_token(?int $ts = null): array
{
    $ts ??= time();
    return ['ts' => $ts, 'sig' => hash_hmac('sha256', 'form:' . $ts, ur_secret())];
}

/** null when the token is good, otherwise 'bad' (not ours), 'young' (under 3 s) or 'old' (over 2 h). */
function ur_form_token_problem(mixed $ts, mixed $sig, ?int $now = null): ?string
{
    $ts = is_int($ts) ? (string) $ts : $ts;
    if (!is_string($ts) || !is_string($sig) || !ctype_digit($ts) || strlen($ts) > 11
        || !hash_equals(ur_form_token((int) $ts)['sig'], $sig)) {
        return 'bad';
    }
    $age = ($now ?? time()) - (int) $ts;
    return $age < UR_FORM_MIN_AGE ? 'young' : ($age > UR_FORM_MAX_AGE ? 'old' : null);
}

/**
 * What the endpoint left for this page, or null. Call it before any output: it also deletes the cookie.
 *
 * After a failed send (the page URL carries ?form=err):
 *   ['ok' => false, 'errors' => [field => message], 'error' => message or null, 'wa_url' => string,
 *    'old' => [field => what the visitor sent]]
 * After a good send (on /thank-you/?ref=..., when the reference matches):
 *   ['ok' => true, 'lead_ref' => string, 'wa_url' => string, 'name' => string]
 *
 * Everything in 'old' and 'name' is the visitor's raw text: escape it when printing.
 */
function ur_form_flash(): ?array
{
    $raw = $_COOKIE[UR_FLASH_COOKIE] ?? '';
    if (!is_string($raw) || $raw === '') {
        return null;
    }
    if (!headers_sent()) {
        ur_form_cookie('', 1);
    }
    $data = ur_form_unseal($raw);
    if ($data === null) {
        return null;
    }
    $match = empty($data['ok'])
        ? ($_GET['form'] ?? '') === 'err'
        : ($_GET['ref'] ?? '') === ($data['lead_ref'] ?? null);
    return $match ? $data : null;
}

/** Endpoint side: leave $data for the next page this visitor loads. */
function ur_form_flash_put(array $data): void
{
    $value = ur_form_seal($data);
    // A cookie holds about 4 KB. A long note is the only thing that can overflow it: drop it first.
    if (strlen($value) > 3800) {
        unset($data['old']['note']);
        $value = ur_form_seal($data);
    }
    if (strlen($value) > 3800) {
        unset($data['old']);
        $value = ur_form_seal($data);
    }
    ur_form_cookie($value, time() + UR_FLASH_TTL);
}

function ur_form_cookie(string $value, int $expires): void
{
    $https = ($_SERVER['HTTPS'] ?? 'off') !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    setcookie(UR_FLASH_COOKIE, $value, [
        'expires' => $expires, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax',
    ]);
}

/** Encrypt (AES-256-GCM) to a cookie-safe string that expires. */
function ur_form_seal(array $data, int $ttl = UR_FLASH_TTL): string
{
    $iv   = random_bytes(12);
    $json = json_encode($data + ['exp' => time() + $ttl], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    $box  = openssl_encrypt($json, 'aes-256-gcm', hash('sha256', 'flash:' . ur_secret(), true), OPENSSL_RAW_DATA, $iv, $tag);
    return rtrim(strtr(base64_encode($iv . $tag . $box), '+/', '-_'), '=');
}

/** The data, or null when the string is not ours, was changed, or has expired. */
function ur_form_unseal(string $sealed): ?array
{
    $bin = base64_decode(strtr($sealed, '-_', '+/'), true);
    if ($bin === false || strlen($bin) < 29) {
        return null;
    }
    $json = openssl_decrypt(substr($bin, 28), 'aes-256-gcm', hash('sha256', 'flash:' . ur_secret(), true), OPENSSL_RAW_DATA, substr($bin, 0, 12), substr($bin, 12, 16));
    $data = $json === false ? null : json_decode($json, true);
    return is_array($data) && ($data['exp'] ?? 0) >= time() ? $data : null;
}
