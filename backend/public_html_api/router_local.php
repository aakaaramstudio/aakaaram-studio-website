<?php
declare(strict_types=1);

// Local development & verification router for `php -S 127.0.0.1:8080`
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if (str_starts_with($uriPath, '/api/seo/sitemap.php') || $uriPath === '/sitemap.xml') {
    require __DIR__ . '/seo/sitemap.php';
    exit;
}

if (str_starts_with($uriPath, '/api')) {
    require __DIR__ . '/index.php';
    exit;
}

// Serve built frontend static files if testing combined preview on 8080
$distDir = dirname(__DIR__, 2) . '/frontend/dist';
$candidate = realpath($distDir . $uriPath);
if ($candidate && str_starts_with($candidate, realpath($distDir)) && is_file($candidate)) {
    $ext = strtolower(pathinfo($candidate, PATHINFO_EXTENSION));
    $mimes = [
        'html' => 'text/html; charset=utf-8',
        'js' => 'application/javascript; charset=utf-8',
        'css' => 'text/css; charset=utf-8',
        'svg' => 'image/svg+xml',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
        'txt' => 'text/plain; charset=utf-8',
        'json' => 'application/json',
    ];
    header('Content-Type: ' . ($mimes[$ext] ?? 'application/octet-stream'));
    readfile($candidate);
    exit;
}

$indexFile = $distDir . '/index.html';
if (is_file($indexFile)) {
    header('Content-Type: text/html; charset=utf-8');
    readfile($indexFile);
    exit;
}

http_response_code(404);
echo 'Frontend dist not built yet.';
