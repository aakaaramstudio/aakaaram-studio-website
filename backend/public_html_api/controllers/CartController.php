<?php
declare(strict_types=1);

final class CartController
{
    public const CART_COOKIE = 'aakaaram_cart';

    public static function resolveOrCreateCart(bool $create = true): ?array
    {
        $pdo = Database::pdo();
        $user = Auth::user();
        $token = $_SERVER['HTTP_X_CART_TOKEN'] ?? ($_COOKIE[self::CART_COOKIE] ?? '');

        if ($user) {
            $stmt = $pdo->prepare('SELECT * FROM carts WHERE user_id = ? LIMIT 1');
            $stmt->execute([(int)$user['id']]);
            $userCart = $stmt->fetch();

            if ($token !== '') {
                $gStmt = $pdo->prepare('SELECT * FROM carts WHERE cart_token = ? AND user_id IS NULL LIMIT 1');
                $gStmt->execute([$token]);
                $guestCart = $gStmt->fetch();
                if ($guestCart) {
                    if ($userCart) {
                        $pdo->prepare('UPDATE cart_items SET cart_id = ? WHERE cart_id = ?')
                            ->execute([(int)$userCart['id'], (int)$guestCart['id']]);
                        $pdo->prepare('DELETE FROM carts WHERE id = ?')->execute([(int)$guestCart['id']]);
                    } else {
                        $pdo->prepare('UPDATE carts SET user_id = ? WHERE id = ?')
                            ->execute([(int)$user['id'], (int)$guestCart['id']]);
                        $userCart = $guestCart;
                        $userCart['user_id'] = (int)$user['id'];
                    }
                }
            }

            if ($userCart) {
                return $userCart;
            }
            if (!$create) {
                return null;
            }

            $newToken = bin2hex(random_bytes(24));
            $ins = $pdo->prepare('INSERT INTO carts (cart_token, user_id) VALUES (?, ?)');
            $ins->execute([$newToken, (int)$user['id']]);
            self::setCartCookie($newToken);
            return ['id' => (int)$pdo->lastInsertId(), 'cart_token' => $newToken, 'user_id' => (int)$user['id'], 'coupon_code' => null];
        }

        if ($token !== '' && preg_match('/^[a-f0-9]{32,96}$/', $token)) {
            $stmt = $pdo->prepare('SELECT * FROM carts WHERE cart_token = ? AND user_id IS NULL LIMIT 1');
            $stmt->execute([$token]);
            $cart = $stmt->fetch();
            if ($cart) {
                return $cart;
            }
        }

        if (!$create) {
            return null;
        }

        $newToken = bin2hex(random_bytes(24));
        $ins = $pdo->prepare('INSERT INTO carts (cart_token, user_id) VALUES (?, NULL)');
        $ins->execute([$newToken]);
        self::setCartCookie($newToken);
        return ['id' => (int)$pdo->lastInsertId(), 'cart_token' => $newToken, 'user_id' => null, 'coupon_code' => null];
    }

