<?php
/* The one email: a new or updated lead, to the founder. Sent through SMTP when a host is set,
   otherwise through PHP mail(). The 'file' transport writes the message to private_leads/outbox/
   and sends nothing: for local work only.

   SMTP is spoken here directly (about 40 lines) instead of through PHPMailer, which the TRD names:
   there is no Composer on the host and this job is one plain-text message to one address. */
declare(strict_types=1);

/** Subject and body of the notification. */
function ur_mail_lead_text(array $lead, array $extra, string $ref, bool $updated, ?string $store, string $trip): array
{
    $when = $lead['date_from']
        ? $lead['date_from'] . ($lead['date_to'] ? ' to ' . $lead['date_to'] : '')
        : ($lead['travel_month'] ? date('M Y', strtotime($lead['travel_month'] . '-01')) : '');

    // TRD: "New lead UR-2701-0042 · Goa Couple · 2 pax · Feb · Delhi"
    $subject = implode(' · ', array_filter([
        ($updated ? 'Updated lead ' : 'New lead ') . $ref,
        $trip !== '' ? $trip : ($lead['type'] === 'custom' ? 'Custom trip' : ''),
        $lead['pax'] ? $lead['pax'] . ' pax' : ($extra['party'] ?? ''),
        $lead['travel_month'] ? date('M Y', strtotime($lead['travel_month'] . '-01')) : ($extra['preferred_month'] ?? ''),
        $lead['hub'] ? UR_LEAD_HUBS[$lead['hub']] : '',
    ]));

    $rows = [
        'Type'            => $lead['type'],
        'Trip'            => $lead['package_slug'] ? $trip . ' (' . $lead['package_slug'] . ')' : '',
        'Name'            => $lead['name'],
        'WhatsApp'        => $lead['whatsapp'],
        'When'            => $when,
        'Travellers'      => (string) ($lead['pax'] ?? ''),
        'Starting from'   => $lead['hub'] ? UR_LEAD_HUBS[$lead['hub']] : '',
        'Budget'          => $lead['budget_band'] ? UR_LEAD_BUDGETS[$lead['budget_band']] . ' per person' : '',
        'Stay'            => $lead['stay_category'] ? UR_LEAD_STAYS[$lead['stay_category']] : '',
        'Preferred month' => (string) ($extra['preferred_month'] ?? ''),
        'Party'           => (string) ($extra['party'] ?? ''),
        'Where to'        => (string) $lead['destination_idea'],
        'Kind of trip'    => implode(', ', $extra['vibe'] ?? []),
        'Note'            => (string) ($extra['note'] ?? ''),
        'Consent'         => $lead['consent_at'] . ' IST, policy ' . $lead['consent_version'],
        'utm_source'      => (string) $lead['utm_source'],
        'utm_medium'      => (string) $lead['utm_medium'],
        'utm_campaign'    => (string) $lead['utm_campaign'],
        'Referrer'        => (string) $lead['referrer'],
        'Landing page'    => (string) $lead['landing_path'],
    ];
    $body = ($updated ? "Lead $ref sent the form again. Latest answers:" : "New lead $ref") . "\n\n"
        . 'Reply on WhatsApp: https://wa.me/' . ltrim((string) $lead['whatsapp'], '+') . "\n\n";
    foreach ($rows as $label => $value) {
        if ($value !== '') {
            $body .= str_pad($label . ':', 17) . $value . "\n";
        }
    }
    $body .= "\n" . match ($store) {
        'db'    => 'Saved to: the database.',
        'csv'   => 'Saved to: private_leads/leads.csv. The database is not set up or was not reachable.',
        default => 'NOT SAVED: the database and the CSV file both failed. This email is the only copy.',
    } . "\n";
    return [$subject, $body];
}

/**
 * The transport in use: 'smtp', 'mail' or 'file'. 'file' sends nothing and says it worked, so it
 * counts only on the command line and the local preview server: on a web host it is ignored.
 */
function ur_mail_transport(array $cfg, string $sapi = PHP_SAPI): string
{
    $transport = (string) $cfg['mail']['transport'];
    if ($transport === 'file' && !in_array($sapi, ['cli', 'cli-server'], true)) {
        $transport = '';
    }
    return $transport ?: ((string) $cfg['mail']['smtp']['host'] !== '' ? 'smtp' : 'mail');
}

