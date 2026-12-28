<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var HttpClient $client */
    $client = $ctx['client'];

    $cats = $client->request('GET', '/api/categories');
    Assertions::assertStatus(200, $cats, 'GET /api/categories');
    Assertions::assertSame(10, count($cats['json']['categories'] ?? []), '10 categories returned');

    // Filter by category slug
    $byCat = $client->request('GET', '/api/products?category=keychains-accessories');
    Assertions::assertStatus(200, $byCat, 'Filter by category slug');
    Assertions::assertTrue(count($byCat['json']['products'] ?? []) >= 7, 'Keychains category has at least 7 seeded products');

    $byHome = $client->request('GET', '/api/products?category=home-decor');
    Assertions::assertStatus(200, $byHome, 'Filter Home Decor category');
    Assertions::assertTrue(count($byHome['json']['products'] ?? []) >= 8, 'Home Decor has at least 8 seeded products (incl. flower vases)');

    // Search query
    $byQ = $client->request('GET', '/api/products?q=Dragon');
    Assertions::assertStatus(200, $byQ, 'Search q=Dragon');
    Assertions::assertSame('AAK-FLX-002', $byQ['json']['products'][0]['sku'] ?? null, 'Dragon SKU matches');

    // Price range filter
    $byPrice = $client->request('GET', '/api/products?min_price=1500&max_price=2500');
    Assertions::assertStatus(200, $byPrice, 'Price range filter');
    foreach ($byPrice['json']['products'] ?? [] as $prod) {
        $eff = (float)$prod['effective_price_inr'];
        Assertions::assertTrue($eff >= 1500 && $eff <= 2500, "Product {$prod['sku']} effective price {$eff} within range");
    }

    // Availability, customizable, featured, bestseller, sort, pagination
    $avail = $client->request('GET', '/api/products?availability=in_stock&customizable=1&sort=price_asc&limit=4&page=1');
    Assertions::assertStatus(200, $avail, 'Combined filters + sort + pagination');
    Assertions::assertTrue(count($avail['json']['products'] ?? []) <= 4, 'Pagination limit respected');
    foreach ($avail['json']['products'] ?? [] as $prod) {
        Assertions::assertSame('in_stock', $prod['stock_status'] ?? null, 'Availability filter in_stock');
        Assertions::assertSame(true, $prod['is_customizable'] ?? null, 'Customizable filter true');
    }

    // Product detail + null discount_price_inr normalization
    $detail = $client->request('GET', '/api/products/helix-architectural-sculptural-vase');
    Assertions::assertStatus(200, $detail, 'GET product detail');
    $detailProd = $detail['json']['product'] ?? [];
    Assertions::assertTrue(array_key_exists('discount_price_inr', $detailProd), 'Product detail includes discount_price_inr key');
    Assertions::assertSame(null, $detailProd['discount_price_inr'], 'Null discount_price_inr remains null');
    Assertions::assertTrue(count($detail['json']['related_products'] ?? []) > 0, 'Related products populated');

    // Customizable product detail includes customization fields
    $customDetail = $client->request('GET', '/api/products/personalized-dual-tone-name-keychain');
    Assertions::assertStatus(200, $customDetail, 'Customizable product detail');
    Assertions::assertSame(4, count($customDetail['json']['product']['customization_fields'] ?? []), 'Keychain has 4 customization fields');

    // 404 on unknown slug
    $missing = $client->request('GET', '/api/products/nonexistent-product-slug-xyz');
    Assertions::assertStatus(404, $missing, 'Unknown slug returns 404');
};
