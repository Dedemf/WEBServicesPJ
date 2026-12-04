<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') exit(1);

foreach (explode(',', getenv('TRUSTED_PROXIES') ?: '') as $entry) {
    $entry = trim($entry);
    if ($entry === '') continue;
    $cidr = preg_match('#^([0-9.]+)/([1-9]|[12][0-9]|3[0-2])$#D', $entry, $parts)
        && filter_var($parts[1], FILTER_VALIDATE_IP, FILTER_FLAG_IPV4);
    if (!$cidr && !filter_var($entry, FILTER_VALIDATE_IP)) {
        fwrite(STDERR, "TRUSTED_PROXIES contiene un valor inválido.\n");
        exit(1);
    }
    echo "SetEnvIfExpr \"-R '$entry' && req('X-Forwarded-Proto') == 'https'\" PORTAL_TRUSTED_TLS=1\n";
}
