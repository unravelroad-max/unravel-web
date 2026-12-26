<?php
/* POST /api/lead.php: the one enquiry endpoint (TRD section 6; PLAN section 5).

   Body: application/json, or a plain form post. Fields:
     type (quote | custom | waitlist), package_slug, name, whatsapp, consent=1,
     travel_month (YYYY-MM) or date_from / date_to (YYYY-MM-DD), pax, hub, budget_band, stay_category, note,
     waitlist only: preferred_month (feb | mar | apr | later), party (couple | group),
     custom only:   destination_idea, vibe (one value, a comma list, or an array),
     utm_source, utm_medium, utm_campaign, referrer, landing_path,
     hp_website (must stay empty: a form that fills it is answered like a saved one, kept as spam
     and not emailed), form_ts + form_sig (from ur_form_token()).
   A quote with no package_slug is saved as a custom request.

   Answers to a JSON request, or to one that sends "Accept: application/json":
     200 {"ok":true,"lead_ref":"UR-2701-0042","wa_url":"https://wa.me/..."}
     422 {"ok":false,"errors":{"whatsapp":"Enter a 10-digit Indian mobile number"}}
         errors.form is a message about the whole form. When the page was open for over 2 hours
         the body also carries a fresh "form_ts" and "form_sig": put them in the hidden fields and
         the visitor can send again. A missing or forged token gets no fresh one: reload the page.
     429 {"ok":false,"error":"Too many attempts. Message us on WhatsApp instead.","wa_url":"..."}
     403 (sent from another site) and 503 (nothing could be saved): the same shape as 429.

   Answers to a plain form post (no JavaScript): always "303 See Other".
     Saved:     Location: /thank-you/?ref=UR-2701-0042
     Not saved: Location: {the page the form was on}?form=err
     The details (errors, what was typed, the WhatsApp link) are in the ur_flash cookie: the page
     reads them with ur_form_flash() from private_lib/formtoken.php.

   GET /api/lead.php?health=1 answers 200 when a lead can be saved somewhere, else 503, and names
   the mail transport in use ("smtp", "mail" or "file"). */
declare(strict_types=1);

require dirname(__DIR__, 2) . '/private_lib/leads.php';

ini_set('display_errors', '0');
date_default_timezone_set('Asia/Kolkata');
// A PHP warning can quote the value it choked on, and the values here are personal: log the place only.
set_error_handler(function (int $no, string $message, string $file, int $line): bool {
    if (error_reporting() & $no) {
        error_log(sprintf('ur-lead: php error %d at %s:%d', $no, basename($file), $line));
    }
    return true;
});
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

$json = function (int $status, array $body): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
    exit;
};

$cfg       = ur_config();
$now       = time();
$at        = date('Y-m-d H:i:s', $now);
$method    = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$isJson    = str_starts_with(strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? '')), 'application/json');
$wantsJson = $isJson || str_contains(strtolower((string) ($_SERVER['HTTP_ACCEPT'] ?? '')), 'application/json');
$waDefault = ur_lead_wa_url(defined('UR_WA_DEFAULT') ? UR_WA_DEFAULT : "Hi Unraveled Road, I'd like to plan a trip.");
$sorry     = "We couldn't save your request. Message us on WhatsApp and we'll take it from there.";
$in        = [];

if ($method === 'GET' && isset($_GET['health'])) {
    try {
        $pdo = ur_db($cfg);
        $db  = $pdo ? 'up' : 'off';
        $pdo?->query('SELECT 1 FROM leads LIMIT 1'); // connected is not enough: the tables must be there
    } catch (Throwable $e) {
        $db = 'down';
    }
    $dir  = ur_lead_dir();
    $file = ur_lead_csv_file();
    $csv  = is_file($file) ? is_writable($file) : is_dir($dir) && is_writable($dir);
    $json($db === 'up' || $csv ? 200 : 503, ['ok' => $db === 'up' || $csv, 'db' => $db, 'csv' => $csv ? 'writable' : 'not writable', 'mail' => ur_mail_transport($cfg)]);
}
if ($method !== 'POST') {
    header('Allow: POST');
    $json(405, ['ok' => false, 'error' => 'Send this form with POST.']);
}

/* Not saved. JSON for a script; for a plain form post, back to the page with the details in the flash cookie. */
$fail = function (int $status, array $body) use (&$in, $cfg, $wantsJson, $waDefault, $json): never {
    if ($wantsJson) {
        $json($status, ['ok' => false] + $body);
    }
    ur_form_flash_put(['ok' => false] + $body + ['errors' => [], 'error' => null, 'wa_url' => $waDefault, 'old' => ur_lead_old($in)]);
    header('Location: ' . ur_lead_back_path($cfg, $_SERVER), true, 303);
    exit;
};

