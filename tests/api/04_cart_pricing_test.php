<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var HttpClient $client */
    $client = $ctx['client'];
    /** @var PDO $pdo */
    $pdo = $ctx['pdo'];

    $client->request('GET', '/api/bootstrap', null, ['actor' => 'cart_tester']);

    // Upload a genuine PNG for product 10 (Lithophane Frame) customization
    $pngTmp = $ctx['runtimeDir'] . '/cart_test.png';
    $im = imagecreatetruecolor(24, 24);
    imagepng($im, $pngTmp);
    imagedestroy($im);

    $up = $client->request('POST', '/api/uploads/customization', null, [
        'actor' => 'cart_tester',
        'multipart' => ['file' => new CURLFile($pngTmp, 'image/png', 'family.png')],
    ]);
    Assertions::assertStatus(201, $up, 'Upload customization image');
    $uploadedFile = $up['json']['file'] ?? [];

    // 1. Price tampering rejected/ignored; server recomputes base + customization deltas
    // Product 1: price 249, discount 199; colorway 'gold-silk' (+40), font_style 'script' (+50) => unit_base=199, unit_custom=90, total=289
    $add1 = $client->request('POST', '/api/cart/items', [
        'product_id' => 1,
        'quantity' => 2,
        'selected_color' => 'Burnt Orange & Charcoal',
        'unit_base_price' => 1.00,
        'unit_customization_price' => 0.00,
        'line_total' => 2.00,
        'customizations' => [
            'custom_name' => 'AARAV',
            'colorway' => 'gold-silk',
            'font_style' => 'script',
            'gift_note' => 'Happy Birthday!',
        ],
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(201, $add1, 'Add customized product 1 to cart');
    $item1 = $add1['json']['items'][0] ?? [];
    Assertions::assertEquals(199.0, $item1['unit_base_price'] ?? 0, 'Server ignores tampered base price');
    Assertions::assertEquals(90.0, $item1['unit_customization_price'] ?? 0, 'Server computes 40+50 customization delta');
    Assertions::assertEquals(578.0, $item1['line_total'] ?? 0, 'Server computes line_total = 289 * 2');

    // 2. Test multiselect + upload types: Product 8 (multiselect) & Product 10 (image_upload, size, color, text, file_upload)
    $badMulti = $client->request('POST', '/api/cart/items', [
        'product_id' => 8,
        'quantity' => 1,
        'customizations' => [
            'desk_modules' => ['watch-cradle', 'hacked-free-module'],
            'desk_color' => 'terracotta-sand',
        ],
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(422, $badMulti, 'Unknown multiselect option rejected with 422');

    // Required multiselect test via temporary field on Product 8
    $pdo->prepare("UPDATE product_customization_fields SET is_required = 1 WHERE product_id = 8 AND field_key = 'desk_modules'")->execute();
    $emptyReqMulti = $client->request('POST', '/api/cart/items', [
        'product_id' => 8,
        'quantity' => 1,
        'customizations' => [
            'desk_modules' => [],
            'desk_color' => 'terracotta-sand',
        ],
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(422, $emptyReqMulti, 'Required multiselect with empty selection rejected with 422');
    $pdo->prepare("UPDATE product_customization_fields SET is_required = 0 WHERE product_id = 8 AND field_key = 'desk_modules'")->execute();

    // Valid multiselect add
    $goodMulti = $client->request('POST', '/api/cart/items', [
        'product_id' => 8,
        'quantity' => 1,
        'customizations' => [
            'desk_modules' => ['watch-cradle', 'card-stand'], // 180 + 120 = 300
            'desk_color' => 'terracotta-sand',
            'desk_monogram' => 'STUDIO', // +80
        ],
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(201, $goodMulti, 'Valid multiselect added to cart');
    $multiItem = $goodMulti['json']['items'][1] ?? [];
    Assertions::assertEquals(380.0, $multiItem['unit_customization_price'] ?? 0, 'Multiselect + monogram customization delta = 380');

    // 3. stored_path spoofing rejected in Pricing::computeProductCustomization
    $spoofPath = $client->request('POST', '/api/cart/items', [
        'product_id' => 10,
        'quantity' => 1,
        'customizations' => [
            'litho_size' => '15x15',
            'stand_color' => 'bronze',
        ],
        'uploaded_files' => [
            'litho_photo' => ['stored_path' => 'inquiries/2026-11/00000000000000000000000000000000.png', 'original_name' => 'x.png'],
        ],
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(422, $spoofPath, 'Cross-bucket / nonexistent stored_path rejected with 422');

    // Valid upload customization item (Product 10)
    $add10 = $client->request('POST', '/api/cart/items', [
        'product_id' => 10,
        'quantity' => 1,
        'selected_color' => 'Bronze Stand',
        'customizations' => [
            'litho_size' => '20x20', // +450
            'stand_color' => 'bronze',
            'litho_dedication' => 'Forever', // +50
        ],
        'uploaded_files' => [
            'litho_photo' => $uploadedFile,
        ],
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(201, $add10, 'Add product 10 with uploaded file');
    $item10 = $add10['json']['items'][2] ?? [];
    $item10Id = (int)($item10['id'] ?? 0);
    Assertions::assertEquals(500.0, $item10['unit_customization_price'] ?? 0, 'Product 10 customization delta = 500');

    // 4. updateItem with selected_color only preserves existing customizations & uploaded_files
    $patchColor = $client->request('PATCH', "/api/cart/items/{$item10Id}", [
        'selected_color' => 'Charcoal Stand',
    ], ['actor' => 'cart_tester']);
    Assertions::assertStatus(200, $patchColor, 'PATCH selected_color preserves customizations and uploads');
    $patched10 = $patchColor['json']['items'][2] ?? [];
    Assertions::assertSame('Charcoal Stand', $patched10['selected_color'] ?? null, 'selected_color updated');
    Assertions::assertTrue(!empty($patched10['uploaded_files']['litho_photo']['stored_path']), 'uploaded_files preserved');
    Assertions::assertEquals(500.0, $patched10['unit_customization_price'] ?? 0, 'customization price preserved');

    // 5. Live price sync in fetchCartPayload when admin edits product price
    $pdo->prepare('UPDATE products SET discount_price_inr = 899.00 WHERE id = 10')->execute();
    $syncedCart = $client->request('GET', '/api/cart', null, ['actor' => 'cart_tester']);
    Assertions::assertStatus(200, $syncedCart, 'GET /api/cart live price sync');
    Assertions::assertEquals(899.0, $syncedCart['json']['items'][2]['unit_base_price'] ?? 0, 'Cart live syncs updated product base price');
    $pdo->prepare('UPDATE products SET discount_price_inr = 949.00 WHERE id = 10')->execute();

    // 6. updateItem guards: out_of_stock (422) and unpublished/deleted (404, NOT 500 TypeError)
    $pdo->prepare("UPDATE products SET stock_status = 'out_of_stock' WHERE id = 10")->execute();
    $oosPatch = $client->request('PATCH', "/api/cart/items/{$item10Id}", ['quantity' => 2], ['actor' => 'cart_tester']);
    Assertions::assertStatus(422, $oosPatch, 'updateItem rejects out_of_stock product with 422');

    $pdo->prepare("UPDATE products SET stock_status = 'made_to_order', is_published = 0 WHERE id = 10")->execute();
    $unpubPatch = $client->request('PATCH', "/api/cart/items/{$item10Id}", ['quantity' => 2], ['actor' => 'cart_tester']);
    Assertions::assertStatus(404, $unpubPatch, 'updateItem returns 404 (not 500 TypeError) for unpublished product');
    $pdo->prepare('UPDATE products SET is_published = 1 WHERE id = 10')->execute();

    // 7. Coupon validation (WELCOME10 cap 300, AAKAARAM150, expired/future/min-order)
    $cpn1 = $client->request('POST', '/api/cart/coupon', ['code' => 'WELCOME10'], ['actor' => 'cart_tester']);
    Assertions::assertStatus(200, $cpn1, 'Apply WELCOME10 coupon');
    Assertions::assertSame('WELCOME10', $cpn1['json']['summary']['applied_coupon'] ?? null, 'WELCOME10 applied');
    Assertions::assertEquals(300.0, $cpn1['json']['summary']['discount_inr'] ?? 0, 'WELCOME10 capped at 300 INR');

    // Insert temporary expired and future coupons to verify validation
    $pdo->exec("INSERT INTO coupons (code, description, discount_type, discount_value, min_order_inr, expires_at, is_active) VALUES ('EXPIRED99', 'Expired', 'fixed', 100, 0, DATE_SUB(NOW(), INTERVAL 1 DAY), 1)");
    $pdo->exec("INSERT INTO coupons (code, description, discount_type, discount_value, min_order_inr, starts_at, is_active) VALUES ('FUTURE99', 'Future', 'fixed', 100, 0, DATE_ADD(NOW(), INTERVAL 1 DAY), 1)");

    $expRes = $client->request('POST', '/api/cart/coupon', ['code' => 'EXPIRED99'], ['actor' => 'cart_tester']);
    Assertions::assertStatus(422, $expRes, 'Expired coupon rejected with 422');

    $futRes = $client->request('POST', '/api/cart/coupon', ['code' => 'FUTURE99'], ['actor' => 'cart_tester']);
    Assertions::assertStatus(422, $futRes, 'Not-yet-started coupon rejected with 422');

    $pdo->exec("DELETE FROM coupons WHERE code IN ('EXPIRED99', 'FUTURE99')");
};
