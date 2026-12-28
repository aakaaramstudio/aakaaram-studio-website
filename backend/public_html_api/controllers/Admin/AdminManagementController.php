<?php
declare(strict_types=1);

final class AdminManagementController
{
    public static function listCategories(): never
    {
        Auth::requireAdmin();
        $rows = Database::pdo()->query(
            'SELECT c.*, COUNT(p.id) AS product_count
             FROM categories c LEFT JOIN products p ON p.category_id = c.id
             GROUP BY c.id ORDER BY c.sort_order ASC, c.id ASC'
        )->fetchAll();
        Response::ok(['categories' => $rows]);
    }

    public static function saveCategory(?int $id = null): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $name = trim((string)($body['name'] ?? ''));
        if ($name === '') {
            Response::error('Category name is required.', 422);
        }
        $slug = trim((string)($body['slug'] ?? ''));
        if ($slug === '') {
            $slug = trim((string)preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-');
            if ($slug === '') {
                $slug = 'cat-' . bin2hex(random_bytes(3));
            }
        }
        $desc = trim((string)($body['description'] ?? ''));
        $img = trim((string)($body['image_url'] ?? ''));
        $order = (int)($body['sort_order'] ?? 0);
        $active = !isset($body['is_active']) || !empty($body['is_active']) ? 1 : 0;

        $pdo = Database::pdo();
        if ($id !== null) {
            $chk = $pdo->prepare('SELECT id FROM categories WHERE id = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                Response::error('Category not found.', 404);
            }
        }
        try {
            if ($id !== null) {
                $pdo->prepare('UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?')
                    ->execute([$name, $slug, $desc ?: null, $img ?: null, $order, $active, $id]);
                Response::ok(['id' => $id]);
            }
            $pdo->prepare('INSERT INTO categories (name, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$name, $slug, $desc ?: null, $img ?: null, $order, $active]);
            Response::ok(['id' => (int)$pdo->lastInsertId()], 201);
        } catch (PDOException $e) {
            if ((string)$e->getCode() === '23000') {
                Response::error('Category slug already exists.', 409);
            }
            throw $e;
        }
    }

    public static function deleteCategory(int $id): never
    {
        Auth::requireAdmin();
        $pdo = Database::pdo();
        $chk = $pdo->prepare('SELECT COUNT(*) FROM products WHERE category_id = ?');
        $chk->execute([$id]);
        if ((int)$chk->fetchColumn() > 0) {
            Response::error('Cannot delete a category that still contains products. Move or delete its products first.', 422);
        }
        $del = $pdo->prepare('DELETE FROM categories WHERE id = ?');
        $del->execute([$id]);
        if ($del->rowCount() === 0) {
            Response::error('Category not found.', 404);
        }
        Response::ok(['deleted' => true]);
    }

    public static function listCoupons(): never
    {
        Auth::requireAdmin();
        $rows = Database::pdo()->query('SELECT * FROM coupons ORDER BY id DESC')->fetchAll();
        Response::ok(['coupons' => $rows]);
    }

    public static function saveCoupon(?int $id = null): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $code = strtoupper(trim((string)($body['code'] ?? '')));
        $type = ($body['discount_type'] ?? 'percent') === 'fixed' ? 'fixed' : 'percent';
        $val = (float)($body['discount_value'] ?? 0);
        if ($code === '' || $val <= 0) {
            Response::error('Coupon code and positive discount value are required.', 422);
        }
        $desc = trim((string)($body['description'] ?? ''));
        $minOrder = max(0, (float)($body['min_order_inr'] ?? 0));
        $maxDisc = isset($body['max_discount_inr']) && $body['max_discount_inr'] !== '' && $body['max_discount_inr'] !== null
            ? (float)$body['max_discount_inr'] : null;
        $limit = isset($body['usage_limit']) && $body['usage_limit'] !== '' && $body['usage_limit'] !== null
            ? (int)$body['usage_limit'] : null;
        $startsAt = !empty($body['starts_at']) ? (string)$body['starts_at'] : null;
        $expiresAt = !empty($body['expires_at']) ? (string)$body['expires_at'] : null;
        $active = !isset($body['is_active']) || !empty($body['is_active']) ? 1 : 0;

        $pdo = Database::pdo();
        if ($id !== null) {
            $chk = $pdo->prepare('SELECT id FROM coupons WHERE id = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                Response::error('Coupon not found.', 404);
            }
        }
        try {
            if ($id !== null) {
                $pdo->prepare(
                    'UPDATE coupons SET code = ?, description = ?, discount_type = ?, discount_value = ?, min_order_inr = ?, max_discount_inr = ?, usage_limit = ?, starts_at = ?, expires_at = ?, is_active = ? WHERE id = ?'
                )->execute([$code, $desc, $type, $val, $minOrder, $maxDisc, $limit, $startsAt, $expiresAt, $active, $id]);
                Response::ok(['id' => $id]);
            }
            $pdo->prepare(
                'INSERT INTO coupons (code, description, discount_type, discount_value, min_order_inr, max_discount_inr, usage_limit, starts_at, expires_at, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$code, $desc, $type, $val, $minOrder, $maxDisc, $limit, $startsAt, $expiresAt, $active]);
            Response::ok(['id' => (int)$pdo->lastInsertId()], 201);
        } catch (PDOException $e) {
            if ((string)$e->getCode() === '23000') {
                Response::error('Coupon code already exists.', 409);
            }
            throw $e;
        }
    }

    public static function deleteCoupon(int $id): never
    {
        Auth::requireAdmin();
        Database::pdo()->prepare('DELETE FROM coupons WHERE id = ?')->execute([$id]);
        Response::ok(['deleted' => true]);
    }

    public static function listCustomers(): never
    {
        Auth::requireAdmin();
        $rows = Database::pdo()->query(
            "SELECT u.id, u.name, u.email, u.phone, u.is_active, u.created_at,
                    COUNT(o.id) AS order_count,
                    COALESCE(SUM(o.total_inr), 0) AS total_spent_inr
             FROM users u
             LEFT JOIN orders o ON o.user_id = u.id AND o.order_status != 'cancelled'
             WHERE u.role = 'customer'
             GROUP BY u.id
             ORDER BY u.created_at DESC"
        )->fetchAll();
        Response::ok(['customers' => $rows]);
    }

    public static function toggleCustomer(int $id): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $active = !empty($body['is_active']) ? 1 : 0;
        Database::pdo()->prepare("UPDATE users SET is_active = ? WHERE id = ? AND role = 'customer'")->execute([$active, $id]);
        Response::ok(['updated' => true]);
    }

