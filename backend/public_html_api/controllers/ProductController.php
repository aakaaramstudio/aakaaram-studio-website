<?php
declare(strict_types=1);

final class ProductController
{
    public static function index(): never
    {
        $pdo = Database::pdo();

        $where = ['p.is_published = 1'];
        $params = [];

        if (!empty($_GET['category'])) {
            $cat = trim((string)$_GET['category']);
            if (ctype_digit($cat)) {
                $where[] = 'p.category_id = ?';
                $params[] = (int)$cat;
            } else {
                $where[] = 'c.slug = ?';
                $params[] = $cat;
            }
        }

        if (!empty($_GET['q'])) {
            $q = '%' . trim((string)$_GET['q']) . '%';
            $where[] = '(p.name LIKE ? OR p.short_description LIKE ? OR p.sku LIKE ? OR p.material LIKE ?)';
            array_push($params, $q, $q, $q, $q);
        }

        if (isset($_GET['min_price']) && is_numeric($_GET['min_price'])) {
            $where[] = 'COALESCE(NULLIF(p.discount_price_inr, 0), p.price_inr) >= ?';
            $params[] = (float)$_GET['min_price'];
        }
        if (isset($_GET['max_price']) && is_numeric($_GET['max_price'])) {
            $where[] = 'COALESCE(NULLIF(p.discount_price_inr, 0), p.price_inr) <= ?';
            $params[] = (float)$_GET['max_price'];
        }

        if (!empty($_GET['availability'])) {
            $avail = (string)$_GET['availability'];
            if (in_array($avail, ['in_stock', 'made_to_order', 'out_of_stock'], true)) {
                $where[] = 'p.stock_status = ?';
                $params[] = $avail;
            } elseif ($avail === 'available') {
                $where[] = "p.stock_status IN ('in_stock', 'made_to_order')";
            }
        }

        if (isset($_GET['customizable']) && $_GET['customizable'] !== '') {
            $where[] = 'p.is_customizable = ?';
            $params[] = ($_GET['customizable'] === '1' || $_GET['customizable'] === 'true') ? 1 : 0;
        }
        if (!empty($_GET['bestseller'])) {
            $where[] = 'p.is_bestseller = 1';
        }
        if (!empty($_GET['featured'])) {
            $where[] = 'p.is_featured = 1';
        }

        $sort = (string)($_GET['sort'] ?? 'newest');
        $orderBy = match ($sort) {
            'price_asc' => 'COALESCE(NULLIF(p.discount_price_inr, 0), p.price_inr) ASC, p.id DESC',
            'price_desc' => 'COALESCE(NULLIF(p.discount_price_inr, 0), p.price_inr) DESC, p.id DESC',
            'popular' => 'p.is_bestseller DESC, p.sales_count DESC, p.id DESC',
            default => 'p.created_at DESC, p.id DESC',
        };

        $limit = isset($_GET['limit']) && ctype_digit((string)$_GET['limit'])
            ? min(60, max(1, (int)$_GET['limit']))
            : 24;
        $page = isset($_GET['page']) && ctype_digit((string)$_GET['page'])
            ? max(1, (int)$_GET['page'])
            : 1;
        $offset = ($page - 1) * $limit;

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM products p JOIN categories c ON c.id = p.category_id WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $sql = "SELECT p.*, c.name AS category_name, c.slug AS category_slug,
                (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
                FROM products p
                JOIN categories c ON c.id = p.category_id
                WHERE {$whereSql}
                ORDER BY {$orderBy}
                LIMIT {$limit} OFFSET {$offset}";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $products = array_map([self::class, 'formatSummary'], $rows);

        Response::ok([
            'products' => $products,
            'pagination' => [
                'total' => $total,
                'page' => $page,
                'limit' => $limit,
                'total_pages' => max(1, (int)ceil($total / $limit)),
            ],
        ]);
    }

    public static function show(string $slug): never
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT p.*, c.name AS category_name, c.slug AS category_slug
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.slug = ? AND p.is_published = 1
             LIMIT 1'
        );
        $stmt->execute([$slug]);
        $product = $stmt->fetch();
        if (!$product) {
            Response::error('Product not found.', 404);
        }

        $pid = (int)$product['id'];

