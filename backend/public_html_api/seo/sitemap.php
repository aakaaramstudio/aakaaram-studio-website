<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/Config.php';
require_once dirname(__DIR__) . '/core/Database.php';

header('Content-Type: application/xml; charset=utf-8');
$baseUrl = rtrim((string)Config::get('app_url', 'https://aakaaramstudio.in'), '/');

$staticRoutes = [
    ['/', '1.0', 'daily'],
    ['/shop', '0.9', 'daily'],
    ['/categories', '0.9', 'weekly'],
    ['/customized-products', '0.9', 'weekly'],
    ['/custom-request', '0.9', 'monthly'],
    ['/about', '0.7', 'monthly'],
    ['/contact', '0.7', 'monthly'],
    ['/track-order', '0.6', 'monthly'],
    ['/faqs', '0.6', 'monthly'],
    ['/shipping-policy', '0.4', 'yearly'],
    ['/return-policy', '0.4', 'yearly'],
    ['/privacy-policy', '0.4', 'yearly'],
    ['/terms', '0.4', 'yearly'],
];

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

foreach ($staticRoutes as [$path, $prio, $freq]) {
    echo "  <url>\n";
    echo '    <loc>' . htmlspecialchars($baseUrl . $path, ENT_XML1) . "</loc>\n";
    echo "    <changefreq>{$freq}</changefreq>\n";
    echo "    <priority>{$prio}</priority>\n";
    echo "  </url>\n";
}

try {
    $pdo = Database::pdo();
    $cats = $pdo->query('SELECT slug FROM categories WHERE is_active = 1')->fetchAll();
    foreach ($cats as $c) {
        echo "  <url>\n";
        echo '    <loc>' . htmlspecialchars($baseUrl . '/categories/' . $c['slug'], ENT_XML1) . "</loc>\n";
        echo "    <changefreq>weekly</changefreq>\n";
        echo "    <priority>0.8</priority>\n";
        echo "  </url>\n";
    }

    $prods = $pdo->query('SELECT slug, updated_at FROM products WHERE is_published = 1')->fetchAll();
    foreach ($prods as $p) {
        $lastmod = date('Y-m-d', strtotime((string)$p['updated_at']));
        echo "  <url>\n";
        echo '    <loc>' . htmlspecialchars($baseUrl . '/product/' . $p['slug'], ENT_XML1) . "</loc>\n";
        echo "    <lastmod>{$lastmod}</lastmod>\n";
        echo "    <changefreq>weekly</changefreq>\n";
        echo "    <priority>0.85</priority>\n";
        echo "  </url>\n";
    }
} catch (Throwable) {
    // Graceful fallback if DB not initialized
}

echo "</urlset>\n";