    public static function listBanners(): never
    {
        Auth::requireAdmin();
        $rows = Database::pdo()->query('SELECT * FROM banners ORDER BY slot ASC, sort_order ASC, id ASC')->fetchAll();
        Response::ok(['banners' => $rows]);
    }

    public static function saveBanner(?int $id = null): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $slot = in_array($body['slot'] ?? '', ['hero', 'custom_promo', 'announcement'], true) ? (string)$body['slot'] : 'hero';
        $title = trim((string)($body['title'] ?? ''));
        if ($title === '') {
            Response::error('Banner title is required.', 422);
        }
        $subtitle = trim((string)($body['subtitle'] ?? ''));
        $desc = trim((string)($body['description'] ?? ''));
        $img = trim((string)($body['image_url'] ?? ''));
        $cta1T = trim((string)($body['cta_primary_text'] ?? ''));
        $cta1L = trim((string)($body['cta_primary_link'] ?? ''));
        $cta2T = trim((string)($body['cta_secondary_text'] ?? ''));
        $cta2L = trim((string)($body['cta_secondary_link'] ?? ''));
        $active = !isset($body['is_active']) || !empty($body['is_active']) ? 1 : 0;
        $order = (int)($body['sort_order'] ?? 1);

        $pdo = Database::pdo();
        if ($id !== null) {
            $chk = $pdo->prepare('SELECT id FROM banners WHERE id = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                Response::error('Banner not found.', 404);
            }
            $pdo->prepare(
                'UPDATE banners SET slot = ?, title = ?, subtitle = ?, description = ?, image_url = ?, cta_primary_text = ?, cta_primary_link = ?, cta_secondary_text = ?, cta_secondary_link = ?, is_active = ?, sort_order = ? WHERE id = ?'
            )->execute([$slot, $title, $subtitle ?: null, $desc ?: null, $img ?: null, $cta1T ?: null, $cta1L ?: null, $cta2T ?: null, $cta2L ?: null, $active, $order, $id]);
            Response::ok(['id' => $id]);
        }
        $pdo->prepare(
            'INSERT INTO banners (slot, title, subtitle, description, image_url, cta_primary_text, cta_primary_link, cta_secondary_text, cta_secondary_link, is_active, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$slot, $title, $subtitle ?: null, $desc ?: null, $img ?: null, $cta1T ?: null, $cta1L ?: null, $cta2T ?: null, $cta2L ?: null, $active, $order]);
        Response::ok(['id' => (int)$pdo->lastInsertId()], 201);
    }

