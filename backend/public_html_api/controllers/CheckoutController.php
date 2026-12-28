<?php
declare(strict_types=1);

final class CheckoutController
{
    public static function placeOrder(): never
    {
        RateLimiter::check('checkout_place', 20, 300);
        $body = Response::readJsonBody();

        $cart = CartController::resolveOrCreateCart(false);
        if (!$cart) {
            Response::error('Your cart is empty.', 422);
        }

        $pdo = Database::pdo();
        $cartData = CartController::fetchCartPayload($cart);
        if ($cartData['items'] === []) {
            Response::error('Your cart is empty.', 422);
        }

        // Validate shipping & customer inputs
        $name = trim((string)($body['customer_name'] ?? ''));
        $email = strtolower(trim((string)($body['customer_email'] ?? '')));
        $phone = trim((string)($body['customer_phone'] ?? ''));
        $line1 = trim((string)($body['address_line1'] ?? ''));
        $line2 = trim((string)($body['address_line2'] ?? ''));
        $city = trim((string)($body['city'] ?? ''));
        $state = trim((string)($body['state'] ?? ''));
        $pin = trim((string)($body['pin_code'] ?? ''));
        $country = trim((string)($body['country'] ?? 'India')) ?: 'India';
        $notes = trim((string)($body['order_notes'] ?? ''));
        $paymentMethod = trim((string)($body['payment_method'] ?? 'cod'));
        $upiUtr = trim((string)($body['upi_utr_reference'] ?? ''));

        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen(preg_replace('/\D+/', '', $phone)) < 10) {
            Response::error('Please provide a valid full name, email, and 10-digit mobile number.', 422);
        }
        if ($line1 === '' || $city === '' || $state === '' || !preg_match('/^[0-9]{6}$/', $pin)) {
            Response::error('Please provide a complete delivery address with a valid 6-digit Indian PIN code.', 422);
        }

        $paymentCfg = Pricing::getSettings('payment', [
            'razorpay_enabled' => false,
            'cod_enabled' => true,
            'manual_upi_enabled' => false,
            'order_request_enabled' => true,
        ]);

        $allowedMethods = [];
        if (!empty($paymentCfg['cod_enabled'])) $allowedMethods[] = 'cod';
        if (!empty($paymentCfg['manual_upi_enabled'])) $allowedMethods[] = 'manual_upi';
        if (!empty($paymentCfg['order_request_enabled'])) $allowedMethods[] = 'order_request';
        if (!empty($paymentCfg['razorpay_enabled'])) $allowedMethods[] = 'razorpay';
        if ($allowedMethods === []) $allowedMethods = ['order_request'];

        if (!in_array($paymentMethod, $allowedMethods, true)) {
            Response::error('Selected payment method is currently disabled.', 422);
        }
        if ($paymentMethod === 'manual_upi' && strlen($upiUtr) < 6) {
            Response::error('Please enter your UPI transaction / UTR reference number.', 422);
        }

        // Recompute every item price directly from database to prevent tampering
        $recomputedItems = [];
        $neededQtyByProduct = [];
        foreach ($cartData['items'] as $ci) {
            $pStmt = $pdo->prepare('SELECT * FROM products WHERE id = ? AND is_published = 1 LIMIT 1');
            $pStmt->execute([(int)$ci['product_id']]);
            $product = $pStmt->fetch();
            if (!$product || $product['stock_status'] === 'out_of_stock') {
                Response::error("Product \"{$ci['name']}\" is no longer available.", 422);
            }
            $qty = max(1, (int)$ci['quantity']);
            $pid = (int)$product['id'];
            $neededQtyByProduct[$pid] = ($neededQtyByProduct[$pid] ?? 0) + $qty;
            if ($product['stock_status'] === 'in_stock' && $neededQtyByProduct[$pid] > (int)$product['stock_qty']) {
                Response::error("Only {$product['stock_qty']} unit(s) of \"{$product['name']}\" available in stock.", 422);
            }

            // Reconstruct raw keys for Pricing::computeProductCustomization
            $rawCust = [];
            foreach (($ci['customizations'] ?? []) as $k => $entry) {
                $rawCust[$k] = $entry['raw'] ?? $entry['value'] ?? '';
            }
            $calc = Pricing::computeProductCustomization($product, $rawCust, $ci['uploaded_files'] ?? []);
            $recomputedItems[] = [
                'product_id' => $pid,
                'sku' => $product['sku'],
                'product_name' => $product['name'],
                'product_image' => $ci['primary_image'],
                'unit_base_price' => $calc['unit_base_price'],
                'unit_customization_price' => $calc['unit_customization_price'],
                'customization_price' => $calc['unit_customization_price'],
                'quantity' => $qty,
                'line_total' => round(($calc['unit_base_price'] + $calc['unit_customization_price']) * $qty, 2),
                'selected_color' => $ci['selected_color'],
                'snapshot' => [
                    'customizations' => $calc['sanitized_customizations'],
                    'uploaded_files' => $calc['sanitized_uploads'],
                ],
                'stock_status' => $product['stock_status'],
            ];
        }