try {
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) <= 16384) {
        $in = $isJson ? json_decode((string) file_get_contents('php://input', false, null, 0, 16385), true) : $_POST;
    }
    if (!is_array($in) || !$in) {
        $in = [];
        $fail(422, ['errors' => ['form' => "We couldn't read the form. Reload the page and try again."]]);
    }

    if (!ur_lead_same_origin($cfg, $_SERVER)) {
        $fail(403, ['error' => 'This form can only be sent from unraveledroad.com. Message us on WhatsApp instead.', 'wa_url' => $waDefault]);
    }

    // 1. Honeypot. A script that fills it is told all went well. So is a real person whose browser
    //    filled it for them, which is why the form is still kept (as spam, with no email).
    if (!empty($in['hp_website'])) {
        try {
            $ipHash = ur_lead_ip_hash($cfg, $_SERVER);
            if (empty(ur_lead_rate($ipHash, 'honeypot', $now)['limited'])) {
                ur_lead_store_spam($cfg, $in, $ipHash, $now);
            }
        } catch (Throwable $e) {
            ur_lead_log('honeypot', $e);
        }
        $ref = 'UR-' . date('ym', $now) . '-0000';
        if ($wantsJson) {
            $json(200, ['ok' => true, 'lead_ref' => $ref, 'wa_url' => $waDefault]);
        }
        header('Location: /thank-you/?ref=' . $ref, true, 303);
        exit;
    }

    // 2. The signed render time: under 3 seconds is a script, over 2 hours is a page left open.
    $problem = ur_form_token_problem($in['form_ts'] ?? null, $in['form_sig'] ?? null, $now);
    if ($problem === 'young') {
        $fail(422, ['errors' => ['form' => 'That was quick. Wait a moment, then send it again.']]);
    } elseif ($problem !== null && $problem !== 'old') {
        // Missing or not ours: no fresh token for whoever asks. A real page gets one by reloading.
        $fail(422, ['errors' => ['form' => "We couldn't read the form. Reload the page and try again."]]);
    } elseif ($problem === 'old') {
        $fresh = ur_form_token($now);
        $fail(422, [
            'errors'  => ['form' => 'This form expired while the page was open. Wait a moment, then send it again.'],
            'form_ts' => $fresh['ts'], 'form_sig' => $fresh['sig'],
        ]);
    }

    // 3. Rate limit: 5 sends per address in 10 minutes. The same form again within 10 seconds is a double tap.
    $ipHash = ur_lead_ip_hash($cfg, $_SERVER);
    $key    = hash_hmac('sha256', (string) json_encode(array_diff_key($in, ['form_ts' => 1, 'form_sig' => 1]), JSON_INVALID_UTF8_SUBSTITUTE), ur_secret());
    $rate   = ur_lead_rate($ipHash, $key, $now);
    if (!empty($rate['limited'])) {
        $fail(429, ['error' => 'Too many attempts. Message us on WhatsApp instead.', 'wa_url' => $waDefault]);
    }

    // 4. Validate.
    $catalog = ur_lead_catalog();
    $checked = ur_lead_validate($in, $catalog, $now);
    if ($checked['errors']) {
        $fail(422, ['errors' => $checked['errors']]);
    }
    $lead  = $checked['lead'] + ['consent_at' => $at, 'consent_version' => (string) $cfg['consent_version'], 'ip_hash' => $ipHash];
    $extra = $checked['extra'];
    $trip  = (string) ($catalog[$lead['package_slug'] ?? ''] ?? $lead['package_slug']);

    // 5-7. Save (the same number and trip within 24 hours updates the earlier lead), then email.
    if (isset($rate['replay'])) {
        $ref = $rate['replay'];
    } else {
        $saved = ur_lead_store($cfg, $lead, $at);
        $ref   = $saved['ref'];
        [$subject, $body] = ur_mail_lead_text($lead, $extra, $ref, $saved['updated'], $saved['store'], $trip);
        $mailed = ur_mail_send($cfg, $subject, $body);
        if ($saved['store'] === null && !$mailed) {
            // Never pretend: nothing holds this lead. Hand the visitor a WhatsApp message with all of it.
            $fail(503, ['error' => $sorry, 'wa_url' => ur_lead_wa_url(ur_lead_wa_text($lead, $extra, '', $trip))]);
        }
        if (!$mailed || $saved['store'] === null) {
            error_log('ur-lead: ' . $ref . ($mailed ? ' is held by the email only' : ' saved, but the email was not sent'));
        }
        ur_lead_rate_saved($ipHash, $key, $ref, $now);
    }

    // 8. Answer.
    $waUrl = ur_lead_wa_url(ur_lead_wa_text($lead, $extra, $ref, $trip));
    if ($wantsJson) {
        $json(200, ['ok' => true, 'lead_ref' => $ref, 'wa_url' => $waUrl]);
    }
    ur_form_flash_put(['ok' => true, 'lead_ref' => $ref, 'wa_url' => $waUrl, 'name' => $lead['name'], 'type' => $lead['type']]);
    header('Location: /thank-you/?ref=' . rawurlencode($ref), true, 303);
} catch (Throwable $e) {
    // No raw 500. Whatever broke, the visitor gets the WhatsApp way out.
    ur_lead_log('endpoint', $e);
    if (!headers_sent()) {
        if ($wantsJson) {
            $json(503, ['ok' => false, 'error' => $sorry, 'wa_url' => $waDefault]);
        }
        try {
            ur_form_flash_put(['ok' => false, 'errors' => [], 'error' => $sorry, 'wa_url' => $waDefault, 'old' => ur_lead_old($in)]);
        } catch (Throwable) {
        }
        header('Location: /?form=err', true, 303);
    }
}