    public static function deleteBanner(int $id): never
    {
        Auth::requireAdmin();
        $stmt = Database::pdo()->prepare('DELETE FROM banners WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            Response::error('Banner not found.', 404);
        }
        Response::ok(['deleted' => true]);
    }

    public static function getSettings(): never
    {
        Auth::requireAdmin();
        $rows = Database::pdo()->query('SELECT setting_key, setting_value_json FROM site_settings')->fetchAll();
        $settings = [];
        foreach ($rows as $r) {
            $settings[$r['setting_key']] = json_decode((string)$r['setting_value_json'], true);
        }
        Response::ok(['settings' => $settings]);
    }

    public static function saveSettings(): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $allowedKeys = ['general', 'shipping', 'tax', 'payment', 'seo', 'instagram_gallery'];
        $pdo = Database::pdo();

        $stmt = $pdo->prepare(
            'INSERT INTO site_settings (setting_key, setting_value_json) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)'
        );
        foreach ($allowedKeys as $key) {
            if (array_key_exists($key, $body)) {
                $stmt->execute([$key, json_encode($body[$key], JSON_UNESCAPED_UNICODE)]);
            }
        }
        Response::ok(['saved' => true]);
    }

    public static function listSubscribers(): never
    {
        Auth::requireAdmin();
        $subs = Database::pdo()->query('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC')->fetchAll();
        $msgs = Database::pdo()->query('SELECT * FROM contact_messages ORDER BY created_at DESC')->fetchAll();
        Response::ok(['subscribers' => $subs, 'contact_messages' => $msgs]);
    }

    public static function deleteSubscriber(int $id): never
    {
        Auth::requireAdmin();
        $stmt = Database::pdo()->prepare('DELETE FROM newsletter_subscribers WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            Response::error('Subscriber not found.', 404);
        }
        Response::ok(['deleted' => true]);
    }

    public static function updateContactMessage(int $id): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $status = (string)($body['status'] ?? '');
        if (!in_array($status, ['new', 'replied', 'archived'], true)) {
            Response::error('Invalid contact message status.', 422);
        }
        $pdo = Database::pdo();
        $chk = $pdo->prepare('SELECT id FROM contact_messages WHERE id = ? LIMIT 1');
        $chk->execute([$id]);
        if (!$chk->fetch()) {
            Response::error('Contact message not found.', 404);
        }
        $pdo->prepare('UPDATE contact_messages SET status = ? WHERE id = ?')->execute([$status, $id]);
        Response::ok(['updated' => true, 'status' => $status]);
    }

    public static function deleteContactMessage(int $id): never
    {
        Auth::requireAdmin();
        $stmt = Database::pdo()->prepare('DELETE FROM contact_messages WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            Response::error('Contact message not found.', 404);
        }
        Response::ok(['deleted' => true]);
    }

    public static function uploadAdminMedia(): never
    {
        Auth::requireAdmin();
        $bucket = trim((string)($_POST['bucket'] ?? 'products'));
        if (!in_array($bucket, ['products', 'categories', 'banners'], true)) {
            $bucket = 'products';
        }
        if (empty($_FILES['file'])) {
            Response::error('No image file uploaded.', 400);
        }
        $file = Uploader::handleUpload($_FILES['file'], $bucket, false);
        Response::ok(['file' => $file], 201);
    }
}
