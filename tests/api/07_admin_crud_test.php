<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var HttpClient $client */
    $client = $ctx['client'];
    /** @var PDO $pdo */
    $pdo = $ctx['pdo'];

    // 1. Category CRUD + 409 duplicate slug + 404 unknown + 422 non-empty delete
    $catCreate = $client->request('POST', '/api/admin/categories', [
        'name' => 'Test Architectural Models',
        'slug' => 'test-arch-models',
        'sort_order' => 11,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(201, $catCreate, 'Admin creates category');
    $catId = (int)($catCreate['json']['id'] ?? 0);

    $catDup = $client->request('POST', '/api/admin/categories', [
        'name' => 'Duplicate Slug',
        'slug' => 'test-arch-models',
    ], ['actor' => 'admin']);
    Assertions::assertStatus(409, $catDup, 'Duplicate category slug returns 409');

    $cat404 = $client->request('PUT', '/api/admin/categories/999999', ['name' => 'Nope'], ['actor' => 'admin']);
    Assertions::assertStatus(404, $cat404, 'Updating unknown category returns 404');

    $catNonEmpty = $client->request('DELETE', '/api/admin/categories/1', null, ['actor' => 'admin']);
    Assertions::assertStatus(422, $catNonEmpty, 'Deleting category with products returns 422');

    // 2. Product CRUD: single is_primary=1, related_product_ids, discount_price_inr normalization, 404
    $prodCreate = $client->request('POST', '/api/admin/products', [
        'category_id' => $catId,
        'sku' => 'AAK-TEST-901',
        'name' => 'Test Studio Prototype',
        'slug' => 'test-studio-prototype',
        'description' => 'Detailed test prototype description.',
        'price_inr' => 1000,
        'discount_price_inr' => 0,
        'stock_status' => 'in_stock',
        'stock_qty' => 5,
        'images' => [
            ['image_url' => '/assets/images/prod-temple.jpg', 'alt_text' => 'First', 'is_primary' => false],
            ['image_url' => '/assets/images/prod-flexi.jpg', 'alt_text' => 'Second Primary', 'is_primary' => true],
            ['image_url' => '/assets/images/prod-keychain.jpg', 'alt_text' => 'Third', 'is_primary' => true],
        ],
        'related_product_ids' => [1, 2, 3],
        'tags' => ['Prototype', 'TestTag'],
    ], ['actor' => 'admin']);
    Assertions::assertStatus(201, $prodCreate, 'Admin creates product');
    $prodId = (int)($prodCreate['json']['id'] ?? 0);

    $prodDetail = $client->request('GET', "/api/admin/products/{$prodId}", null, ['actor' => 'admin']);
    Assertions::assertStatus(200, $prodDetail, 'Admin fetches product detail');
    $pObj = $prodDetail['json']['product'] ?? [];
    Assertions::assertTrue(array_key_exists('discount_price_inr', $pObj), 'Admin product detail includes discount_price_inr key');
    Assertions::assertSame(null, $pObj['discount_price_inr'], 'discount_price_inr=0 normalized to null');
    Assertions::assertSame([1, 2, 3], $pObj['related_product_ids'] ?? [], 'related_product_ids persisted');

    // Verify ONLY ONE image has is_primary=1, and specifically index 1 ('Second Primary')
    $primRows = $pdo->query("SELECT sort_order, is_primary FROM product_images WHERE product_id = {$prodId} ORDER BY sort_order ASC")->fetchAll();
    Assertions::assertSame(0, (int)$primRows[0]['is_primary'], 'Image 0 is NOT forced primary');
    Assertions::assertSame(1, (int)$primRows[1]['is_primary'], 'Explicitly marked image 1 is primary');
    Assertions::assertSame(0, (int)$primRows[2]['is_primary'], 'At most one image is primary');

    $badDiscount = $client->request('PUT', "/api/admin/products/{$prodId}", [
        'category_id' => $catId,
        'sku' => 'AAK-TEST-901',
        'name' => 'Test Studio Prototype',
        'description' => 'Detailed test prototype description.',
        'price_inr' => 1000,
        'discount_price_inr' => 1200,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(422, $badDiscount, 'discount_price_inr >= price_inr rejected with 422');

    $prod404 = $client->request('PUT', '/api/admin/products/999999', [
        'category_id' => $catId,
        'sku' => 'NOPE',
        'name' => 'Nope',
        'description' => 'Nope',
        'price_inr' => 100,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(404, $prod404, 'Updating unknown product returns 404');

    // 2b. Empty-string slug & field_key fallback + partial PUT preserves specifications_json
    $autoSlugCreate = $client->request('POST', '/api/admin/products', [
        'category_id' => $catId,
        'sku' => 'AAK-TEST-902',
        'name' => 'Architectural Terrace Planter',
        'slug' => '',
        'description' => 'Testing empty slug and field_key derivation.',
        'price_inr' => 1499,
        'available_colors' => ['Warm Ivory', 'Burnt Orange'],
        'shipping_info' => 'Ships in 5 days',
        'specifications' => ['layer_height' => '0.16mm', 'infill' => '25%'],
        'is_customizable' => true,
        'customization_fields' => [
            ['label' => 'Engraving Text', 'field_key' => '', 'field_type' => 'text'],
            ['label' => '---', 'field_key' => '', 'field_type' => 'text'],
        ],
    ], ['actor' => 'admin']);
    Assertions::assertStatus(201, $autoSlugCreate, 'Admin creates product with empty slug & field_key');
    $autoProdId = (int)($autoSlugCreate['json']['id'] ?? 0);
    Assertions::assertSame('architectural-terrace-planter', $autoSlugCreate['json']['slug'] ?? null, 'Empty slug derives from product name (not item-*)');

    $autoDetail = $client->request('GET', "/api/admin/products/{$autoProdId}", null, ['actor' => 'admin']);
    Assertions::assertStatus(200, $autoDetail, 'Fetch auto-slugged product detail');
    $autoProd = $autoDetail['json']['product'] ?? [];
    Assertions::assertSame('architectural-terrace-planter', $autoProd['slug'] ?? null, 'Persisted slug matches derived name slug');
    Assertions::assertSame('engraving_text', $autoProd['customization_fields'][0]['field_key'] ?? null, 'Empty field_key derives from field label');
    Assertions::assertSame('field_2', $autoProd['customization_fields'][1]['field_key'] ?? null, 'Non-alphanumeric label falls back to field_2');
    Assertions::assertSame(['layer_height' => '0.16mm', 'infill' => '25%'], $autoProd['specifications'] ?? null, 'Initial specifications persisted');

    $partialPut = $client->request('PUT', "/api/admin/products/{$autoProdId}", [
        'category_id' => $catId,
        'sku' => 'AAK-TEST-902',
        'name' => 'Architectural Terrace Planter V2',
        'slug' => '',
        'description' => 'Updated description without specifications key.',
        'price_inr' => 1599,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(200, $partialPut, 'Partial PUT omitting specifications succeeds');
    Assertions::assertSame('architectural-terrace-planter-v2', $partialPut['json']['slug'] ?? null, 'PUT with empty slug derives from updated name');

    $afterPartial = $client->request('GET', "/api/admin/products/{$autoProdId}", null, ['actor' => 'admin']);
    Assertions::assertStatus(200, $afterPartial, 'Fetch product after partial PUT');
    $afterObj = $afterPartial['json']['product'] ?? [];
    Assertions::assertSame(['layer_height' => '0.16mm', 'infill' => '25%'], $afterObj['specifications'] ?? null, 'PUT omitting specifications preserves existing specifications_json');
    Assertions::assertSame(['Warm Ivory', 'Burnt Orange'], $afterObj['available_colors'] ?? null, 'PUT omitting available_colors preserves existing colors');
    Assertions::assertSame('Ships in 5 days', $afterObj['shipping_info'] ?? null, 'PUT omitting shipping_info preserves existing shipping_info');

    // Delete created products & category
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/products/{$autoProdId}", null, ['actor' => 'admin']), 'Delete auto-slug test product');
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/products/{$prodId}", null, ['actor' => 'admin']), 'Delete test product');
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/categories/{$catId}", null, ['actor' => 'admin']), 'Delete empty test category');

    // 3. Coupon CRUD + 409 duplicate + 404 unknown
    $cpnCreate = $client->request('POST', '/api/admin/coupons', [
        'code' => 'ADMIN50',
        'discount_type' => 'fixed',
        'discount_value' => 50,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(201, $cpnCreate, 'Admin creates coupon');
    $cpnId = (int)($cpnCreate['json']['id'] ?? 0);

    $cpnDup = $client->request('POST', '/api/admin/coupons', [
        'code' => 'ADMIN50',
        'discount_type' => 'fixed',
        'discount_value' => 50,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(409, $cpnDup, 'Duplicate coupon code returns 409');

    $cpn404 = $client->request('PUT', '/api/admin/coupons/999999', ['code' => 'X', 'discount_value' => 10], ['actor' => 'admin']);
    Assertions::assertStatus(404, $cpn404, 'Unknown coupon update returns 404');
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/coupons/{$cpnId}", null, ['actor' => 'admin']), 'Delete test coupon');

    // 4. Banner CRUD + DELETE /api/admin/banners/{id}
    $banCreate = $client->request('POST', '/api/admin/banners', [
        'slot' => 'announcement',
        'title' => 'Free Pan-India Shipping Above ₹999',
        'is_active' => true,
        'sort_order' => 1,
    ], ['actor' => 'admin']);
    Assertions::assertStatus(201, $banCreate, 'Admin creates banner');
    $banId = (int)($banCreate['json']['id'] ?? 0);
    Assertions::assertStatus(404, $client->request('PUT', '/api/admin/banners/999999', ['slot' => 'announcement', 'title' => 'Missing'], ['actor' => 'admin']), 'PUT missing banner returns 404');
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/banners/{$banId}", null, ['actor' => 'admin']), 'DELETE banner succeeds');
    Assertions::assertStatus(404, $client->request('DELETE', "/api/admin/banners/{$banId}", null, ['actor' => 'admin']), 'DELETE missing banner returns 404');

    // 5. Contact messages & Newsletter subscribers admin endpoints
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'guest_contact']);
    Assertions::assertStatus(201, $client->request('POST', '/api/contact', [
        'name' => 'Vikram Rao',
        'email' => 'vikram@example.com',
        'subject' => 'Bulk Corporate Gifts',
        'message' => 'Looking for 100 custom keychains.',
    ], ['actor' => 'guest_contact']), 'Public contact submit');

    Assertions::assertStatus(201, $client->request('POST', '/api/newsletter', [
        'email' => 'sub.test@example.com',
    ], ['actor' => 'guest_contact']), 'Public newsletter subscribe');

    $subs = $client->request('GET', '/api/admin/subscribers', null, ['actor' => 'admin']);
    Assertions::assertStatus(200, $subs, 'GET /api/admin/subscribers');
    $msgId = (int)($subs['json']['contact_messages'][0]['id'] ?? 0);
    $subId = (int)($subs['json']['subscribers'][0]['id'] ?? 0);
    Assertions::assertTrue($msgId > 0 && $subId > 0, 'Contact message and subscriber listed');

    Assertions::assertStatus(422, $client->request('PUT', "/api/admin/contact-messages/{$msgId}", ['status' => 'bogus'], ['actor' => 'admin']), 'Invalid contact status rejected 422');
    Assertions::assertStatus(200, $client->request('PUT', "/api/admin/contact-messages/{$msgId}", ['status' => 'replied'], ['actor' => 'admin']), 'Update contact status to replied');
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/contact-messages/{$msgId}", null, ['actor' => 'admin']), 'Delete contact message');
    Assertions::assertStatus(404, $client->request('DELETE', "/api/admin/contact-messages/{$msgId}", null, ['actor' => 'admin']), 'Delete missing contact message returns 404');
    Assertions::assertStatus(200, $client->request('DELETE', "/api/admin/subscribers/{$subId}", null, ['actor' => 'admin']), 'Delete subscriber');
    Assertions::assertStatus(404, $client->request('DELETE', "/api/admin/subscribers/{$subId}", null, ['actor' => 'admin']), 'Delete missing subscriber returns 404');

    // 6. Admin inquiry update validation (404 unknown, 422 invalid status, 422 quoted<=0)
    $inqId = (int)$pdo->query('SELECT id FROM custom_inquiries ORDER BY id DESC LIMIT 1')->fetchColumn();
    Assertions::assertTrue($inqId > 0, 'Inquiry exists from suite 06');

    Assertions::assertStatus(404, $client->request('PUT', '/api/admin/inquiries/999999', ['status' => 'reviewing'], ['actor' => 'admin']), 'Unknown inquiry returns 404');
    Assertions::assertStatus(422, $client->request('PUT', "/api/admin/inquiries/{$inqId}", ['status' => 'invalid_stage'], ['actor' => 'admin']), 'Invalid inquiry status returns 422');
    Assertions::assertStatus(422, $client->request('PUT', "/api/admin/inquiries/{$inqId}", ['status' => 'quoted', 'quoted_amount_inr' => 0], ['actor' => 'admin']), 'Quoted status with 0 amount returns 422');
    Assertions::assertStatus(200, $client->request('PUT', "/api/admin/inquiries/{$inqId}", [
        'status' => 'quoted',
        'quoted_amount_inr' => 1450,
        'admin_notes' => 'Includes PETG printing and finishing.',
    ], ['actor' => 'admin']), 'Valid quoted inquiry update succeeds');
};
