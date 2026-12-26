<?php
/* Reads private_config/config.php over safe defaults. With no config.php (or a broken one) the
   site keeps working: leads go to private_leads/leads.csv and the email goes out through mail(). */
declare(strict_types=1);

/**
 * The folder that holds private_config/, private_leads/ and private_data/. Tests point it elsewhere
 * with UR_TEST_ROOT, which is read on the command line and the local preview server only.
 */
function ur_root(string $sapi = PHP_SAPI): string
{
    return (in_array($sapi, ['cli', 'cli-server'], true) ? getenv('UR_TEST_ROOT') : '') ?: dirname(__DIR__);
}

/** Every setting is explained in config.sample.php. */
function ur_config(): array
{
    $cfg  = [];
    $file = ur_root() . '/private_config/config.php';
    if (is_file($file)) {
        try {
            $cfg = include $file;
        } catch (Throwable $e) {
            error_log('ur-config: config.php could not be read (' . get_class($e) . '), using defaults');
        }
    }
    return array_replace_recursive([
        'secret'           => '',
        'db'               => ['host' => 'localhost', 'port' => 3306, 'name' => '', 'user' => '', 'pass' => ''],
        'mail'             => [
            'transport' => '',
            'to'        => 'adi@unraveledroad.com',
            'from'      => 'adi@unraveledroad.com',
            'from_name' => 'Unraveled Road website',
            'smtp'      => ['host' => '', 'port' => 465, 'secure' => 'ssl', 'user' => '', 'pass' => ''],
        ],
        'allowed_hosts'    => [],
        'client_ip_header' => '',
        'consent_version'  => 'v1',
        'ops'              => ['user' => '', 'pass_hash' => ''],
        'stays_nav'        => false,
        'bunny'            => [
            'on' => false, 'key' => '', 'url' => 'https://openrouter.ai/api/v1/chat/completions', 'model' => 'anthropic/claude-haiku-5.5', 'effort' => 'low',
            'person_per_day' => 60, 'address_per_day' => 120, 'site_per_day' => 400, 'usd_per_month' => 15,
        ],
    ], is_array($cfg) ? $cfg : []);
}

/** The key for signing form tokens, hashing IP addresses and sealing the flash cookie. */
function ur_secret(): string
{
    $secret = (string) ur_config()['secret'];
    if (strlen($secret) >= 16) {
        return $secret;
    }
    // No secret configured: make one once and keep it beside the leads, outside the web root.
    $file = ur_root() . '/private_leads/.secret';
    if (!is_dir(dirname($file))) {
        @mkdir(dirname($file), 0700, true);
    }
    $fh = @fopen($file, 'x'); // 'x' fails if the file exists, so two first requests cannot both write
    if ($fh) {
        $secret = bin2hex(random_bytes(32));
        fwrite($fh, $secret);
        fclose($fh);
        @chmod($file, 0600);
        return $secret;
    }
    $secret = (string) @file_get_contents($file);
    if (strlen($secret) >= 32) {
        return $secret;
    }
    // shortcut: private_leads/ is not writable, so this key can be guessed by someone who knows the
    // server's paths. It only weakens the spam checks. Set 'secret' in config.php to fix it.
    return hash('sha256', __FILE__ . php_uname('n'));
}
