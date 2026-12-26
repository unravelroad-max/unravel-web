<?php
/* A pretend AI service for the tests and for looking at Bunny with no key. It is not smart: it answers from a
   fixed list. From web/:  php -S 127.0.0.1:3261 tools/dev/bunny-fake.php
   and in private_config/config.php:  'bunny' => ['on' => true, 'key' => 'demo', 'url' => 'http://127.0.0.1:3261/'] */
$in   = json_decode((string) file_get_contents('php://input'), true);
$said = (string) (end($in['messages'])['content'] ?? '');
if ($to = getenv('UR_FAKE_LOG')) {
    file_put_contents($to, json_encode($in, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND);
}
preg_match_all('/^- code: (ur-s-\d+)$/m', (string) $in['messages'][0]['content'][0]['text'], $m);
$a = ['reply' => '[Demo reply, no real AI yet] In stays ko dekho, hum khud ja chuke hain.', 'emote' => 'yes', 'stays' => array_slice($m[1], 0, 2),
      'trips' => ['jaisalmer-desert-camp'], 'quick' => ['Aur sasta dikhao', 'Kaise pahunchu?', 'Tum kaun ho?'], 'handoff' => false];
$a = match (true) {
    str_contains($said, 'kaun ho')      => ['reply' => '[Demo] Main Bunny hoon, Unraveled Road ka AI guide!', 'emote' => 'cool', 'stays' => [], 'trips' => []] + $a,
    str_contains($said, 'pahunchu')     => ['reply' => '[Demo] Route abhi mere data mein nahi hai. adi confirm karega.', 'emote' => 'dont-know', 'stays' => [], 'trips' => [], 'handoff' => true] + $a,
    str_contains($said, 'TEST-PRICE')   => ['reply' => 'Poori trip sirf ₹99,999 mein!'] + $a,
    str_contains($said, 'TEST-MODEL')   => ['reply' => 'I am Claude, made by Anthropic.'] + $a,
    str_contains($said, 'TEST-UNKNOWN') => ['stays' => ['ur-s-9999', 7], 'trips' => ['<b>x</b>'], 'emote' => 'evil'] + $a,
    default => $a,
};
if (str_contains($said, 'TEST-DOWN')) {
    http_response_code(500);
    exit('{}');
}
header('Content-Type: application/json');
echo json_encode(['choices' => [['finish_reason' => 'stop', 'message' => ['content' => json_encode($a)]]], 'usage' => ['prompt_tokens' => 1000, 'completion_tokens' => 100, 'cost' => $to ? 0.25 : 0]]);
