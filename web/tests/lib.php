<?php
/* Helpers for run.php: assertions, throwaway site folders, a local PHP server, HTTP requests. */
declare(strict_types=1);

const WEB = __DIR__ . '/..';

$GLOBALS['ur_test'] = ['pass' => 0, 'fail' => [], 'tmp' => [], 'group' => '', 'locations' => [], 'procs' => []];

// Whatever happens, leave no server running and no folder behind.
register_shutdown_function(function (): void {
    foreach ($GLOBALS['ur_test']['procs'] as $proc) {
        if (is_resource($proc)) {
            proc_terminate($proc);
            proc_close($proc);
        }
    }
    foreach ($GLOBALS['ur_test']['tmp'] as $dir) {
        rrmdir($dir);
    }
});

function group(string $name): void
{
    $GLOBALS['ur_test']['group'] = $name;
    echo "\n$name\n";
}

function ok(bool $cond, string $what, mixed $got = null): void
{
    if ($cond) {
        $GLOBALS['ur_test']['pass']++;
        echo "  ok    $what\n";
        return;
    }
    $GLOBALS['ur_test']['fail'][] = $GLOBALS['ur_test']['group'] . ': ' . $what;
    echo "  FAIL  $what" . ($got === null ? '' : "\n        got: " . (is_string($got) ? $got : json_encode($got, JSON_UNESCAPED_UNICODE))) . "\n";
}

function same(mixed $want, mixed $got, string $what): void
{
    ok($want === $got, $what, $want === $got ? null : ['want' => $want, 'got' => $got]);
}

/** A throwaway site folder (config, catalogue, leads) and make it the current one. $config null = no config.php. */
function new_root(?array $config, bool $leadsDir = true): string
{
    $root = sys_get_temp_dir() . '/ur-test-' . bin2hex(random_bytes(5));
    mkdir($root . '/private_config', 0700, true);
    mkdir($root . '/private_data', 0700, true);
    if ($leadsDir) {
        mkdir($root . '/private_leads', 0700, true);
    } else {
        touch($root . '/private_leads'); // a file where the folder should be: nothing can be written there
    }
    if ($config !== null) {
        file_put_contents($root . '/private_config/config.php', '<?php return ' . var_export($config, true) . ';');
    }
    file_put_contents($root . '/private_data/packages.json', json_encode([
        ['slug' => 'goa-couple-getaway', 'title' => 'Goa Couple Getaway', 'status' => 'enquiry_only'],
        ['slug' => 'jaisalmer-desert-camp', 'title' => 'Jaisalmer Desert Camp', 'status' => 'enquiry_only'],
        ['slug' => 'meghalaya', 'title' => 'Meghalaya', 'status' => 'waitlist'],
    ]));
    $GLOBALS['ur_test']['tmp'][] = $root;
    use_root($root);
    return $root;
}

function use_root(string $root): void
{
    putenv('UR_TEST_ROOT=' . $root);
    ini_set('error_log', $root . '/php-error.log');
}

function rrmdir(string $dir): void
{
    if (is_dir($dir) && !is_link($dir)) {
        foreach (array_diff(scandir($dir), ['.', '..']) as $f) {
            rrmdir("$dir/$f");
        }
        rmdir($dir);
    } elseif (file_exists($dir)) {
        unlink($dir);
    }
}

function free_port(): int
{
    $s = stream_socket_server('tcp://127.0.0.1:0');
    $port = (int) substr(strrchr(stream_socket_get_name($s, false), ':'), 1);
    fclose($s);
    return $port;
}

function wait_port(int $port): bool
{
    for ($i = 0; $i < 100; $i++) {
        if ($c = @fsockopen('127.0.0.1', $port, $e, $m, 0.2)) {
            fclose($c);
            return true;
        }
        usleep(50000);
    }
    return false;
}

