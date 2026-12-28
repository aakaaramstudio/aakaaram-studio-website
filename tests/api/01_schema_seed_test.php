<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var PDO $pdo */
    $pdo = $ctx['pdo'];
    /** @var HttpClient $client */
    $client = $ctx['client'];

    $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
    $expectedTables = [
        'users', 'user_addresses', 'categories', 'products', 'product_images',
        'product_tags', 'product_tag_map', 'product_relations', 'product_customization_fields',
        'carts', 'cart_items', 'coupons', 'orders', 'order_items', 'order_status_history',
        'custom_inquiries', 'banners', 'site_settings', 'newsletter_subscribers',
        'contact_messages', 'rate_limits', 'password_resets',
    ];
    foreach ($expectedTables as $t) {
        Assertions::assertTrue(in_array($t, $tables, true), "Table '{$t}' exists after schema.sql load");
    }

    Assertions::assertSame(10, (int)$pdo->query('SELECT COUNT(*) FROM categories')->fetchColumn(), '10 seeded categories');
    Assertions::assertTrue((int)$pdo->query('SELECT COUNT(*) FROM products')->fetchColumn() >= 71, 'At least 71 seeded products');
    $catCounts = $pdo->query('SELECT c.slug, COUNT(p.id) AS cnt FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.is_published = 1 GROUP BY c.id')->fetchAll();
    foreach ($catCounts as $cc) {
        Assertions::assertTrue((int)$cc['cnt'] >= 7, "Category {$cc['slug']} has at least 7 published products (found {$cc['cnt']})");
    }
    Assertions::assertSame(2, (int)$pdo->query('SELECT COUNT(*) FROM coupons')->fetchColumn(), '2 seeded coupons');
    Assertions::assertSame(2, (int)$pdo->query('SELECT COUNT(*) FROM banners')->fetchColumn(), '2 seeded banners');
    Assertions::assertSame(6, (int)$pdo->query('SELECT COUNT(*) FROM site_settings')->fetchColumn(), '6 seeded site_settings');

    $health = $client->request('GET', '/api/health');
    Assertions::assertStatus(200, $health, 'GET /api/health');
    Assertions::assertSame('healthy', $health['json']['status'] ?? null, 'Health status is healthy');

    $boot = $client->request('GET', '/api/bootstrap', null, ['actor' => 'guest']);
    Assertions::assertStatus(200, $boot, 'GET /api/bootstrap');
    Assertions::assertTrue(!empty($boot['json']['csrf_token']), 'Bootstrap returns CSRF token');
    Assertions::assertTrue($client->getCookie('guest', 'aakaaram_csrf') !== '', 'Bootstrap sets aakaaram_csrf cookie');
    Assertions::assertSame(10, count($boot['json']['categories'] ?? []), 'Bootstrap returns 10 active categories');

    $pay = $boot['json']['settings']['payment'] ?? [];
    Assertions::assertSame(true, $pay['cod_enabled'] ?? null, 'R3 default: cod_enabled is true');
    Assertions::assertSame(true, $pay['order_request_enabled'] ?? null, 'R3 default: order_request_enabled is true');
    Assertions::assertSame(false, $pay['razorpay_enabled'] ?? null, 'R3 default: razorpay_enabled is false');
    Assertions::assertSame(false, $pay['manual_upi_enabled'] ?? null, 'R3 default: manual_upi_enabled is false');
    Assertions::assertSame('', $pay['razorpay_key_id'] ?? null, 'Bootstrap hides razorpay_key_id when disabled');

    // Verify install.php executes cleanly against an isolated fresh DB and simulated Hostinger layout
    $installDb = 'aakaaram_studio_install_test';
    $rootPdo = new PDO(
        "mysql:host={$ctx['db']['host']};port={$ctx['db']['port']};charset=utf8mb4",
        $ctx['db']['user'],
        $ctx['db']['pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    $rootPdo->exec("DROP DATABASE IF EXISTS `{$installDb}`");

    $installWork = $ctx['runtimeDir'] . '/install_check';
    mkdir($installWork . '/api/core', 0755, true);
    copy($ctx['rootDir'] . '/backend/public_html_api/core/Config.php', $installWork . '/api/core/Config.php');
    copy($ctx['rootDir'] . '/backend/public_html_api/core/Database.php', $installWork . '/api/core/Database.php');
    copy($ctx['rootDir'] . '/backend/database/install.php', $installWork . '/install.php');
    copy($ctx['rootDir'] . '/backend/database/schema.sql', $installWork . '/schema.sql');
    copy($ctx['rootDir'] . '/backend/database/seed.sql', $installWork . '/seed.sql');

    $installCfg = [
        'app_env' => 'local',
        'db' => [
            'host' => $ctx['db']['host'],
            'port' => $ctx['db']['port'],
            'name' => $installDb,
            'user' => $ctx['db']['user'],
            'pass' => $ctx['db']['pass'],
            'charset' => 'utf8mb4',
        ],
    ];
    $installCfgPath = $installWork . '/secrets.install.php';
    file_put_contents($installCfgPath, "<?php\nreturn " . var_export($installCfg, true) . ";\n");

    $cmd = 'set "AAKAARAM_CONFIG_PATH=' . $installCfgPath . '" && "' . PHP_BINARY . '" "' . $installWork . '/install.php"';
    $out = [];
    $exitCode = 0;
    exec($cmd, $out, $exitCode);
    Assertions::assertSame(0, $exitCode, 'install.php succeeds in Hostinger ./api/core layout: ' . implode("\n", $out));
    Assertions::assertTrue(is_file($installWork . '/.installed.lock'), 'install.php creates .installed.lock');
    $rootPdo->exec("DROP DATABASE IF EXISTS `{$installDb}`");
};
