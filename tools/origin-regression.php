<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/security.php';

$app = 'http://localhost/WEBServicesPJ/public';
$tunnel = 'https://somehow-joy-downloading-lakes.trycloudflare.com';
if (in_array('--configured', $argv, true)) {
    foreach (['http://localhost', $tunnel] as $origin) {
        $_SERVER['HTTP_ORIGIN'] = $origin;
        require_same_origin();
    }
    echo "Both configured portal origins passed the guard.\n";
}
$cases = [
    ['http://localhost', $app, '', true],
    ['http://LOCALHOST:80', $app, '', true],
    [$tunnel, $app, $tunnel, true],
    [$tunnel . ':443', $app, $tunnel, true],
    [$tunnel, $app, '', false],
    ['https://another.trycloudflare.com', $app, $tunnel, false],
    ['https://evil.test', $app, $tunnel, false],
    [$tunnel . '.evil.test', $app, $tunnel, false],
    ['http://somehow-joy-downloading-lakes.trycloudflare.com', $app, $tunnel, false],
    ['http://localhost:8080', $app, '', false],
    ['null', $app, $tunnel, false],
    ['http://localhost/path', $app, '', false],
    ['http://localhost?x=1', $app, '', false],
    ['http://localhost#x', $app, '', false],
    ['https://evil.test@localhost', $app, '', false],
    ['https://example.test', 'https://example.test/site/', '', true],
];
foreach ($cases as [$origin, $base, $extra, $expected]) {
    if (origin_is_allowed($origin, $base, $extra) !== $expected) {
        fwrite(STDERR, "Failed origin case: $origin\n"); exit(1);
    }
}
putenv('APP_URL=' . $app);
putenv('APP_ALLOWED_ORIGINS=' . $tunnel);
foreach (['http://localhost', $tunnel] as $origin) {
    $_SERVER['HTTP_ORIGIN'] = $origin;
    require_same_origin();
}
echo count($cases) . " origin assertions and two authorized guard calls passed.\n";
