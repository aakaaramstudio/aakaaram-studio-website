<?php
declare(strict_types=1);

final class AdminProductController
{
    public static function overview(): never
    {
        Auth::requireAdmin();
        $pdo = Database::pdo();

        $kpis = [
            'total_sales_inr' => (float)$pdo->query("SELECT COALESCE(SUM(total_inr), 0) FROM orders WHERE order_status != 'cancelled'")->fetchColumn(),
            'total_orders' => (int)$pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn(),
            'pending_orders' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE order_status IN ('order_placed', 'payment_confirmed')")->fetchColumn(),
            'orders_in_production' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE order_status IN ('processing', 'printing_in_progress', 'quality_check', 'packed')")->fetchColumn(),
            'completed_orders' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE order_status = 'delivered'")->fetchColumn(),
            'total_customers' => (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'customer'")->fetchColumn(),
            'total_products' => (int)$pdo->query('SELECT COUNT(*) FROM products')->fetchColumn(),
            'sample_products_count' => (int)$pdo->query('SELECT COUNT(*) FROM products WHERE is_sample = 1')->fetchColumn(),
            'customization_inquiries' => (int)$pdo->query('SELECT COUNT(*) FROM custom_inquiries')->fetchColumn(),
            'pending_inquiries' => (int)$pdo->query("SELECT COUNT(*) FROM custom_inquiries WHERE status IN ('pending', 'reviewing')")->fetchColumn(),
        ];

        $recentOrders = $pdo->query(
            'SELECT id, order_number, customer_name, total_inr, payment_method, payment_status, order_status, created_at
             FROM orders ORDER BY created_at DESC LIMIT 8'
        )->fetchAll();

        $recentInquiries = $pdo->query(
            'SELECT id, inquiry_number, name, material, quantity, status, quoted_amount_inr, created_at
             FROM custom_inquiries ORDER BY created_at DESC LIMIT 6'
        )->fetchAll();

        Response::ok([
            'kpis' => $kpis,
            'recent_orders' => $recentOrders,
            'recent_inquiries' => $recentInquiries,
        ]);
    }

    public static function listProducts(): never
    {
        Auth::requireAdmin();
        $pdo = Database::pdo();
        $q = trim((string)($_GET['q'] ?? ''));

        $where = '1=1';
        $params = [];
        if ($q !== '') {
            $where = '(p.name LIKE ? OR p.sku LIKE ?)';
            $params = ["%{$q}%", "%{$q}%"];
        }

        $stmt = $pdo->prepare(
            "SELECT p.*, c.name AS category_name,
             (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE {$where}
             ORDER BY p.created_at DESC, p.id DESC"
        );
        $stmt->execute($params);
        $rawRows = $stmt->fetchAll();

        $relMap = [];
        $relRows = $pdo->query('SELECT product_id, related_product_id FROM product_relations ORDER BY related_product_id ASC')->fetchAll();
        foreach ($relRows as $rr) {
            $relMap[(int)$rr['product_id']][] = (int)$rr['related_product_id'];
        }

        $products = [];
        foreach ($rawRows as $raw) {
            $item = ProductController::formatSummary($raw);
            $item['is_published'] = (int)$raw['is_published'] === 1;
            $item['related_product_ids'] = $relMap[(int)$raw['id']] ?? [];
            $products[] = $item;
        }

        Response::ok(['products' => $products]);
    }

    public static function getProduct(int $id): never
    {
        Auth::requireAdmin();
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM products WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $p = $stmt->fetch();
        if (!$p) {
            Response::error('Product not found.', 404);
        }

        $imgs = $pdo->prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC');
        $imgs->execute([$id]);

        $fields = $pdo->prepare('SELECT * FROM product_customization_fields WHERE product_id = ? ORDER BY sort_order ASC, id ASC');
        $fields->execute([$id]);
        $customFields = array_map(static function (array $f): array {
            $f['is_required'] = (int)$f['is_required'] === 1;
            $f['base_price_delta'] = (float)$f['base_price_delta'];
            $f['options'] = json_decode((string)($f['options_json'] ?? '[]'), true) ?: [];
            unset($f['options_json']);
            return $f;
        }, $fields->fetchAll());

        $tagStmt = $pdo->prepare('SELECT t.name FROM product_tags t JOIN product_tag_map m ON m.tag_id = t.id WHERE m.product_id = ?');
        $tagStmt->execute([$id]);

        $relStmt = $pdo->prepare('SELECT related_product_id FROM product_relations WHERE product_id = ? ORDER BY related_product_id ASC');
        $relStmt->execute([$id]);

        $p['discount_price_inr'] = ($p['discount_price_inr'] !== null && (float)$p['discount_price_inr'] > 0)
            ? (float)$p['discount_price_inr']
            : null;
        $p['available_colors'] = json_decode((string)($p['available_colors_json'] ?? '[]'), true) ?: [];
        $specs = json_decode((string)($p['specifications_json'] ?? '{}'), true);
        $p['specifications'] = is_array($specs) && $specs !== [] ? $specs : new stdClass();
        $p['is_customizable'] = (int)$p['is_customizable'] === 1;
        $p['is_featured'] = (int)$p['is_featured'] === 1;
        $p['is_bestseller'] = (int)$p['is_bestseller'] === 1;
        $p['is_published'] = (int)$p['is_published'] === 1;
        $p['is_sample'] = (int)$p['is_sample'] === 1;
        $p['images'] = $imgs->fetchAll();
        $p['customization_fields'] = $customFields;
        $p['tags'] = array_column($tagStmt->fetchAll(), 'name');
        $p['related_product_ids'] = array_map('intval', array_column($relStmt->fetchAll(), 'related_product_id'));

        Response::ok(['product' => $p]);
    }

    public static function saveProduct(?int $id = null): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $pdo = Database::pdo();

        $existing = null;
        if ($id !== null) {
            $existsStmt = $pdo->prepare('SELECT id, specifications_json, available_colors_json, shipping_info FROM products WHERE id = ? LIMIT 1');
            $existsStmt->execute([$id]);
            $existing = $existsStmt->fetch();
            if (!$existing) {
                Response::error('Product not found.', 404);
            }
        }

        $name = trim((string)($body['name'] ?? ''));
        $sku = strtoupper(trim((string)($body['sku'] ?? '')));
        $categoryId = (int)($body['category_id'] ?? 0);
        $price = (float)($body['price_inr'] ?? 0);
        $discountPrice = null;
        if (isset($body['discount_price_inr']) && $body['discount_price_inr'] !== '' && $body['discount_price_inr'] !== null) {
            $rawDiscount = (float)$body['discount_price_inr'];
            if ($rawDiscount < 0) {
                Response::error('Discount price cannot be negative.', 422);
            }
            if ($rawDiscount > 0) {
                if ($rawDiscount >= $price) {
                    Response::error('Discount price must be less than the regular price.', 422);
                }
                $discountPrice = $rawDiscount;
            }
        }
        $description = trim((string)($body['description'] ?? ''));

        if ($name === '' || $sku === '' || $categoryId <= 0 || $price <= 0 || $description === '') {
            Response::error('Product name, SKU, category, price, and description are required.', 422);
        }

        $rawSlug = trim((string)($body['slug'] ?? ''));
        $slug = self::slugify($rawSlug !== '' ? $rawSlug : $name);
        $shortDesc = trim((string)($body['short_description'] ?? ''));
        $dimensions = trim((string)($body['dimensions'] ?? ''));
        $weight = isset($body['weight_grams']) && $body['weight_grams'] !== '' ? (int)$body['weight_grams'] : null;
        $material = trim((string)($body['material'] ?? 'PLA+')) ?: 'PLA+';
        $mfgDays = trim((string)($body['manufacturing_days'] ?? '3-5 business days')) ?: '3-5 business days';
        $stockQty = max(0, (int)($body['stock_qty'] ?? 10));
        $stockStatus = in_array($body['stock_status'] ?? '', ['in_stock', 'made_to_order', 'out_of_stock'], true)
            ? (string)$body['stock_status']
            : 'made_to_order';
        if ($existing !== null && !array_key_exists('shipping_info', $body)) {
            $shippingInfo = (string)($existing['shipping_info'] ?? 'Pan-India insured shipping in 4-7 days');
        } else {
            $shippingInfo = trim((string)($body['shipping_info'] ?? 'Pan-India insured shipping in 4-7 days'));
        }

        $isCustomizable = !empty($body['is_customizable']) ? 1 : 0;
        $isFeatured = !empty($body['is_featured']) ? 1 : 0;
        $isBestseller = !empty($body['is_bestseller']) ? 1 : 0;
        $isPublished = !isset($body['is_published']) || !empty($body['is_published']) ? 1 : 0;
        $isSample = !empty($body['is_sample']) ? 1 : 0;

        if ($existing !== null && !array_key_exists('available_colors', $body)) {
            $colorsJson = (string)($existing['available_colors_json'] ?? '[]');
        } else {
            $colorsJson = json_encode(is_array($body['available_colors'] ?? null) ? array_values($body['available_colors']) : [], JSON_UNESCAPED_UNICODE);
        }
        if ($existing !== null && !array_key_exists('specifications', $body)) {
            $specsJson = ((string)($existing['specifications_json'] ?? '')) ?: '{}';
        } else {
            $rawSpecs = $body['specifications'] ?? null;
            $specsJson = json_encode(is_array($rawSpecs) && $rawSpecs !== [] ? $rawSpecs : new stdClass(), JSON_UNESCAPED_UNICODE);
        }

        $pdo->beginTransaction();
        try {
            if ($id !== null) {
                $stmt = $pdo->prepare(
                    'UPDATE products SET
                        category_id = ?, sku = ?, name = ?, slug = ?, short_description = ?, description = ?,
                        specifications_json = ?, price_inr = ?, discount_price_inr = ?, dimensions = ?, weight_grams = ?,
                        available_colors_json = ?, material = ?, manufacturing_days = ?, stock_qty = ?, stock_status = ?,
                        shipping_info = ?, is_customizable = ?, is_featured = ?, is_bestseller = ?, is_published = ?, is_sample = ?
                     WHERE id = ?'
                );
                $stmt->execute([
                    $categoryId, $sku, $name, $slug, $shortDesc, $description,
                    $specsJson, $price, $discountPrice, $dimensions, $weight,
                    $colorsJson, $material, $mfgDays, $stockQty, $stockStatus,
                    $shippingInfo, $isCustomizable, $isFeatured, $isBestseller, $isPublished, $isSample,
                    $id,
                ]);
                $productId = $id;
            } else {
                $stmt = $pdo->prepare(
                    'INSERT INTO products (
                        category_id, sku, name, slug, short_description, description,
                        specifications_json, price_inr, discount_price_inr, dimensions, weight_grams,
                        available_colors_json, material, manufacturing_days, stock_qty, stock_status,
                        shipping_info, is_customizable, is_featured, is_bestseller, is_published, is_sample
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $stmt->execute([
                    $categoryId, $sku, $name, $slug, $shortDesc, $description,
                    $specsJson, $price, $discountPrice, $dimensions, $weight,
                    $colorsJson, $material, $mfgDays, $stockQty, $stockStatus,
                    $shippingInfo, $isCustomizable, $isFeatured, $isBestseller, $isPublished, $isSample,
                ]);
                $productId = (int)$pdo->lastInsertId();
            }

            // Replace images (enforce at most one is_primary = 1)
            if (is_array($body['images'] ?? null)) {
                $pdo->prepare('DELETE FROM product_images WHERE product_id = ?')->execute([$productId]);
                $cleanImages = [];
                foreach ($body['images'] as $img) {
                    $url = is_array($img) ? trim((string)($img['image_url'] ?? '')) : trim((string)$img);
                    if ($url === '') {
                        continue;
                    }
                    $alt = is_array($img) ? (trim((string)($img['alt_text'] ?? '')) ?: $name) : $name;
                    $cleanImages[] = [
                        'url' => $url,
                        'alt' => $alt,
                        'is_primary' => is_array($img) && !empty($img['is_primary']),
                    ];
                }
                if ($cleanImages !== []) {
                    $primaryIdx = null;
                    foreach ($cleanImages as $i => $ci) {
                        if ($ci['is_primary']) {
                            $primaryIdx = $i;
                            break;
                        }
                    }
                    if ($primaryIdx === null) {
                        $primaryIdx = 0;
                    }
                    $imgIns = $pdo->prepare('INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary) VALUES (?, ?, ?, ?, ?)');
                    foreach ($cleanImages as $i => $ci) {
                        $imgIns->execute([$productId, $ci['url'], $ci['alt'], $i + 1, $i === $primaryIdx ? 1 : 0]);
                    }
                }
            }

            // Replace customization fields
            if (is_array($body['customization_fields'] ?? null)) {
                $pdo->prepare('DELETE FROM product_customization_fields WHERE product_id = ?')->execute([$productId]);
                $cfIns = $pdo->prepare(
                    'INSERT INTO product_customization_fields (
                        product_id, field_key, label, field_type, is_required, placeholder, help_text,
                        options_json, base_price_delta, max_length, sort_order
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $allowedTypes = ['text', 'select', 'color', 'radio', 'size', 'multiselect', 'image_upload', 'file_upload', 'textarea'];
                foreach ($body['customization_fields'] as $idx => $f) {
                    if (!is_array($f) || empty($f['label'])) continue;
                    $type = in_array($f['field_type'] ?? '', $allowedTypes, true) ? (string)$f['field_type'] : 'text';
                    $rawFkey = trim((string)($f['field_key'] ?? ''));
                    $fkey = preg_replace('/[^a-z0-9_]/', '_', strtolower($rawFkey !== '' ? $rawFkey : (string)$f['label'])) ?? '';
                    $fkey = trim(preg_replace('/_+/', '_', $fkey) ?? '', '_') ?: ('field_' . ($idx + 1));
                    $cfIns->execute([
                        $productId,
                        $fkey,
                        trim((string)$f['label']),
                        $type,
                        !empty($f['is_required']) ? 1 : 0,
                        trim((string)($f['placeholder'] ?? '')) ?: null,
                        trim((string)($f['help_text'] ?? '')) ?: null,
                        json_encode(is_array($f['options'] ?? null) ? $f['options'] : [], JSON_UNESCAPED_UNICODE),
                        (float)($f['base_price_delta'] ?? 0),
                        !empty($f['max_length']) ? (int)$f['max_length'] : null,
                        $idx + 1,
                    ]);
                }
            }

            // Tags
            if (is_array($body['tags'] ?? null)) {
                $pdo->prepare('DELETE FROM product_tag_map WHERE product_id = ?')->execute([$productId]);
                foreach ($body['tags'] as $tName) {
                    $cleanTag = trim((string)$tName);
                    if ($cleanTag === '') continue;
                    $tSlug = self::slugify($cleanTag);
                    $pdo->prepare('INSERT IGNORE INTO product_tags (name, slug) VALUES (?, ?)')->execute([$cleanTag, $tSlug]);
                    $tidStmt = $pdo->prepare('SELECT id FROM product_tags WHERE slug = ? LIMIT 1');
                    $tidStmt->execute([$tSlug]);
                    $tid = (int)$tidStmt->fetchColumn();
                    if ($tid > 0) {
                        $pdo->prepare('INSERT IGNORE INTO product_tag_map (product_id, tag_id) VALUES (?, ?)')->execute([$productId, $tid]);
                    }
                }
            }

            // Related products
            if (array_key_exists('related_product_ids', $body) && is_array($body['related_product_ids'])) {
                $pdo->prepare('DELETE FROM product_relations WHERE product_id = ?')->execute([$productId]);
                $relIds = array_values(array_unique(array_filter(
                    array_map('intval', $body['related_product_ids']),
                    static fn(int $rid): bool => $rid > 0 && $rid !== $productId
                )));
                if ($relIds !== []) {
                    $placeholders = implode(',', array_fill(0, count($relIds), '?'));
                    $chkStmt = $pdo->prepare("SELECT id FROM products WHERE id IN ({$placeholders})");
                    $chkStmt->execute($relIds);
                    $validIds = array_map('intval', array_column($chkStmt->fetchAll(), 'id'));
                    $relIns = $pdo->prepare('INSERT IGNORE INTO product_relations (product_id, related_product_id) VALUES (?, ?)');
                    foreach ($validIds as $rid) {
                        $relIns->execute([$productId, $rid]);
                    }
                }
            }

            $pdo->commit();
        } catch (PDOException $e) {
            $pdo->rollBack();
            if ($e->getCode() === '23000') {
                Response::error('SKU or URL slug already exists. Please use a unique SKU and slug.', 409);
            }
            Response::error('Database error saving product.', 500);
        }

        Response::ok(['id' => $productId, 'slug' => $slug], $id === null ? 201 : 200);
    }

    public static function deleteProduct(int $id): never
    {
        Auth::requireAdmin();
        $stmt = Database::pdo()->prepare('DELETE FROM products WHERE id = ?');
        $stmt->execute([$id]);
        Response::ok(['deleted' => $stmt->rowCount() > 0]);
    }

    public static function deleteSampleProducts(): never
    {
        Auth::requireAdmin();
        $stmt = Database::pdo()->prepare('DELETE FROM products WHERE is_sample = 1');
        $stmt->execute();
        Response::ok(['deleted_count' => $stmt->rowCount()]);
    }

    private static function slugify(string $text): string
    {
        $slug = strtolower(trim($text));
        $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? '';
        return trim($slug, '-') ?: ('item-' . bin2hex(random_bytes(3)));
    }
}