/** True when the message was handed over (or, for 'file', written). Never throws. */
function ur_mail_send(array $cfg, string $subject, string $body): bool
{
    $m       = $cfg['mail'];
    $m['smtp'] = array_map('strval', $m['smtp']); // a number typed without quotes in config.php is still fine
    $subject = trim(preg_replace('/[\r\n]+/', ' ', $subject));
    $headers = [
        'Date'         => date('r'),
        'From'         => mb_encode_mimeheader($m['from_name'], 'UTF-8', 'B') . ' <' . $m['from'] . '>',
        'To'           => $m['to'],
        'Subject'      => mb_encode_mimeheader($subject, 'UTF-8', 'B'),
        'Message-ID'   => '<' . bin2hex(random_bytes(12)) . '@' . substr(strrchr($m['from'], '@') ?: '@localhost', 1) . '>',
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
    ];
    $transport = ur_mail_transport($cfg);

    try {
        if ($transport === 'file') {
            $dir = ur_root() . '/private_leads/outbox';
            if (!is_dir($dir)) {
                @mkdir($dir, 0700, true);
            }
            $text = "X-Transport: file (not sent)\n";
            foreach (['Subject' => $subject] + $headers as $k => $v) {
                $text .= "$k: $v\n";
            }
            // named by the time to the microsecond, so the folder lists the messages in order
            $file = $dir . '/' . date('Ymd-His') . substr(microtime(), 1, 7) . '-' . bin2hex(random_bytes(2)) . '.eml';
            return @file_put_contents($file, $text . "\n" . $body) !== false;
        }

        $headers['Content-Transfer-Encoding'] = 'base64';
        $encoded = rtrim(chunk_split(base64_encode($body)));
        if ($transport === 'smtp') {
            $data = '';
            foreach ($headers as $k => $v) {
                $data .= "$k: $v\r\n";
            }
            if (ur_mail_smtp($m['smtp'], $m['from'], $m['to'], $data . "\r\n" . $encoded)) {
                return true;
            }
            error_log('ur-mail: SMTP failed, trying mail()');
        }
        $extra = '';
        foreach (array_diff_key($headers, ['To' => 1, 'Subject' => 1]) as $k => $v) {
            $extra .= "$k: $v\r\n";
        }
        return @mail($m['to'], $headers['Subject'], $encoded, $extra);
    } catch (Throwable $e) {
        error_log('ur-mail: ' . get_class($e) . ' at line ' . $e->getLine());
        return false;
    }
}

/**
 * One message over SMTP. $smtp: host, port, secure ('ssl' for 465, 'tls' = STARTTLS for 587,
 * 'none' for a local test server), user, pass.
 */
function ur_mail_smtp(array $smtp, string $from, string $to, string $data): bool
{
    $fp = @stream_socket_client(($smtp['secure'] === 'ssl' ? 'ssl://' : 'tcp://') . $smtp['host'] . ':' . (int) $smtp['port'], $errno, $errstr, 8);
    if (!$fp) {
        return false;
    }
    stream_set_timeout($fp, 8);
    // Send one line (or none), read the reply through its last line, compare the status code.
    $say = function (?string $line, int $expect) use ($fp): bool {
        if ($line !== null) {
            fwrite($fp, $line . "\r\n");
        }
        do {
            $reply = fgets($fp, 1024);
        } while ($reply !== false && ($reply[3] ?? '') === '-');
        return $reply !== false && (int) substr($reply, 0, 3) === $expect;
    };
    $hello = 'EHLO ' . (preg_replace('/[^A-Za-z0-9.-]/', '', (string) gethostname()) ?: 'localhost');
    $ok = $say(null, 220) && $say($hello, 250);
    if ($ok && $smtp['secure'] === 'tls') {
        $ok = $say('STARTTLS', 220) && @stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) === true && $say($hello, 250);
    }
    if ($ok && $smtp['user'] !== '') {
        $ok = $say('AUTH LOGIN', 334) && $say(base64_encode($smtp['user']), 334) && $say(base64_encode($smtp['pass']), 235);
    }
    $ok = $ok && $say("MAIL FROM:<$from>", 250) && $say("RCPT TO:<$to>", 250) && $say('DATA', 354)
        // a line that is only "." would end the message early: SMTP doubles a leading dot
        && $say(preg_replace('/^\./m', '..', $data) . "\r\n.", 250);
    $say('QUIT', 221);
    fclose($fp);
    return $ok;
}
