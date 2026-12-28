<?php
declare(strict_types=1);

$configPath = getenv('AAKAARAM_CONFIG_PATH');
if (!is_string($configPath) || $configPath === '') {
    putenv('AAKAARAM_CONFIG_PATH=' . __DIR__ . '/secrets.e2e.php');
}

$apiDir = dirname(__DIR__, 2) . '/backend/public_html_api';
$uriPath = (string)(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

if ($uriPath === '/sitemap.xml' || $uriPath === '/api/seo/sitemap.php') {
    require $apiDir . '/seo/sitemap.php';
    exit;
}

if ($uriPath === '/api/seo/og-renderer.php') {
    require $apiDir . '/seo/og-renderer.php';
    exit;
}

if ($uriPath === '/api' || str_starts_with($uriPath, '/api/')) {
    require $apiDir . '/index.php';
    exit;
}

http_response_code(404);
header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'ok' => false,
    'error' => 'Not found on E2E PHP router.',
]);