        $imgStmt = $pdo->prepare('SELECT id, image_url, alt_text, sort_order, is_primary FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC');
        $imgStmt->execute([$pid]);
        $images = $imgStmt->fetchAll();

        $tagStmt = $pdo->prepare('SELECT t.id, t.name, t.slug FROM product_tags t JOIN product_tag_map m ON m.tag_id = t.id WHERE m.product_id = ?');
        $tagStmt->execute([$pid]);
        $tags = $tagStmt->fetchAll();

        $customFields = [];
        if ((int)$product['is_customizable'] === 1) {
            $cfStmt = $pdo->prepare('SELECT * FROM product_customization_fields WHERE product_id = ? ORDER BY sort_order ASC, id ASC');
            $cfStmt->execute([$pid]);
            foreach ($cfStmt->fetchAll() as $cf) {
                $cf['is_required'] = (int)$cf['is_required'] === 1;
                $cf['base_price_delta'] = (float)$cf['base_price_delta'];
                $cf['options'] = json_decode((string)($cf['options_json'] ?? '[]'), true) ?: [];
                unset($cf['options_json']);
                $customFields[] = $cf;
            }
        }

        $relStmt = $pdo->prepare(
            'SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
             FROM product_relations pr
             JOIN products p ON p.id = pr.related_product_id
             JOIN categories c ON c.id = p.category_id
             WHERE pr.product_id = ? AND p.is_published = 1
             LIMIT 4'
        );
        $relStmt->execute([$pid]);
        $related = array_map([self::class, 'formatSummary'], $relStmt->fetchAll());

        if ($related === []) {
            $fallbackRel = $pdo->prepare(
                'SELECT p.*, c.name AS category_name, c.slug AS category_slug,
                 (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
                 FROM products p
                 JOIN categories c ON c.id = p.category_id
                 WHERE p.category_id = ? AND p.id != ? AND p.is_published = 1
                 ORDER BY p.is_bestseller DESC, p.id DESC LIMIT 4'
            );
            $fallbackRel->execute([(int)$product['category_id'], $pid]);
            $related = array_map([self::class, 'formatSummary'], $fallbackRel->fetchAll());
        }

        $formatted = self::formatSummary($product);
        $formatted['description'] = $product['description'];
        $formatted['specifications'] = json_decode((string)($product['specifications_json'] ?? '{}'), true) ?: [];
        $formatted['images'] = $images;
        $formatted['tags'] = $tags;
        $formatted['customization_fields'] = $customFields;

        Response::ok([
            'product' => $formatted,
            'related_products' => $related,
        ]);
    }

    public static function formatSummary(array $row): array
    {
        $colors = json_decode((string)($row['available_colors_json'] ?? '[]'), true);
        return [
            'id' => (int)$row['id'],
            'category_id' => (int)$row['category_id'],
            'category_name' => $row['category_name'] ?? '',
            'category_slug' => $row['category_slug'] ?? '',
            'sku' => $row['sku'],
            'name' => $row['name'],
            'slug' => $row['slug'],
            'short_description' => $row['short_description'],
            'price_inr' => (float)$row['price_inr'],
            'discount_price_inr' => ($row['discount_price_inr'] !== null && (float)$row['discount_price_inr'] > 0)
                ? (float)$row['discount_price_inr']
                : null,
            'effective_price_inr' => ($row['discount_price_inr'] !== null && (float)$row['discount_price_inr'] > 0)
                ? (float)$row['discount_price_inr']
                : (float)$row['price_inr'],
            'dimensions' => $row['dimensions'],
            'weight_grams' => $row['weight_grams'] !== null ? (int)$row['weight_grams'] : null,
            'available_colors' => is_array($colors) ? $colors : [],
            'material' => $row['material'],
            'manufacturing_days' => $row['manufacturing_days'],
            'stock_qty' => (int)$row['stock_qty'],
            'stock_status' => $row['stock_status'],
            'shipping_info' => $row['shipping_info'],
            'is_customizable' => (int)$row['is_customizable'] === 1,
            'is_featured' => (int)$row['is_featured'] === 1,
            'is_bestseller' => (int)$row['is_bestseller'] === 1,
            'is_sample' => (int)$row['is_sample'] === 1,
            'primary_image' => $row['primary_image'] ?? '/assets/images/prod-showpiece.jpg',
            'created_at' => $row['created_at'],
        ];
    }
}
