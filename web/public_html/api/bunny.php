<?php
/* /api/bunny.php: the chat behind /plan-my-trip/. JSON in, JSON out, same origin only.

   GET                       {"ok":true,"chat":[{"who":"you"|"bunny","text":..,"emote":..}]}  the open chat, if any
   POST {"do":"start", ...}  the visitor's answers, name, WhatsApp number and consent. Saved as an enquiry
                             (custom), then the chat opens. {"ok":true} or 422 {"errors":{field: message}}
   POST {"do":"say","text"}  {"ok":true,"reply","emote","cards":[..],"quick":[..],"wa_url":""|".."}
   Refusals: {"ok":false,"error":"...","wa_url":"..."} with 401 (no open chat), 403, 422, 429 or 503.

   The chat lives in the PHP session and is gone after 30 idle minutes. Only the enquiry is kept. */
declare(strict_types=1);

require dirname(__DIR__, 2) . '/private_lib/bunny.php';

ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

$json = function (int $status, array $body): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
};
$no = fn(int $status, string $error, string $wa = UR_WA_DEFAULT) => $json($status, ['ok' => false, 'error' => $error, 'wa_url' => ur_wa($wa)]);

try {
    $cfg = ur_config();
    if (!ur_bunny_on($cfg)) {
        $no(503, 'Bunny abhi chutti par hai. WhatsApp par message karo, adi plan bana dega.');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
        $chat = [];
        if (isset($_COOKIE['ur_sid'])) { // no session for someone who is only looking
            ur_auth_start();
            foreach ($_SESSION['bunny']['chat'] ?? [] as $m) {
                $chat[] = ['who' => $m[0] === 'user' ? 'you' : 'bunny', 'text' => $m[1], 'emote' => $m[2] ?? ''];
            }
        }
        $json(200, ['ok' => true, 'chat' => $chat]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: GET, POST');
        $no(405, 'Use POST.');
    }
    if (!ur_lead_same_origin($cfg, $_SERVER)) {
        $no(403, 'This chat only works from unraveledroad.com.');
    }
    $in = str_starts_with(strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? '')), 'application/json')
        ? json_decode((string) file_get_contents('php://input', false, null, 0, 16385), true) : null;
    if (!is_array($in)) {
        $no(422, 'Message samajh nahi aaya. Page reload karke phir try karo.');
    }
    $now = time();
    $ip  = ur_lead_ip_hash($cfg, $_SERVER);

    if (($in['do'] ?? '') === 'start') {
        $bad = ur_form_token_problem($in['form_ts'] ?? null, $in['form_sig'] ?? null, $now);
        if ($bad === 'young' || $bad === 'old') { // ours, but too quick or open for hours: same answers, a fresh token, send again
            $fresh = $bad === 'old' ? ur_form_token($now) : ['ts' => $in['form_ts'], 'sig' => $in['form_sig']];
            $json(422, ['ok' => false, 'error' => 'Ek second ruk kar phir dabao.', 'form_ts' => $fresh['ts'], 'form_sig' => $fresh['sig']]);
        }
        if ($bad !== null || !empty($in['hp_website'])) {
            $no(422, 'Page purana ho gaya hai. Ek baar reload karke phir try karo.');
        }
        if (ur_auth_throttled('bunny', $cfg, $_SERVER, $now)) {
            $no(429, 'Bahut baar try ho gaya. 10 minute baad aana, ya WhatsApp par message karo.');
        }
        $city = ur_lead_text($in, 'city');
        $hub  = preg_match('/jaipur/i', $city) ? 'jaipur' : (preg_match('/delhi|noida|gurgaon|gurugram|ghaziabad|faridabad/i', $city) ? 'delhi' : 'self');
        $checked = ur_lead_validate([
            'type' => 'custom', 'hub' => $hub, 'destination_idea' => 'Asked Bunny, the AI guide', 'note' => 'Lives in: ' . $city, 'landing_path' => '/plan-my-trip/',
        ] + array_intersect_key($in, array_flip(['name', 'whatsapp', 'consent', 'date_from', 'date_to', 'pax', 'budget_band', 'vibe'])), null, $now);
        $err = $checked['errors'];
        if (!preg_match('/^[\p{L}\p{M}][\p{L}\p{M}\p{Cf} .,\'()-]{1,59}$/u', $city)) {
            $err['city'] = 'Apne sheher ka naam likho';
        }
        if (!isset($err['date_to']) && $checked['lead']['date_to'] === null) {
            $err['date_to'] = 'Chhutti kab khatam hoti hai, wo bhi batao';
        }
        if (!$checked['extra']['vibe']) {
            $err['vibe'] ??= 'Ek mood chuno';
        }
        if ($err) {
            $json(422, ['ok' => false, 'errors' => $err]);
        }
        $at    = date('Y-m-d H:i:s', $now);
        $lead  = $checked['lead'] + ['consent_at' => $at, 'consent_version' => (string) $cfg['consent_version'], 'ip_hash' => $ip];
        $saved = ur_lead_store($cfg, $lead, $at);
        [$subject, $text] = ur_mail_lead_text($lead, $checked['extra'], $saved['ref'], $saved['updated'], $saved['store'], '');
        if (!ur_mail_send($cfg, $subject, $text) && $saved['store'] === null) {
            $no(503, 'Details save nahi hui. WhatsApp par message karo.', ur_lead_wa_text($lead, $checked['extra'], '', ''));
        }
        ur_auth_start();
        session_regenerate_id(true);
        $_SESSION['bunny'] = [
            'phone' => hash_hmac('sha256', (string) $lead['whatsapp'], ur_secret()),
            'wa'    => ur_lead_wa_text($lead, $checked['extra'], $saved['ref'], ''),
            'trip'  => [
                'from' => $lead['date_from'], 'to' => $lead['date_to'], 'days' => (int) round((strtotime($lead['date_to']) - strtotime($lead['date_from'])) / 86400) + 1,
                'city' => $city, 'mood' => implode(', ', $checked['extra']['vibe']), 'pax' => $lead['pax'], 'budget' => UR_LEAD_BUDGETS[$lead['budget_band']],
            ],
            'chat'  => [],
        ];
        $json(200, ['ok' => true]);
    }

    if (($in['do'] ?? '') !== 'say') {
        $no(422, 'Message samajh nahi aaya.');
    }
    if (!isset($_COOKIE['ur_sid'])) {
        $no(401, 'Chat band ho gayi thi. Page reload karke phir shuru karo.');
    }
    ur_auth_start(); // also holds this visitor to one question at a time
    $me = $_SESSION['bunny'] ?? null;
    if (!$me) {
        $no(401, 'Chat band ho gayi thi. Page reload karke phir shuru karo.');
    }
    $text = ur_bunny_mask(ur_lead_text($in, 'text', true));
    if ($text === '' || mb_strlen($text) > UR_BUNNY_TEXT_MAX) {
        $no(422, 'Message ' . UR_BUNNY_TEXT_MAX . ' characters tak rakho.', $me['wa']);
    }
    if (count($me['chat']) >= UR_BUNNY_CHAT_MAX * 2) {
        $no(429, 'Humne kaafi baat kar li! Ab adi se WhatsApp par baat karo, wo plan final kar dega.', $me['wa']);
    }
    $b    = $cfg['bunny'];
    $stop = ur_bunny_take($cfg, ['p' . $me['phone'] => $b['person_per_day'], 'i' . $ip => $b['address_per_day']], $now);
    if ($stop !== null) {
        $no(429, $stop === 'you' ? 'Aaj ke liye itna hi. Kal phir baat karte hain, ya abhi WhatsApp karo.' : 'Aaj bahut log baat kar rahe hain. WhatsApp par message karo, adi jawab dega.', $me['wa']);
    }

    $pdo   = ur_stays_db();
    $stays = [];
    try {
        $stays = $pdo ? ur_stays_public($pdo, ur_stays_now()) : [];
    } catch (Throwable $e) {
        ur_lead_log('bunny stays', $e); // trips and files still work
    }
    $data    = ur_bunny_data($stays);
    $history = array_slice($me['chat'], -16); // whole question-and-answer pairs
    $history[] = ['user', $text];
    $raw = ur_bunny_ask($cfg, $data, $me['trip'], $history);
    if (!$raw) {
        $no(503, 'Network thoda slow hai, jawab nahi aaya. Ek baar phir bhejo.', $me['wa']);
    }
    $said   = str_replace('–', 'k ₹', $me['trip']['budget']) . ' ' . $text . ' ' . implode(' ', array_map(fn($m) => $m[0] === 'user' ? $m[1] : '', $me['chat']));
    $answer = ur_bunny_guard($raw, $data, $said, array_column($stays, 'slug'), array_column(ur_packages(), 'slug'));
    $_SESSION['bunny']['chat'][] = ['user', $text];
    $_SESSION['bunny']['chat'][] = ['assistant', $answer['reply'], $answer['emote']];
    $json(200, [
        'ok' => true, 'reply' => $answer['reply'], 'emote' => $answer['emote'], 'quick' => $answer['quick'],
        'cards' => ur_bunny_cards($answer, $stays, $me['trip']['pax']), 'wa_url' => $answer['handoff'] ? ur_wa($me['wa']) : '',
    ]);
} catch (Throwable $e) {
    ur_lead_log('bunny', $e);
    if (!headers_sent()) {
        $no(503, 'Kuch gadbad ho gayi. WhatsApp par message karo.');
    }
}