/** Start `php -S` on public_html for the site folder $root (on a free port unless one is given). mail() is pointed at a file: nothing is sent. */
function start_server(string $root, int $port = 0): array
{
    $port = $port ?: free_port();
    $log  = fopen($root . '/server.log', 'a');
    $proc = proc_open([
        PHP_BINARY,
        '-d', 'error_log=' . $root . '/php-error.log', '-d', 'log_errors=1', '-d', 'display_errors=0',
        '-d', 'sendmail_path=/bin/sh -c "cat >> ' . $root . '/sendmail.out"',
        '-S', '127.0.0.1:' . $port, '-t', WEB . '/public_html',
    ], [0 => ['file', '/dev/null', 'r'], 1 => $log, 2 => $log], $pipes, WEB, ['UR_TEST_ROOT' => $root, 'PATH' => (string) getenv('PATH')]);
    if (!wait_port($port)) {
        exit("could not start the test server\n");
    }
    $GLOBALS['ur_test']['procs'][] = $proc;
    return ['proc' => $proc, 'base' => 'http://127.0.0.1:' . $port, 'root' => $root];
}

function stop_server(array $server): void
{
    proc_terminate($server['proc']);
    proc_close($server['proc']);
}

/**
 * One request. $opts: json => array (JSON body), form => array (form post), raw => string, type => content type,
 * headers => ['Name: value'], origin => false to send none.
 * @return array{status:int, headers:array<string,string>, body:string, json:?array}
 */
function http(array $server, string $method, string $path, array $opts = []): array
{
    $headers = $opts['headers'] ?? [];
    if (($opts['origin'] ?? true) !== false) {
        $headers[] = 'Origin: ' . (is_string($opts['origin'] ?? null) ? $opts['origin'] : $server['base']);
    }
    $body = null;
    if (isset($opts['json'])) {
        $body = json_encode($opts['json']);
        $headers[] = 'Content-Type: application/json';
    } elseif (isset($opts['form'])) {
        $body = http_build_query($opts['form']);
        $headers[] = 'Content-Type: application/x-www-form-urlencoded';
    } elseif (isset($opts['raw'])) {
        $body = $opts['raw'];
        $headers[] = 'Content-Type: ' . ($opts['type'] ?? 'application/json');
    }
    $got = [];
    $ch  = curl_init($server['base'] . $path);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_HEADERFUNCTION => function ($ch, string $line) use (&$got): int {
            if (str_contains($line, ':')) {
                [$k, $v] = explode(':', $line, 2);
                $k = strtolower(trim($k));
                // a header sent twice reads as one comma-joined list (cookies apart: the last one counts)
                $got[$k] = isset($got[$k]) && $k !== 'set-cookie' ? $got[$k] . ', ' . trim($v) : trim($v);
            }
            return strlen($line);
        },
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }
    $text   = (string) curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $GLOBALS['ur_test']['locations'][] = $got['location'] ?? '';
    return ['status' => $status, 'headers' => $got, 'body' => $text, 'json' => json_decode($text, true)];
}

/** Forget this address's earlier sends, so one test does not trip the rate limit for the next. */
function reset_rate(string $root): void
{
    @unlink($root . '/private_leads/ratelimit.json');
}

/** Data rows of leads.csv as arrays keyed by column name. */
function csv_rows(string $root): array
{
    $rows = [];
    $fh = @fopen($root . '/private_leads/leads.csv', 'r');
    while ($fh && ($r = fgetcsv($fh, null, ',', '"', '')) !== false) {
        if (count($r) === count(UR_CSV_COLUMNS) && $r[0] !== 'lead_ref') {
            $rows[] = array_combine(UR_CSV_COLUMNS, $r);
        }
    }
    return $rows;
}

function outbox(string $root): array
{
    return array_map('file_get_contents', glob($root . '/private_leads/outbox/*.eml') ?: []);
}

/** Every file under $dir, except those whose path contains one of $skip. */
function files_under(string $dir, array $skip): array
{
    $out = [];
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)) as $f) {
        $path = (string) $f;
        if ($f->isFile() && !array_filter($skip, fn($s) => str_contains($path, $s))) {
            $out[] = $path;
        }
    }
    return $out;
}

/** The text of a message caught from PHP mail(): the part after the headers, decoded. */
function mail_body(string $raw): string
{
    return (string) base64_decode(preg_split('/\r?\n\r?\n/', $raw, 2)[1] ?? '');
}

function finish(): never
{
    $fail = $GLOBALS['ur_test']['fail'];
    echo "\n" . str_repeat('-', 60) . "\n" . $GLOBALS['ur_test']['pass'] . ' passed, ' . count($fail) . " failed\n";
    foreach ($fail as $f) {
        echo "FAILED  $f\n";
    }
    exit($fail ? 1 : 0);
}