        $summary = Pricing::summarizeCart($recomputedItems, $cart['coupon_code'] ?? null, $paymentMethod);
        if (!empty($cart['coupon_code']) && !empty($summary['coupon_error'])) {
            Response::error((string)$summary['coupon_error'], 422);
        }
        $user = Auth::user();
        $orderNumber = 'AAK-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));

        $addressSnapshot = [
            'address_line1' => $line1,
            'address_line2' => $line2,
            'city' => $city,
            'state' => $state,
            'pin_code' => $pin,
            'country' => $country,
        ];

        $paymentStatus = match ($paymentMethod) {
            'manual_upi' => 'awaiting_verification',
            default => 'pending',
        };
        $orderStatus = 'order_placed';

        $razorpayOrderId = null;
        $razorpayKeyId = (string)Config::get('razorpay.key_id', '');
        if ($paymentMethod === 'razorpay') {
            $rzp = self::createRazorpayOrder($orderNumber, (float)$summary['total_inr']);
            $razorpayOrderId = $rzp['id'];
        }

        $pdo->beginTransaction();
        try {
            // Lock product rows in deterministic order and verify stock inside transaction
            $sortedProductIds = array_keys($neededQtyByProduct);
            sort($sortedProductIds);
            $lockProdStmt = $pdo->prepare('SELECT id, name, stock_status, stock_qty, is_published FROM products WHERE id = ? LIMIT 1 FOR UPDATE');
            foreach ($sortedProductIds as $pid) {
                $lockProdStmt->execute([$pid]);
                $lockedProd = $lockProdStmt->fetch();
                if (!$lockedProd || (int)$lockedProd['is_published'] !== 1 || $lockedProd['stock_status'] === 'out_of_stock') {
                    throw new DomainException('One or more items in your cart are no longer available.');
                }
                if ($lockedProd['stock_status'] === 'in_stock' && (int)$lockedProd['stock_qty'] < $neededQtyByProduct[$pid]) {
                    throw new DomainException("Insufficient stock for \"{$lockedProd['name']}\". Only {$lockedProd['stock_qty']} unit(s) available.");
                }
            }

            if ($paymentMethod !== 'razorpay' && !empty($summary['applied_coupon'])) {
                $cStmt = $pdo->prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1 LIMIT 1 FOR UPDATE');
                $cStmt->execute([$summary['applied_coupon']]);
                $couponRow = $cStmt->fetch();
                $nowTs = time();
                if (
                    !$couponRow ||
                    (!empty($couponRow['starts_at']) && strtotime((string)$couponRow['starts_at']) > $nowTs) ||
                    (!empty($couponRow['expires_at']) && strtotime((string)$couponRow['expires_at']) < $nowTs) ||
                    ($couponRow['usage_limit'] !== null && (int)$couponRow['used_count'] >= (int)$couponRow['usage_limit']) ||
                    (float)$summary['merchandise_total_inr'] < (float)$couponRow['min_order_inr']
                ) {
                    throw new DomainException('This coupon is no longer valid or has reached its usage limit.');
                }
                $pdo->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?')
                    ->execute([(int)$couponRow['id']]);
            }

            $insOrder = $pdo->prepare(
                'INSERT INTO orders (
                    order_number, user_id, customer_name, customer_email, customer_phone,
                    shipping_address_json, order_notes, subtotal_inr, customization_total_inr,
                    discount_inr, coupon_code, shipping_inr, tax_inr, total_inr,
                    payment_method, payment_status, razorpay_order_id, upi_utr_reference, order_status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $insOrder->execute([
                $orderNumber,
                $user ? (int)$user['id'] : null,
                $name,
                $email,
                $phone,
                json_encode($addressSnapshot, JSON_UNESCAPED_UNICODE),
                $notes !== '' ? $notes : null,
                $summary['subtotal_inr'],
                $summary['customization_total_inr'],
                $summary['discount_inr'],
                $summary['applied_coupon'],
                $summary['shipping_inr'],
                $summary['tax_inr'],
                $summary['total_inr'],
                $paymentMethod,
                $paymentStatus,
                $razorpayOrderId,
                $upiUtr !== '' ? $upiUtr : null,
                $orderStatus,
            ]);
            $orderId = (int)$pdo->lastInsertId();

            $insItem = $pdo->prepare(
                'INSERT INTO order_items (
                    order_id, product_id, sku, product_name, product_image,
                    unit_base_price, customization_price, quantity, line_total,
                    selected_color, customization_snapshot_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($recomputedItems as $item) {
                $insItem->execute([
                    $orderId,
                    $item['product_id'],
                    $item['sku'],
                    $item['product_name'],
                    $item['product_image'],
                    $item['unit_base_price'],
                    $item['customization_price'],
                    $item['quantity'],
                    $item['line_total'],
                    $item['selected_color'],
                    json_encode($item['snapshot'], JSON_UNESCAPED_UNICODE),
                ]);

                if ($paymentMethod !== 'razorpay') {
                    self::applyPostOrderInventory($pdo, $item);
                }
            }

            $pdo->prepare(
                'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)'
            )->execute([
                $orderId,
                'order_placed',
                $paymentMethod === 'manual_upi'
                    ? 'Order placed with UPI reference #' . $upiUtr . ' (awaiting verification).'
                    : 'Order placed successfully.',
                $name,
            ]);

            if ($paymentMethod !== 'razorpay') {
                $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ?')->execute([(int)$cart['id']]);
                $pdo->prepare('UPDATE carts SET coupon_code = NULL WHERE id = ?')->execute([(int)$cart['id']]);
            }

            $pdo->commit();
        } catch (DomainException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error($e->getMessage(), 422);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error('Could not place your order. Please try again.', 500);
        }

        $orderRow = [
            'id' => $orderId,
            'order_number' => $orderNumber,
            'customer_name' => $name,
            'customer_email' => $email,
            'customer_phone' => $phone,
            'total_inr' => $summary['total_inr'],
            'payment_method' => $paymentMethod,
            'payment_status' => $paymentStatus,
            'order_status' => $orderStatus,
        ];

        if ($paymentMethod !== 'razorpay') {
            Mailer::notifyOrderPlaced($orderRow);
        }

        Response::ok([
            'order' => $orderRow,
            'razorpay' => $paymentMethod === 'razorpay' ? [
                'order_id' => $razorpayOrderId,
                'key_id' => $razorpayKeyId,
                'amount_paise' => (int)round($summary['total_inr'] * 100),
                'currency' => 'INR',
            ] : null,
        ], 201);
    }

    public static function verifyRazorpay(): never
    {
        $body = Response::readJsonBody();
        $orderNumber = trim((string)($body['order_number'] ?? ''));
        $rzpOrderId = trim((string)($body['razorpay_order_id'] ?? ''));
        $rzpPaymentId = trim((string)($body['razorpay_payment_id'] ?? ''));
        $rzpSignature = trim((string)($body['razorpay_signature'] ?? ''));

        if ($orderNumber === '' || $rzpOrderId === '' || $rzpPaymentId === '' || $rzpSignature === '') {
            Response::error('Incomplete Razorpay verification payload.', 422);
        }

        $secret = (string)Config::get('razorpay.key_secret', '');
        if ($secret === '') {
            Response::error('Razorpay secret key is not configured on the server.', 500);
        }

        $expected = hash_hmac('sha256', $rzpOrderId . '|' . $rzpPaymentId, $secret);
        if (!hash_equals($expected, $rzpSignature)) {
            Response::error('Payment signature verification failed.', 400);
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        $order = null;
        try {
            $stmt = $pdo->prepare('SELECT * FROM orders WHERE order_number = ? AND razorpay_order_id = ? LIMIT 1 FOR UPDATE');
            $stmt->execute([$orderNumber, $rzpOrderId]);
            $order = $stmt->fetch();
            if (!$order) {
                $pdo->rollBack();
                Response::error('Order not found for Razorpay verification.', 404);
            }

            if ($order['payment_status'] === 'paid') {
                $pdo->commit();
                Response::ok([
                    'verified' => true,
                    'already_verified' => true,
                    'order_number' => $orderNumber,
                ]);
            }

            if ($order['order_status'] === 'cancelled') {
                $pdo->rollBack();
                Response::error('This order has been cancelled.', 422);
            }

            $pdo->prepare(
                'UPDATE orders SET payment_status = "paid", razorpay_payment_id = ?, order_status = "payment_confirmed" WHERE id = ?'
            )->execute([$rzpPaymentId, (int)$order['id']]);

            $pdo->prepare(
                'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, "payment_confirmed", ?, "Razorpay")'
            )->execute([(int)$order['id'], 'Payment confirmed via Razorpay (' . $rzpPaymentId . ').']);

            $itemsStmt = $pdo->prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?');
            $itemsStmt->execute([(int)$order['id']]);
            foreach ($itemsStmt->fetchAll() as $it) {
                self::applyPostOrderInventory($pdo, $it);
            }

            if (!empty($order['coupon_code'])) {
                $cStmt = $pdo->prepare('SELECT id, usage_limit, used_count FROM coupons WHERE code = ? LIMIT 1 FOR UPDATE');
                $cStmt->execute([$order['coupon_code']]);
                $couponRow = $cStmt->fetch();
                if ($couponRow && ($couponRow['usage_limit'] === null || (int)$couponRow['used_count'] < (int)$couponRow['usage_limit'])) {
                    $pdo->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?')
                        ->execute([(int)$couponRow['id']]);
                }
            }

            if (!empty($order['user_id'])) {
                $uCartStmt = $pdo->prepare('SELECT id FROM carts WHERE user_id = ? LIMIT 1');
                $uCartStmt->execute([(int)$order['user_id']]);
                $uCart = $uCartStmt->fetch();
                if ($uCart) {
                    $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ?')->execute([(int)$uCart['id']]);
                    $pdo->prepare('UPDATE carts SET coupon_code = NULL WHERE id = ?')->execute([(int)$uCart['id']]);
                }
            }
            $cart = CartController::resolveOrCreateCart(false);
            if ($cart) {
                $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ?')->execute([(int)$cart['id']]);
                $pdo->prepare('UPDATE carts SET coupon_code = NULL WHERE id = ?')->execute([(int)$cart['id']]);
            }
            $pdo->commit();
        } catch (Throwable) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error('Could not finalize verified order.', 500);
        }

        Mailer::notifyOrderPlaced($order);
        Response::ok(['verified' => true, 'order_number' => $orderNumber]);
    }

    private static function applyPostOrderInventory(PDO $pdo, array $item): void
    {
        if (empty($item['product_id'])) {
            return;
        }
        $pid = (int)$item['product_id'];
        $qty = max(1, (int)$item['quantity']);

        $stmt = $pdo->prepare('SELECT id, stock_status, stock_qty FROM products WHERE id = ? LIMIT 1 FOR UPDATE');
        $stmt->execute([$pid]);
        $prod = $stmt->fetch();
        if (!$prod) {
            return;
        }

        if ($prod['stock_status'] === 'in_stock') {
            $newQty = max(0, (int)$prod['stock_qty'] - $qty);
            $newStatus = $newQty === 0 ? 'out_of_stock' : 'in_stock';
            $pdo->prepare('UPDATE products SET sales_count = sales_count + ?, stock_qty = ?, stock_status = ? WHERE id = ?')
                ->execute([$qty, $newQty, $newStatus, $pid]);
            return;
        }

        $pdo->prepare('UPDATE products SET sales_count = sales_count + ? WHERE id = ?')
            ->execute([$qty, $pid]);
    }

    private static function createRazorpayOrder(string $receipt, float $amountInr): array
    {
        $keyId = (string)Config::get('razorpay.key_id', '');
        $keySecret = (string)Config::get('razorpay.key_secret', '');
        if ($keyId === '' || $keySecret === '') {
            Response::error('Razorpay keys are not configured yet.', 500);
        }

        $payload = json_encode([
            'amount' => (int)round($amountInr * 100),
            'currency' => 'INR',
            'receipt' => $receipt,
            'payment_capture' => 1,
        ]);

        $url = 'https://api.razorpay.com/v1/orders';
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $payload,
                CURLOPT_USERPWD => $keyId . ':' . $keySecret,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_TIMEOUT => 20,
            ]);
            $response = curl_exec($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
        } else {
            $authHeader = base64_encode($keyId . ':' . $keySecret);
            $ctx = stream_context_create([
                'http' => [
                    'method' => 'POST',
                    'header' => "Content-Type: application/json\r\nAuthorization: Basic {$authHeader}\r\n",
                    'content' => $payload,
                    'timeout' => 20,
                    'ignore_errors' => true,
                ],
            ]);
            $response = @file_get_contents($url, false, $ctx);
            $code = 200;
            if (!empty($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
                $code = (int)$m[1];
            }
        }

        $decoded = is_string($response) ? json_decode($response, true) : null;
        if ($code >= 300 || !is_array($decoded) || empty($decoded['id'])) {
            Response::error('Unable to initialize Razorpay order. Please try COD or try again later.', 502);
        }
        return $decoded;
    }
}
