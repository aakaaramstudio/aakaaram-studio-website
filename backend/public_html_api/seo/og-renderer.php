<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/Config.php';
require_once dirname(__DIR__) . '/core/Database.php';

$baseUrl = rtrim((string)Config::get('app_url', 'https://aakaaramstudio.in'), '/');
$slug = trim((string)($_GET['slug'] ?? ''));
$type = trim((string)($_GET['type'] ?? ''));
if ($type === '' && $slug !== '') {
    $type = 'product';
}

$toAbsUrl = static function (string $path) use ($baseUrl): string {
    if ($path === '') {
        return $baseUrl . '/assets/images/hero-showcase.jpg';
    }
    if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
        return $path;
    }
    return $baseUrl . '/' . ltrim($path, '/');
};

$brandName = 'Aakaaram Studio';
$title = 'Aakaaram Studio | Premium 3D Printing & Personalized Products India';
$description = 'Discover unique 3D-printed home décor, personalized gifts, artistic miniatures, and custom 3D prints crafted in Ahmedabad, India.';
$image = $toAbsUrl('/assets/images/hero-showcase.jpg');
$canonical = $baseUrl . '/';
$ogType = 'website';
$priceAmount = null;
$jsonLdBlocks = [];

$orgSchema = [
    '@context' => 'https://schema.org',
    '@type' => 'Organization',
    'name' => $brandName,
    'url' => $baseUrl,
    'logo' => $toAbsUrl('/assets/aakaaram-logo.png'),
];

try {
    $pdo = Database::pdo();

    $settingsRows = $pdo->query("SELECT setting_key, setting_value_json FROM site_settings WHERE setting_key IN ('seo', 'general')")->fetchAll();
    foreach ($settingsRows as $sRow) {
        $val = json_decode((string)$sRow['setting_value_json'], true);
        if (!is_array($val)) {
            continue;
        }
        if ($sRow['setting_key'] === 'general') {
            if (!empty($val['brand_name'])) {
                $brandName = (string)$val['brand_name'];
                $orgSchema['name'] = $brandName;
            }
            if (!empty($val['email'])) {
                $orgSchema['email'] = (string)$val['email'];
            }
            if (!empty($val['phone'])) {
                $orgSchema['telephone'] = (string)$val['phone'];
            }
            if (!empty($val['instagram_url'])) {
                $orgSchema['sameAs'] = [(string)$val['instagram_url']];
            }
        } elseif ($sRow['setting_key'] === 'seo') {
            if (!empty($val['site_title'])) {
                $title = (string)$val['site_title'];
            }
            if (!empty($val['meta_description'])) {
                $description = (string)$val['meta_description'];
            }
        }
    }

    if ($slug !== '' && $type === 'category') {
        $stmt = $pdo->prepare(
            'SELECT name, slug, description, image_url FROM categories WHERE slug = ? AND is_active = 1 LIMIT 1'
        );
        $stmt->execute([$slug]);
        if ($row = $stmt->fetch()) {
            $title = $row['name'] . ' | ' . $brandName;
            if (!empty($row['description'])) {
                $description = (string)$row['description'];
            }
            if (!empty($row['image_url'])) {
                $image = $toAbsUrl((string)$row['image_url']);
            }
            $canonical = $baseUrl . '/categories/' . rawurlencode((string)$row['slug']);
            $ogType = 'website';

            $jsonLdBlocks[] = [
                '@context' => 'https://schema.org',
                '@type' => 'CollectionPage',
                'name' => (string)$row['name'],
                'description' => $description,
                'url' => $canonical,
                'image' => $image,
                'isPartOf' => [
                    '@type' => 'WebSite',
                    'name' => $brandName,
                    'url' => $baseUrl,
                ],
            ];
        }
    } elseif ($slug !== '' && $type === 'product') {
        $stmt = $pdo->prepare(
            'SELECT p.name, p.slug, p.sku, p.short_description, p.price_inr, p.discount_price_inr, p.stock_status,
             c.name AS category_name,
             (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS img
             FROM products p
             LEFT JOIN categories c ON c.id = p.category_id
             WHERE p.slug = ? AND p.is_published = 1 LIMIT 1'
        );
        $stmt->execute([$slug]);
        if ($row = $stmt->fetch()) {
            $eff = ($row['discount_price_inr'] !== null && (float)$row['discount_price_inr'] > 0 && (float)$row['discount_price_inr'] < (float)$row['price_inr'])
                ? (float)$row['discount_price_inr']
                : (float)$row['price_inr'];
            $priceAmount = number_format($eff, 2, '.', '');
            $title = $row['name'] . ' — ₹' . number_format($eff, 0) . ' | ' . $brandName;
            $description = (string)($row['short_description'] ?: $description);
            if (!empty($row['img'])) {
                $image = $toAbsUrl((string)$row['img']);
            } else {
                $image = $toAbsUrl('/assets/images/prod-showpiece.jpg');
            }
            $canonical = $baseUrl . '/product/' . rawurlencode((string)$row['slug']);
            $ogType = 'product';

            $jsonLdBlocks[] = [
                '@context' => 'https://schema.org',
                '@type' => 'Product',
                'name' => (string)$row['name'],
                'sku' => (string)$row['sku'],
                'category' => (string)($row['category_name'] ?? ''),
                'description' => $description,
                'image' => [$image],
                'brand' => [
                    '@type' => 'Brand',
                    'name' => $brandName,
                ],
                'offers' => [
                    '@type' => 'Offer',
                    'url' => $canonical,
                    'priceCurrency' => 'INR',
                    'price' => $eff,
                    'availability' => $row['stock_status'] === 'out_of_stock'
                        ? 'https://schema.org/OutOfStock'
                        : 'https://schema.org/InStock',
                ],
            ];
        }
    }
} catch (Throwable) {
}

$jsonLdBlocks[] = $orgSchema;

header('Content-Type: text/html; charset=utf-8');
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title><?= htmlspecialchars($title) ?></title>
  <meta name="description" content="<?= htmlspecialchars($description) ?>" />
  <link rel="canonical" href="<?= htmlspecialchars($canonical) ?>" />
  <meta property="og:type" content="<?= htmlspecialchars($ogType) ?>" />
  <meta property="og:site_name" content="<?= htmlspecialchars($brandName) ?>" />
  <meta property="og:title" content="<?= htmlspecialchars($title) ?>" />
  <meta property="og:description" content="<?= htmlspecialchars($description) ?>" />
  <meta property="og:image" content="<?= htmlspecialchars($image) ?>" />
  <meta property="og:url" content="<?= htmlspecialchars($canonical) ?>" />
<?php if ($priceAmount !== null): ?>
  <meta property="product:price:amount" content="<?= htmlspecialchars($priceAmount) ?>" />
  <meta property="product:price:currency" content="INR" />
<?php endif; ?>
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="<?= htmlspecialchars($title) ?>" />
  <meta name="twitter:description" content="<?= htmlspecialchars($description) ?>" />
  <meta name="twitter:image" content="<?= htmlspecialchars($image) ?>" />
<?php foreach ($jsonLdBlocks as $block): ?>
  <script type="application/ld+json"><?= json_encode($block, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?></script>
<?php endforeach; ?>
</head>
<body>
  <h1><?= htmlspecialchars($title) ?></h1>
  <p><?= htmlspecialchars($description) ?></p>
</body>
</html>