    private static function setCartCookie(string $token): void
    {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        setcookie(self::CART_COOKIE, $token, [
            'expires' => time() + 86400 * 30,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
        $_COOKIE[self::CART_COOKIE] = $token;
    }

    public static function clearCartCookie(): void
    {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        setcookie(self::CART_COOKIE, '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
        unset($_COOKIE[self::CART_COOKIE]);
    }

    public static function fetchCartPayload(array $cart, string $paymentMethod = 'cod'): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT ci.*, p.id AS prod_id, p.category_id, p.name, p.slug, p.sku,
                    p.price_inr, p.discount_price_inr, p.stock_status, p.stock_qty,
                    p.is_customizable, p.is_published, p.manufacturing_days,
                    (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
             FROM cart_items ci
             JOIN products p ON p.id = ci.product_id
             WHERE ci.cart_id = ?
             ORDER BY ci.id ASC'
        );
        $stmt->execute([(int)$cart['id']]);
        $rows = $stmt->fetchAll();

        $syncStmt = $pdo->prepare('UPDATE cart_items SET unit_base_price = ?, unit_customization_price = ? WHERE id = ?');
        $items = [];
        foreach ($rows as $r) {
            $customizations = json_decode((string)($r['customization_json'] ?? '{}'), true);
            if (!is_array($customizations)) {
                $customizations = [];
            }
            $uploads = json_decode((string)($r['uploaded_files_json'] ?? '{}'), true);
            if (!is_array($uploads)) {
                $uploads = [];
            }

            $rawCust = [];
            foreach ($customizations as $k => $entry) {
                if (is_array($entry)) {
                    $rawCust[$k] = $entry['raw'] ?? $entry['value'] ?? '';
                }
            }

            $productRow = [
                'id' => (int)$r['prod_id'],
                'price_inr' => $r['price_inr'],
                'discount_price_inr' => $r['discount_price_inr'],
                'is_customizable' => $r['is_customizable'],
            ];
            $calc = Pricing::computeProductCustomization($productRow, $rawCust, $uploads, false);
            $unitBase = $calc['unit_base_price'];
            $unitCustom = $calc['unit_customization_price'];

            if (
                round((float)$r['unit_base_price'], 2) !== $unitBase ||
                round((float)$r['unit_customization_price'], 2) !== $unitCustom
            ) {
                $syncStmt->execute([$unitBase, $unitCustom, (int)$r['id']]);
            }

            $qty = (int)$r['quantity'];
            $items[] = [
                'id' => (int)$r['id'],
                'product_id' => (int)$r['product_id'],
                'sku' => $r['sku'],
                'name' => $r['name'],
                'slug' => $r['slug'],
                'primary_image' => $r['primary_image'] ?? '/assets/images/prod-showpiece.jpg',
                'quantity' => $qty,
                'selected_color' => $r['selected_color'],
                'is_customizable' => (int)$r['is_customizable'] === 1,
                'is_published' => (int)$r['is_published'] === 1,
                'manufacturing_days' => $r['manufacturing_days'],
                'stock_status' => $r['stock_status'],
                'stock_qty' => (int)$r['stock_qty'],
                'customizations' => $customizations,
                'uploaded_files' => $uploads,
                'unit_base_price' => $unitBase,
                'unit_customization_price' => $unitCustom,
                'unit_total_price' => round($unitBase + $unitCustom, 2),
                'line_total' => round(($unitBase + $unitCustom) * $qty, 2),
            ];
        }

        $summary = Pricing::summarizeCart($items, $cart['coupon_code'] ?? null, $paymentMethod);

        return [
            'cart_token' => $cart['cart_token'],
            'items' => $items,
            'summary' => $summary,
        ];
    }

    public static function get(): never
    {
        $cart = self::resolveOrCreateCart(true);
        $paymentMethod = (string)($_GET['payment_method'] ?? 'cod');
        Response::ok(self::fetchCartPayload($cart, $paymentMethod));
    }

    public static function addItem(): never
    {
        $cart = self::resolveOrCreateCart(true);
        $body = Response::readJsonBody();

        $productId = (int)($body['product_id'] ?? 0);
        $quantity = max(1, min(50, (int)($body['quantity'] ?? 1)));
        $selectedColor = isset($body['selected_color']) ? trim((string)$body['selected_color']) : null;
        $customizations = is_array($body['customizations'] ?? null) ? $body['customizations'] : [];
        $uploads = is_array($body['uploaded_files'] ?? null) ? $body['uploaded_files'] : [];

        $pdo = Database::pdo();
        $pStmt = $pdo->prepare('SELECT * FROM products WHERE id = ? AND is_published = 1 LIMIT 1');
        $pStmt->execute([$productId]);
        $product = $pStmt->fetch();
        if (!$product) {
            Response::error('Product is unavailable.', 404);
        }
        if ($product['stock_status'] === 'out_of_stock') {
            Response::error('This product is currently out of stock.', 422);
        }
        if ($product['stock_status'] === 'in_stock' && $quantity > (int)$product['stock_qty']) {
            Response::error("Only {$product['stock_qty']} unit(s) available in stock.", 422);
        }

        $calc = Pricing::computeProductCustomization($product, $customizations, $uploads);
        $customJson = json_encode($calc['sanitized_customizations'], JSON_UNESCAPED_UNICODE);
        $uploadJson = json_encode($calc['sanitized_uploads'], JSON_UNESCAPED_UNICODE);

        // Merge quantity only if identical non-customized or identical customization snapshot
        $existingStmt = $pdo->prepare(
            'SELECT id, quantity FROM cart_items
             WHERE cart_id = ? AND product_id = ? AND COALESCE(selected_color, "") = ? AND COALESCE(customization_json, "{}") = ? AND COALESCE(uploaded_files_json, "{}") = ?
             LIMIT 1'
        );
        $existingStmt->execute([
            (int)$cart['id'],
            $productId,
            $selectedColor ?? '',
            $customJson,
            $uploadJson,
        ]);
        $existing = $existingStmt->fetch();

        if ($existing) {
            $newQty = min(50, (int)$existing['quantity'] + $quantity);
            if ($product['stock_status'] === 'in_stock' && $newQty > (int)$product['stock_qty']) {
                Response::error("Only {$product['stock_qty']} unit(s) available in stock.", 422);
            }
            $pdo->prepare('UPDATE cart_items SET quantity = ?, unit_base_price = ?, unit_customization_price = ? WHERE id = ?')
                ->execute([$newQty, $calc['unit_base_price'], $calc['unit_customization_price'], (int)$existing['id']]);
        } else {
            $ins = $pdo->prepare(
                'INSERT INTO cart_items (cart_id, product_id, quantity, selected_color, customization_json, uploaded_files_json, unit_base_price, unit_customization_price)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([
                (int)$cart['id'],
                $productId,
                $quantity,
                $selectedColor !== '' ? $selectedColor : null,
                $customJson,
                $uploadJson,
                $calc['unit_base_price'],
                $calc['unit_customization_price'],
            ]);
        }

        Response::ok(self::fetchCartPayload($cart), 201);
    }

    public static function updateItem(int $itemId): never
    {
        $cart = self::resolveOrCreateCart(true);
        $body = Response::readJsonBody();
        $pdo = Database::pdo();

        $stmt = $pdo->prepare('SELECT * FROM cart_items WHERE id = ? AND cart_id = ? LIMIT 1');
        $stmt->execute([$itemId, (int)$cart['id']]);
        $item = $stmt->fetch();
        if (!$item) {
            Response::error('Cart item not found.', 404);
        }

        if (isset($body['quantity']) && (int)$body['quantity'] <= 0) {
            $pdo->prepare('DELETE FROM cart_items WHERE id = ?')->execute([$itemId]);
            Response::ok(self::fetchCartPayload($cart));
        }

        $quantity = isset($body['quantity']) ? max(1, min(50, (int)$body['quantity'])) : (int)$item['quantity'];

        $pStmt = $pdo->prepare('SELECT * FROM products WHERE id = ? AND is_published = 1 LIMIT 1');
        $pStmt->execute([(int)$item['product_id']]);
        $product = $pStmt->fetch();
        if (!$product) {
            Response::error('Product is unavailable.', 404);
        }
        if ($product['stock_status'] === 'out_of_stock') {
            Response::error('This product is currently out of stock.', 422);
        }
        if ($product['stock_status'] === 'in_stock' && $quantity > (int)$product['stock_qty']) {
            Response::error("Only {$product['stock_qty']} unit(s) available in stock.", 422);
        }

        if (
            array_key_exists('customizations', $body) ||
            array_key_exists('uploaded_files', $body) ||
            array_key_exists('selected_color', $body)
        ) {
            if (array_key_exists('customizations', $body)) {
                $customizations = is_array($body['customizations']) ? $body['customizations'] : [];
            } else {
                $existingCust = json_decode((string)($item['customization_json'] ?? '{}'), true);
                $customizations = [];
                if (is_array($existingCust)) {
                    foreach ($existingCust as $k => $entry) {
                        if (is_array($entry)) {
                            $customizations[$k] = $entry['raw'] ?? $entry['value'] ?? '';
                        }
                    }
                }
            }

            if (array_key_exists('uploaded_files', $body)) {
                $uploads = is_array($body['uploaded_files']) ? $body['uploaded_files'] : [];
            } else {
                $existingUploads = json_decode((string)($item['uploaded_files_json'] ?? '{}'), true);
                $uploads = is_array($existingUploads) ? $existingUploads : [];
            }

            $selectedColor = array_key_exists('selected_color', $body)
                ? trim((string)($body['selected_color'] ?? ''))
                : (string)($item['selected_color'] ?? '');

            $calc = Pricing::computeProductCustomization($product, $customizations, $uploads);

            $pdo->prepare(
                'UPDATE cart_items SET quantity = ?, selected_color = ?, customization_json = ?, uploaded_files_json = ?, unit_base_price = ?, unit_customization_price = ? WHERE id = ?'
            )->execute([
                $quantity,
                $selectedColor !== '' ? $selectedColor : null,
                json_encode($calc['sanitized_customizations'], JSON_UNESCAPED_UNICODE),
                json_encode($calc['sanitized_uploads'], JSON_UNESCAPED_UNICODE),
                $calc['unit_base_price'],
                $calc['unit_customization_price'],
                $itemId,
            ]);
        } else {
            $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ?')->execute([$quantity, $itemId]);
        }

        Response::ok(self::fetchCartPayload($cart));
    }

    public static function removeItem(int $itemId): never
    {
        $cart = self::resolveOrCreateCart(true);
        Database::pdo()->prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?')->execute([$itemId, (int)$cart['id']]);
        Response::ok(self::fetchCartPayload($cart));
    }

    public static function applyCoupon(): never
    {
        $cart = self::resolveOrCreateCart(true);
        $body = Response::readJsonBody();
        $code = strtoupper(trim((string)($body['code'] ?? '')));

        if ($code === '') {
            Database::pdo()->prepare('UPDATE carts SET coupon_code = NULL WHERE id = ?')->execute([(int)$cart['id']]);
            $cart['coupon_code'] = null;
            Response::ok(self::fetchCartPayload($cart));
        }

        $payload = self::fetchCartPayload($cart);
        $res = Pricing::validateCoupon($code, (float)$payload['summary']['merchandise_total_inr']);
        if (isset($res['error'])) {
            Response::error($res['error'], 422);
        }

        Database::pdo()->prepare('UPDATE carts SET coupon_code = ? WHERE id = ?')->execute([$code, (int)$cart['id']]);
        $cart['coupon_code'] = $code;
        Response::ok(self::fetchCartPayload($cart));
    }
}
