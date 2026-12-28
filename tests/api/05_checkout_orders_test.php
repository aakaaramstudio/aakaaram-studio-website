<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var HttpClient $client */
    $client = $ctx['client'];
    /** @var PDO $pdo */
    $pdo = $ctx['pdo'];

    $client->request('GET', '/api/bootstrap', null, ['actor' => 'buyer1']);
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'buyer2']);

    // Use Product 4 (in_stock, stock_qty=14) -> set stock_qty=3 for deterministic boundary testing
    $pdo->prepare("UPDATE products SET stock_qty = 3, stock_status = 'in_stock', sales_count = 0 WHERE id = 4")->execute();

    // Add quantity 3 of product 4
    $add4 = $client->request('POST', '/api/cart/items', ['product_id' => 4, 'quantity' => 3], ['actor' => 'buyer1']);
    Assertions::assertStatus(201, $add4, 'Add 3 units of product 4');

    // Attempt quantity > stock_qty directly via addItem
    $overAdd = $client->request('POST', '/api/cart/items', ['product_id' => 4, 'quantity' => 1], ['actor' => 'buyer1']);
    Assertions::assertStatus(422, $overAdd, 'addItem blocks exceeding in_stock stock_qty');

    $addrPayload = [
        'customer_name' => 'Rohan Desai',
        'customer_email' => 'rohan.desai@example.com',
        'customer_phone' => '+91 98250 11223',
        'address_line1' => '22 Satellite Road',
        'city' => 'Ahmedabad',
        'state' => 'Gujarat',
        'pin_code' => '380015',
    ];

    // 1. R3 default payment gating: manual_upi & razorpay disabled by default
    $disUpi = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'manual_upi',
        'upi_utr_reference' => 'UTR1234567',
    ]), ['actor' => 'buyer1']);
    Assertions::assertStatus(422, $disUpi, 'Disabled manual_upi rejected with 422');

    $disRzp = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'razorpay',
    ]), ['actor' => 'buyer1']);
    Assertions::assertStatus(422, $disRzp, 'Disabled razorpay rejected with 422');

    // Race / concurrent stock reduction before placeOrder -> must return 422 cleanly inside transaction
    $pdo->prepare('UPDATE products SET stock_qty = 2 WHERE id = 4')->execute();
    $insufficient = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'cod',
    ]), ['actor' => 'buyer1']);
    Assertions::assertStatus(422, $insufficient, 'placeOrder returns 422 when stock_qty < cart quantity');
    $pdo->prepare('UPDATE products SET stock_qty = 3 WHERE id = 4')->execute();

    // Place valid COD order for all 3 units -> flips stock_status to 'out_of_stock' at 0
    $codOrder = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'cod',
    ]), ['actor' => 'buyer1']);
    Assertions::assertStatus(201, $codOrder, 'Place COD order succeeds');
    $codOrderNo = (string)($codOrder['json']['order']['order_number'] ?? '');
    $codOrderId = (int)($codOrder['json']['order']['id'] ?? 0);
    Assertions::assertTrue($codOrderNo !== '', 'COD order_number returned');

    $p4After = $pdo->query('SELECT stock_qty, stock_status, sales_count FROM products WHERE id = 4')->fetch();
    Assertions::assertSame(0, (int)$p4After['stock_qty'], 'in_stock stock_qty decrements to 0');
    Assertions::assertSame('out_of_stock', $p4After['stock_status'], 'in_stock flips to out_of_stock when stock_qty hits 0');
    Assertions::assertSame(3, (int)$p4After['sales_count'], 'sales_count incremented by 3');

    // 2. Admin toggles manual_upi_enabled -> customer places manual_upi order on made_to_order product 9 (with limited coupon)
    $pdo->exec("INSERT INTO coupons (code, description, discount_type, discount_value, min_order_inr, usage_limit, used_count, is_active) VALUES ('ONEUSE', 'One use only', 'fixed', 100, 100, 1, 0, 1)");
    $getSettings = $client->request('GET', '/api/admin/settings', null, ['actor' => 'admin']);
    $paySettings = $getSettings['json']['settings']['payment'] ?? [];
    $paySettings['manual_upi_enabled'] = true;
    $saveSettings = $client->request('PUT', '/api/admin/settings', ['payment' => $paySettings], ['actor' => 'admin']);
    Assertions::assertStatus(200, $saveSettings, 'Admin enables manual_upi');

    // Product 1 is made_to_order (stock_qty=50)
    $pdo->prepare('UPDATE products SET sales_count = 0 WHERE id = 1')->execute();
    $client->request('POST', '/api/cart/items', [
        'product_id' => 1,
        'quantity' => 2,
        'customizations' => [
            'custom_name' => 'MEERA',
            'colorway' => 'ivory-bronze',
            'font_style' => 'modern-sans',
        ],
    ], ['actor' => 'buyer2']);
    $client->request('POST', '/api/cart/coupon', ['code' => 'ONEUSE'], ['actor' => 'buyer2']);

    $noUtr = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'manual_upi',
        'upi_utr_reference' => '123',
    ]), ['actor' => 'buyer2']);
    Assertions::assertStatus(422, $noUtr, 'manual_upi requires >=6 char UTR');

    $upiOrder = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'manual_upi',
        'upi_utr_reference' => 'UPI9988776655',
    ]), ['actor' => 'buyer2']);
    Assertions::assertStatus(201, $upiOrder, 'manual_upi order succeeds');
    $upiOrderId = (int)($upiOrder['json']['order']['id'] ?? 0);
    Assertions::assertSame('awaiting_verification', $upiOrder['json']['order']['payment_status'] ?? null, 'manual_upi sets awaiting_verification');

    // made_to_order product stock_qty must NOT decrement, sales_count must increment
    $p1After = $pdo->query('SELECT stock_qty, stock_status, sales_count FROM products WHERE id = 1')->fetch();
    Assertions::assertSame(50, (int)$p1After['stock_qty'], 'made_to_order stock_qty unchanged');
    Assertions::assertSame('made_to_order', $p1After['stock_status'], 'made_to_order status unchanged');
    Assertions::assertSame(2, (int)$p1After['sales_count'], 'made_to_order sales_count incremented');

    // Second order attempting exhausted ONEUSE coupon must fail with 422 (atomic check)
    $client->request('POST', '/api/cart/items', [
        'product_id' => 1,
        'quantity' => 1,
        'customizations' => [
            'custom_name' => 'MEERA2',
            'colorway' => 'ivory-bronze',
            'font_style' => 'modern-sans',
        ],
    ], ['actor' => 'buyer2']);
    $client->request('POST', '/api/cart/coupon', ['code' => 'ONEUSE'], ['actor' => 'buyer2']); // already used_count=1 -> 422 at applyCoupon too
    $pdo->prepare('UPDATE carts SET coupon_code = "ONEUSE" WHERE cart_token = ?')->execute([$client->getCartToken('buyer2')]);
    $exhaustedOrder = $client->request('POST', '/api/checkout/place-order', array_merge($addrPayload, [
        'payment_method' => 'order_request',
    ]), ['actor' => 'buyer2']);
    Assertions::assertStatus(422, $exhaustedOrder, 'Exhausted coupon blocked atomically in placeOrder');

    // Clear buyer2 cart & restore manual_upi_enabled=false
    $client->request('POST', '/api/cart/coupon', ['code' => ''], ['actor' => 'buyer2']);
    $paySettings['manual_upi_enabled'] = false;
    $client->request('PUT', '/api/admin/settings', ['payment' => $paySettings], ['actor' => 'admin']);

    // 3. Razorpay verifyRazorpay() idempotency test (offline-safe DB fixture + real HMAC-SHA256)
    $pdo->prepare("UPDATE products SET stock_qty = 5, stock_status = 'in_stock', sales_count = 0 WHERE id = 4")->execute();
    $rzpOrderNo = 'AAK-TEST-RZP01';
    $rzpOrderId = 'order_test_rzp_001';
    $rzpPayId = 'pay_test_rzp_001';
    $pdo->prepare(
        'INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, shipping_address_json, subtotal_inr, total_inr, payment_method, payment_status, razorpay_order_id, order_status)
         VALUES (?, "Rohan", "rohan@example.com", "9825011223", "{}", 2598.00, 2598.00, "razorpay", "pending", ?, "order_placed")'
    )->execute([$rzpOrderNo, $rzpOrderId]);
    $rzpDbId = (int)$pdo->lastInsertId();
    $pdo->prepare(
        'INSERT INTO order_items (order_id, product_id, sku, product_name, unit_base_price, customization_price, quantity, line_total)
         VALUES (?, 4, "AAK-REL-004", "Ganesha Idol", 1299.00, 0.00, 2, 2598.00)'
    )->execute([$rzpDbId]);

    $badSig = $client->request('POST', '/api/checkout/verify-razorpay', [
        'order_number' => $rzpOrderNo,
        'razorpay_order_id' => $rzpOrderId,
        'razorpay_payment_id' => $rzpPayId,
        'razorpay_signature' => str_repeat('0', 64),
    ], ['actor' => 'buyer1']);
    Assertions::assertStatus(400, $badSig, 'Invalid Razorpay signature rejected with 400');

    $validSig = hash_hmac('sha256', $rzpOrderId . '|' . $rzpPayId, $ctx['razorpaySecret']);
    $v1 = $client->request('POST', '/api/checkout/verify-razorpay', [
        'order_number' => $rzpOrderNo,
        'razorpay_order_id' => $rzpOrderId,
        'razorpay_payment_id' => $rzpPayId,
        'razorpay_signature' => $validSig,
    ], ['actor' => 'buyer1']);
    Assertions::assertStatus(200, $v1, 'Valid Razorpay signature verified');
    Assertions::assertSame(true, $v1['json']['verified'] ?? null, 'verified=true');

    $v2 = $client->request('POST', '/api/checkout/verify-razorpay', [
        'order_number' => $rzpOrderNo,
        'razorpay_order_id' => $rzpOrderId,
        'razorpay_payment_id' => $rzpPayId,
        'razorpay_signature' => $validSig,
    ], ['actor' => 'buyer1']);
    Assertions::assertStatus(200, $v2, 'Repeat verifyRazorpay returns 200 idempotently');
    Assertions::assertSame(true, $v2['json']['already_verified'] ?? null, 'Repeat verifyRazorpay sets already_verified=true');

    $p4Rzp = $pdo->query('SELECT stock_qty, sales_count FROM products WHERE id = 4')->fetch();
    Assertions::assertSame(3, (int)$p4Rzp['stock_qty'], 'verifyRazorpay decremented stock_qty ONCE (5 - 2 = 3)');
    Assertions::assertSame(2, (int)$p4Rzp['sales_count'], 'verifyRazorpay incremented sales_count ONCE (2)');
    $histCount = (int)$pdo->query("SELECT COUNT(*) FROM order_status_history WHERE order_id = {$rzpDbId} AND status = 'payment_confirmed'")->fetchColumn();
    Assertions::assertSame(1, $histCount, 'Only 1 payment_confirmed history entry created');

    // 4. 9-stage transitions & cancellation stock restoration
    $badStage = $client->request('PUT', "/api/admin/orders/{$rzpDbId}", [
        'order_status' => 'teleported_to_mars',
    ], ['actor' => 'admin']);
    Assertions::assertStatus(422, $badStage, 'Invalid order_status returns 422');

    $stages = ['processing', 'printing_in_progress', 'quality_check', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
    foreach ($stages as $stg) {
        $upd = $client->request('PUT', "/api/admin/orders/{$rzpDbId}", [
            'order_status' => $stg,
            'tracking_number' => $stg === 'shipped' ? 'DTDC-998877' : '',
            'courier_name' => $stg === 'shipped' ? 'DTDC' : '',
        ], ['actor' => 'admin']);
        Assertions::assertStatus(200, $upd, "Transition to {$stg}");
        Assertions::assertSame($stg, $upd['json']['order']['order_status'] ?? null, "Order status updated to {$stg}");
    }

    // Cannot cancel delivered order
    $cancelDeliv = $client->request('PUT', "/api/admin/orders/{$rzpDbId}", ['order_status' => 'cancelled'], ['actor' => 'admin']);
    Assertions::assertStatus(422, $cancelDeliv, 'Delivered order cannot be cancelled');

    // Cancel the COD order ($codOrderId, 3 units of product 4 which had stock=3, status=in_stock right now? Wait: earlier COD set stock=0 out_of_stock, then Rzp test set stock=5 and decremented to 3. Let's test out_of_stock -> in_stock restoration directly!)
    $pdo->prepare("UPDATE products SET stock_qty = 0, stock_status = 'out_of_stock', sales_count = 3 WHERE id = 4")->execute();
    $cancelCod = $client->request('PUT', "/api/admin/orders/{$codOrderId}", ['order_status' => 'cancelled'], ['actor' => 'admin']);
    Assertions::assertStatus(200, $cancelCod, 'Admin cancels non-delivered COD order');

    $p4Restored = $pdo->query('SELECT stock_qty, stock_status, sales_count FROM products WHERE id = 4')->fetch();
    Assertions::assertSame(3, (int)$p4Restored['stock_qty'], 'Cancel restores stock_qty (+3)');
    Assertions::assertSame('in_stock', $p4Restored['stock_status'], 'Cancel flips out_of_stock back to in_stock');
    Assertions::assertSame(0, (int)$p4Restored['sales_count'], 'Cancel restores sales_count (-3)');

    // Repeat cancel must NOT double-restore stock; reopening cancelled must fail 422
    $reCancel = $client->request('PUT', "/api/admin/orders/{$codOrderId}", ['order_status' => 'cancelled'], ['actor' => 'admin']);
    Assertions::assertStatus(200, $reCancel, 'Idempotent cancel update');
    $p4Still = $pdo->query('SELECT stock_qty, sales_count FROM products WHERE id = 4')->fetch();
    Assertions::assertSame(3, (int)$p4Still['stock_qty'], 'Stock not double-restored on repeat cancel');

    $reopen = $client->request('PUT', "/api/admin/orders/{$codOrderId}", ['order_status' => 'processing'], ['actor' => 'admin']);
    Assertions::assertStatus(422, $reopen, 'Cancelled order cannot be reopened');

    // Cancelling a made_to_order order restores sales_count without altering stock_qty
    $cancelMto = $client->request('PUT', "/api/admin/orders/{$upiOrderId}", ['order_status' => 'cancelled'], ['actor' => 'admin']);
    Assertions::assertStatus(200, $cancelMto, 'Admin cancels made_to_order order');
    $p1Restored = $pdo->query('SELECT stock_qty, stock_status, sales_count FROM products WHERE id = 1')->fetch();
    Assertions::assertSame(50, (int)$p1Restored['stock_qty'], 'Cancel made_to_order does NOT alter stock_qty');
    Assertions::assertSame('made_to_order', $p1Restored['stock_status'], 'made_to_order status preserved');
    Assertions::assertSame(0, (int)$p1Restored['sales_count'], 'Cancel made_to_order restores sales_count (-2)');

    // 5. OrderController::show() & trackPublic() phone suffix matching & rate limiting
    $show10 = $client->request('GET', "/api/orders/{$codOrderNo}?contact=9825011223", null, ['actor' => 'guest']);
    Assertions::assertStatus(200, $show10, 'OrderController::show matches 10-digit phone against +91 DB phone');

    $trackPlus91 = $client->request('GET', "/api/orders/track?order_number={$codOrderNo}&contact=" . urlencode('+91 98250 11223'), null, ['actor' => 'guest']);
    Assertions::assertStatus(200, $trackPlus91, 'trackPublic matches +91 phone');

    $wrongContact = $client->request('GET', "/api/orders/{$codOrderNo}?contact=9999900000", null, ['actor' => 'guest']);
    Assertions::assertStatus(403, $wrongContact, 'Wrong contact returns 403');

    // Rate limiter test on order_show (25 hits succeed, 26th -> 429)
    $pdo->exec("DELETE FROM rate_limits WHERE rate_key LIKE 'order_show:%'");
    for ($i = 0; $i < 25; $i++) {
        $r = $client->request('GET', "/api/orders/{$codOrderNo}?contact=9825011223", null, ['actor' => 'guest']);
        Assertions::assertStatus(200, $r, 'order_show within rate limit');
    }
    $rlShow = $client->request('GET', "/api/orders/{$codOrderNo}?contact=9825011223", null, ['actor' => 'guest']);
    Assertions::assertStatus(429, $rlShow, 'order_show enforces 429 rate limit');
    $pdo->exec("DELETE FROM rate_limits WHERE rate_key LIKE 'order_show:%'");

    // RateLimiter pruning verification (direct unit check using test config)
    $pdo->exec("INSERT INTO rate_limits (rate_key, hits, window_start) VALUES ('expired_prune_test:1', 5, 100)");
    $pruned = false;
    for ($i = 0; $i < 400; $i++) {
        $client->request('GET', "/api/orders/{$codOrderNo}?contact=9825011223", null, ['actor' => 'guest']);
        if ($i % 20 === 0) {
            $pdo->exec("DELETE FROM rate_limits WHERE rate_key LIKE 'order_show:%'");
        }
        $chkPrune = $pdo->query("SELECT COUNT(*) FROM rate_limits WHERE rate_key = 'expired_prune_test:1'")->fetchColumn();
        if ((int)$chkPrune === 0) {
            $pruned = true;
            break;
        }
    }
    Assertions::assertTrue($pruned, 'RateLimiter periodically prunes expired rate_limits rows');
    $pdo->exec("DELETE FROM rate_limits WHERE rate_key LIKE 'order_show:%' OR rate_key = 'expired_prune_test:1'");

    // Cleanup temporary coupon & restore product 4 stock
    $pdo->exec("DELETE FROM coupons WHERE code = 'ONEUSE'");
    $pdo->prepare("UPDATE products SET stock_qty = 14, stock_status = 'in_stock' WHERE id = 4")->execute();
};
