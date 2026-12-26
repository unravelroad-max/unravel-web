<?php
/* A pretend SMTP server for run.php. It takes one message on 127.0.0.1, writes what it heard
   to a file and passes nothing on. Usage: php fake_smtp.php <port> <file> */
[, $port, $out] = $argv;
$server = stream_socket_server("tcp://127.0.0.1:$port") or exit(1);
$heard  = '';
$inData = false;
$auth   = 0;
$done   = false;
// More than one caller may connect: the test first knocks to see that the port is open.
while (!$done && ($client = @stream_socket_accept($server, 15))) {
$say = fn(string $line) => fwrite($client, $line . "\r\n");
$say('220 fake ESMTP');
while (($line = fgets($client)) !== false) {
    $heard .= $line;
    $text = rtrim($line, "\r\n");
    $verb = strtoupper(substr($text, 0, 4));
    if ($inData) {
        if ($text === '.') {
            $inData = false;
            $say('250 queued');
        }
    } elseif ($auth > 0) {
        $say(--$auth ? '334 UGFzc3dvcmQ6' : '235 welcome');
    } elseif ($verb === 'EHLO') {
        $say('250-fake greets you'); // a two-line answer, as real servers give
        $say('250 AUTH LOGIN');
    } elseif ($verb === 'AUTH') {
        $auth = 2;
        $say('334 VXNlcm5hbWU6');
    } elseif ($verb === 'MAIL' || $verb === 'RCPT') {
        $say('250 ok');
    } elseif ($verb === 'DATA') {
        $inData = true;
        $say('354 go on');
    } elseif ($verb === 'QUIT') {
        $say('221 bye');
        $done = true;
        break;
    } else {
        $say('500 what');
    }
}
}
file_put_contents($out, $heard);
