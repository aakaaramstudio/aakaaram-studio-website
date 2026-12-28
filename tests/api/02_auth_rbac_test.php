<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var HttpClient $client */
    $client = $ctx['client'];
    /** @var PDO $pdo */
    $pdo = $ctx['pdo'];

    // Bootstrap CSRF for actors
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'customer1']);
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'customer2']);
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'admin']);

    // CSRF rejection check on POST without header
    $noCsrf = $client->request('POST', '/api/auth/register', [
        'name' => 'No CSRF',
        'email' => 'nocsrf@example.com',
        'password' => 'Password123!',
    ], ['actor' => 'customer1', 'omitCsrf' => true]);
    Assertions::assertStatus(419, $noCsrf, 'Missing CSRF rejected with 419');

    // Register customer1 & customer2
    $reg1 = $client->request('POST', '/api/auth/register', [
        'name' => 'Aarav Patel',
        'email' => 'aarav@example.com',
        'phone' => '+91 98765 43210',
        'password' => 'Passw0rd123!',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(201, $reg1, 'Customer 1 registration');
    Assertions::assertSame('customer', $reg1['json']['user']['role'] ?? null, 'Registered user has customer role');

    $dupReg = $client->request('POST', '/api/auth/register', [
        'name' => 'Duplicate',
        'email' => 'aarav@example.com',
        'password' => 'Passw0rd123!',
    ], ['actor' => 'customer2']);
    Assertions::assertStatus(409, $dupReg, 'Duplicate email registration returns 409');

    $reg2 = $client->request('POST', '/api/auth/register', [
        'name' => 'Meera Shah',
        'email' => 'meera@example.com',
        'phone' => '9811122233',
        'password' => 'Passw0rd123!',
    ], ['actor' => 'customer2']);
    Assertions::assertStatus(201, $reg2, 'Customer 2 registration');

    // Profile & password change (must validate atomically before persisting name/phone)
    $badPwd = $client->request('PUT', '/api/auth/profile', [
        'name' => 'Should Not Persist Name',
        'current_password' => 'WrongPassword!',
        'new_password' => 'NewPassw0rd123!',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(422, $badPwd, 'Profile password change rejects wrong current password');

    $meAfterBadPwd = $client->request('GET', '/api/auth/me', null, ['actor' => 'customer1']);
    Assertions::assertStatus(200, $meAfterBadPwd, 'Fetch profile after failed password change');
    Assertions::assertSame('Aarav Patel', $meAfterBadPwd['json']['user']['name'] ?? null, 'Failed password change did NOT persist modified name');

    $shortPwd = $client->request('PUT', '/api/auth/profile', [
        'name' => 'Should Not Persist Short',
        'current_password' => 'Passw0rd123!',
        'new_password' => 'short',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(422, $shortPwd, 'Profile password change rejects <8 char new password');

    $meAfterShortPwd = $client->request('GET', '/api/auth/me', null, ['actor' => 'customer1']);
    Assertions::assertSame('Aarav Patel', $meAfterShortPwd['json']['user']['name'] ?? null, 'Short new_password failure did NOT persist modified name');

    $goodPwd = $client->request('PUT', '/api/auth/profile', [
        'name' => 'Aarav R. Patel',
        'phone' => '+91 98765 43210',
        'current_password' => 'Passw0rd123!',
        'new_password' => 'NewPassw0rd123!',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(200, $goodPwd, 'Profile password change succeeds');

    // Address CRUD
    $addr = $client->request('POST', '/api/account/addresses', [
        'label' => 'Studio',
        'recipient_name' => 'Aarav Patel',
        'phone' => '9876543210',
        'address_line1' => '14 CG Road',
        'city' => 'Ahmedabad',
        'state' => 'Gujarat',
        'pin_code' => '380009',
        'is_default' => true,
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(201, $addr, 'Create address');
    $addrId = (int)($addr['json']['id'] ?? 0);
    Assertions::assertTrue($addrId > 0, 'Address ID returned');

    $addrList = $client->request('GET', '/api/account/addresses', null, ['actor' => 'customer1']);
    Assertions::assertStatus(200, $addrList, 'List addresses');
    Assertions::assertSame(1, count($addrList['json']['addresses'] ?? []), '1 saved address');

    $addrDel = $client->request('DELETE', "/api/account/addresses/{$addrId}", null, ['actor' => 'customer1']);
    Assertions::assertStatus(200, $addrDel, 'Delete address');

    // Add an item to customer1's cart before testing logout isolation
    $addCart = $client->request('POST', '/api/cart/items', [
        'product_id' => 4,
        'quantity' => 1,
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(201, $addCart, 'Customer 1 adds item to cart');
    $c1CartToken = (string)($addCart['json']['cart_token'] ?? '');
    Assertions::assertTrue($c1CartToken !== '', 'Customer 1 has non-empty cart_token');

    // Logout WITHOUT CSRF cookie or X-CSRF-Token header -> must succeed (NOT 419!) and clear aakaaram_auth + aakaaram_cart
    $logoutNoCsrf = $client->request('POST', '/api/auth/logout', [], [
        'actor' => 'customer1',
        'omitCsrf' => true,
        'headers' => ['Cookie' => 'aakaaram_auth=' . $client->getCookie('customer1', 'aakaaram_auth')],
    ]);
    Assertions::assertStatus(200, $logoutNoCsrf, 'POST /api/auth/logout succeeds even without CSRF cookie');
    $setCookieJoined = implode("\n", $logoutNoCsrf['set_cookies'] ?? []);
    Assertions::assertContains('aakaaram_auth=', $setCookieJoined, 'Logout expires aakaaram_auth cookie');
    Assertions::assertContains('aakaaram_cart=', $setCookieJoined, 'Logout expires aakaaram_cart cookie');

    // Verify old X-Cart-Token cannot access customer1's user-owned cart after logout
    $guestProbe = $client->request('GET', '/api/cart', null, [
        'actor' => 'guest_probe',
        'cartToken' => $c1CartToken,
    ]);
    Assertions::assertStatus(200, $guestProbe, 'Guest probe GET /api/cart');
    Assertions::assertSame(0, count($guestProbe['json']['items'] ?? []), 'Old X-Cart-Token does NOT expose logged-out user cart');
    Assertions::assertTrue(
        ($guestProbe['json']['cart_token'] ?? '') !== $c1CartToken,
        'Guest probe receives a fresh isolated guest cart token'
    );

    // Forgot & Reset Password flow
    $forgotUnknown = $client->request('POST', '/api/auth/forgot-password', [
        'email' => 'nobody@example.com',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(200, $forgotUnknown, 'Forgot password returns 200 for unknown email');
    Assertions::assertTrue(!isset($forgotUnknown['json']['dev_reset_token']), 'No dev_reset_token for unknown email');

    $forgotKnown = $client->request('POST', '/api/auth/forgot-password', [
        'email' => 'aarav@example.com',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(200, $forgotKnown, 'Forgot password returns 200 for known user');
    $resetToken = (string)($forgotKnown['json']['dev_reset_token'] ?? '');
    Assertions::assertTrue(preg_match('/^[a-f0-9]{64}$/', $resetToken) === 1, 'Local mode issues 64-hex dev_reset_token');

    $resetRes = $client->request('POST', '/api/auth/reset-password', [
        'token' => $resetToken,
        'password' => 'ResetPass@2026!',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(200, $resetRes, 'Reset password succeeds');

    $reuseRes = $client->request('POST', '/api/auth/reset-password', [
        'token' => $resetToken,
        'password' => 'AnotherPass@2026!',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(422, $reuseRes, 'Reusing single-use reset token returns 422');

    // Rate limit test on forgot-password (hits 3,4,5 pass; 6th returns 429) then clear bucket
    for ($i = 0; $i < 3; $i++) {
        $okHit = $client->request('POST', '/api/auth/forgot-password', ['email' => 'nobody@example.com'], ['actor' => 'customer1']);
        Assertions::assertStatus(200, $okHit, 'Forgot-password hit within limit');
    }
    $rateLimited = $client->request('POST', '/api/auth/forgot-password', ['email' => 'nobody@example.com'], ['actor' => 'customer1']);
    Assertions::assertStatus(429, $rateLimited, 'Forgot-password enforces 429 rate limit');
    $pdo->exec("DELETE FROM rate_limits WHERE rate_key LIKE 'auth_forgot_password:%'");

    // Login with reset password
    $login1 = $client->request('POST', '/api/auth/login', [
        'email' => 'aarav@example.com',
        'password' => 'ResetPass@2026!',
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(200, $login1, 'Customer 1 logs in with reset password');

    // Verify customer1 still sees their own cart item
    $c1Cart = $client->request('GET', '/api/cart', null, ['actor' => 'customer1']);
    Assertions::assertStatus(200, $c1Cart, 'Customer 1 retrieves own cart');
    Assertions::assertSame(1, count($c1Cart['json']['items'] ?? []), 'Customer 1 cart still holds 1 item');

    // Role Isolation: Guest (401) and Customer (403) blocked from /api/admin/*
    $adminRoutes = [
        ['GET', '/api/admin/overview'],
        ['GET', '/api/admin/products'],
        ['GET', '/api/admin/orders'],
        ['GET', '/api/admin/inquiries'],
        ['GET', '/api/admin/coupons'],
        ['GET', '/api/admin/banners'],
        ['GET', '/api/admin/settings'],
        ['GET', '/api/admin/subscribers'],
        ['POST', '/api/admin/products'],
    ];
    foreach ($adminRoutes as [$m, $p]) {
        $gRes = $client->request($m, $p, $m === 'POST' ? [] : null, ['actor' => 'guest_anon']);
        if ($m !== 'GET' && $gRes['status'] === 419) {
            $client->request('GET', '/api/bootstrap', null, ['actor' => 'guest_anon']);
            $gRes = $client->request($m, $p, [], ['actor' => 'guest_anon']);
        }
        Assertions::assertStatus(401, $gRes, "Guest blocked from {$m} {$p}");

        $cRes = $client->request($m, $p, $m === 'POST' ? [] : null, ['actor' => 'customer1']);
        Assertions::assertStatus(403, $cRes, "Customer blocked from {$m} {$p}");
    }

    // Admin login succeeds
    $adminLogin = $client->request('POST', '/api/auth/login', [
        'email' => $ctx['adminEmail'],
        'password' => $ctx['adminPassword'],
    ], ['actor' => 'admin']);
    Assertions::assertStatus(200, $adminLogin, 'Admin login');
    Assertions::assertSame('admin', $adminLogin['json']['user']['role'] ?? null, 'Admin role confirmed');

    $adminOverview = $client->request('GET', '/api/admin/overview', null, ['actor' => 'admin']);
    Assertions::assertStatus(200, $adminOverview, 'Admin overview accessible');
};
