<?php
declare(strict_types=1);

return static function (array $ctx): void {
    /** @var HttpClient $client */
    $client = $ctx['client'];
    /** @var PDO $pdo */
    $pdo = $ctx['pdo'];

    // Ensure customer1 & customer2 logged in
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'customer1']);
    $client->request('POST', '/api/auth/login', ['email' => 'aarav@example.com', 'password' => 'ResetPass@2026!'], ['actor' => 'customer1']);

    $client->request('GET', '/api/bootstrap', null, ['actor' => 'customer2']);
    $client->request('POST', '/api/auth/login', ['email' => 'meera@example.com', 'password' => 'Passw0rd123!'], ['actor' => 'customer2']);

    $tmpDir = $ctx['runtimeDir'] . '/upload_fixtures';
    mkdir($tmpDir, 0755, true);

    // 1. Dangerous uploads rejected with 422
    $phpFile = $tmpDir . '/shell.php';
    file_put_contents($phpFile, '<?php echo "pwn"; ?>');
    $resPhp = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($phpFile, 'application/x-php', 'shell.php')],
    ]);
    Assertions::assertStatus(422, $resPhp, '.php upload rejected with 422');

    // Spoofed PNG containing JPEG bytes (extension-to-MIME mismatch)
    $fakePng = $tmpDir . '/fake.png';
    $im = imagecreatetruecolor(12, 12);
    imagejpeg($im, $fakePng, 85);
    imagedestroy($im);
    $resFakePng = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($fakePng, 'image/png', 'fake.png')],
    ]);
    Assertions::assertStatus(422, $resFakePng, 'JPEG bytes disguised as .png rejected with 422');

    // Executable MZ header disguised as .pdf
    $exePdf = $tmpDir . '/bad.pdf';
    file_put_contents($exePdf, "MZ\x90\x00This program cannot be run in DOS mode");
    $resExe = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($exePdf, 'application/pdf', 'bad.pdf')],
    ]);
    Assertions::assertStatus(422, $resExe, 'MZ executable disguised as .pdf rejected with 422');

    // SVG with <script> after byte 2048 & onload= & <foreignObject>
    $xssSvg1 = $tmpDir . '/xss_late.svg';
    $padding = str_repeat("<!-- padding comment -->\n", 120); // > 2500 bytes
    file_put_contents($xssSvg1, '<svg xmlns="http://www.w3.org/2000/svg">' . $padding . '<script>alert(1)</script></svg>');
    $resSvg1 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg1, 'image/svg+xml', 'xss_late.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg1, 'SVG with <script> after byte 2048 rejected with 422');

    $xssSvg2 = $tmpDir . '/xss_onload.svg';
    file_put_contents($xssSvg2, '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="10" height="10"/></svg>');
    $resSvg2 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg2, 'image/svg+xml', 'xss_onload.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg2, 'SVG with onload= rejected with 422');

    $xssSvg3 = $tmpDir . '/xss_fo.svg';
    file_put_contents($xssSvg3, '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"/></foreignObject></svg>');
    $resSvg3 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg3, 'image/svg+xml', 'xss_fo.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg3, 'SVG with <foreignObject> rejected with 422');

    $xssSvg4 = $tmpDir . '/xss_js.svg';
    file_put_contents($xssSvg4, '<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="10" height="10"/></a></svg>');
    $resSvg4 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg4, 'image/svg+xml', 'xss_js.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg4, 'SVG with javascript: rejected with 422');

    $xssSvg5 = $tmpDir . '/xss_js_entity.svg';
    file_put_contents($xssSvg5, '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#x6a;avascript:alert(1)"><rect width="10" height="10"/></a></svg>');
    $resSvg5 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg5, 'image/svg+xml', 'xss_js_entity.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg5, 'SVG with HTML-entity-encoded javascript: rejected with 422');

    $xssSvg6 = $tmpDir . '/xss_onload_dec.svg';
    file_put_contents($xssSvg6, '<svg xmlns="http://www.w3.org/2000/svg" &#111;nload="alert(1)"><rect width="10" height="10"/></svg>');
    $resSvg6 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg6, 'image/svg+xml', 'xss_onload_dec.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg6, 'SVG with decimal-entity-encoded onload= rejected with 422');

    $xssSvg7 = $tmpDir . '/xss_js_ctrl.svg';
    file_put_contents($xssSvg7, '<svg xmlns="http://www.w3.org/2000/svg"><a href="java&#x09;script:alert(1)"><rect width="10" height="10"/></a></svg>');
    $resSvg7 = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($xssSvg7, 'image/svg+xml', 'xss_js_ctrl.svg')],
    ]);
    Assertions::assertStatus(422, $resSvg7, 'SVG with tab-obfuscated javascript: rejected with 422');

    $stlPhpLate = $tmpDir . '/late_php.stl';
    file_put_contents($stlPhpLate, "solid cube\n" . str_repeat("facet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\n", 40) . "<?php system('id'); ?>\nendsolid cube");
    $resStlPhp = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($stlPhpLate, 'application/octet-stream', 'late_php.stl')],
    ]);
    Assertions::assertStatus(422, $resStlPhp, 'STL with <?php after byte 2048 rejected with 422');

    // 2. Valid uploads accepted across formats (.stl, .obj, .3mf, .pdf, .png, .jpg, .webp, clean .svg)
    $stlFile = $tmpDir . '/cube.stl';
    file_put_contents($stlFile, "solid cube\nendsolid cube");
    $upStl = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($stlFile, 'application/octet-stream', 'cube.stl')],
    ]);
    Assertions::assertStatus(201, $upStl, 'Valid minimal ASCII .stl accepted');
    $stlMeta = $upStl['json']['file'] ?? [];
    Assertions::assertTrue(!empty($stlMeta['access_token']), 'Private upload issues access_token');

    $objFile = $tmpDir . '/box.obj';
    file_put_contents($objFile, "v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n");
    Assertions::assertStatus(201, $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($objFile, 'text/plain', 'box.obj')],
    ]), 'Valid .obj accepted');

    $tmfFile = $tmpDir . '/model.3mf';
    file_put_contents($tmfFile, "PK\x03\x04dummy-3mf-zip-stream");
    Assertions::assertStatus(201, $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($tmfFile, 'application/octet-stream', 'model.3mf')],
    ]), 'Valid .3mf accepted');

    $pdfFile = $tmpDir . '/spec.pdf';
    file_put_contents($pdfFile, "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
    Assertions::assertStatus(201, $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($pdfFile, 'application/pdf', 'spec.pdf')],
    ]), 'Valid .pdf accepted');

    $cleanSvg = $tmpDir . '/clean.svg';
    file_put_contents($cleanSvg, '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20"/></svg>');
    $upCleanSvg = $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($cleanSvg, 'image/svg+xml', 'clean.svg')],
    ]);
    Assertions::assertStatus(201, $upCleanSvg, 'Clean .svg accepted');

    // Valid raster images (.jpg, .png, .webp)
    $validJpg = $tmpDir . '/valid.jpg';
    $validPng = $tmpDir . '/valid.png';
    $validWebp = $tmpDir . '/valid.webp';
    $imgRes = imagecreatetruecolor(16, 16);
    imagejpeg($imgRes, $validJpg, 90);
    imagepng($imgRes, $validPng);
    if (function_exists('imagewebp')) {
        imagewebp($imgRes, $validWebp, 85);
    }
    imagedestroy($imgRes);
    Assertions::assertStatus(201, $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($validJpg, 'image/jpeg', 'valid.jpg')],
    ]), 'Valid .jpg accepted');
    Assertions::assertStatus(201, $client->request('POST', '/api/uploads/inquiry', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($validPng, 'image/png', 'valid.png')],
    ]), 'Valid .png accepted');
    if (is_file($validWebp)) {
        Assertions::assertStatus(201, $client->request('POST', '/api/uploads/inquiry', null, [
            'actor' => 'customer1',
            'multipart' => ['file' => new CURLFile($validWebp, 'image/webp', 'valid.webp')],
        ]), 'Valid .webp accepted');
    }

    // 3. Submit Custom Inquiry: reject spoofed/cross-bucket stored_path, accept valid inquiry upload
    $upCust = $client->request('POST', '/api/uploads/customization', null, [
        'actor' => 'customer1',
        'multipart' => ['file' => new CURLFile($stlFile, 'application/octet-stream', 'cust.stl')],
    ]);
    Assertions::assertStatus(201, $upCust, 'Upload to customization bucket');
    $custMeta = $upCust['json']['file'] ?? [];

    $crossBucket = $client->request('POST', '/api/inquiries', [
        'name' => 'Aarav Patel',
        'phone' => '9876543210',
        'email' => 'aarav@example.com',
        'description' => 'Need a custom miniature bracket printed in PETG.',
        'files' => [['stored_path' => $custMeta['stored_path'], 'original_name' => 'cust.stl']],
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(422, $crossBucket, 'Inquiry rejects cross-bucket customization stored_path');

    $validInq = $client->request('POST', '/api/inquiries', [
        'name' => 'Aarav Patel',
        'phone' => '9876543210',
        'email' => 'aarav@example.com',
        'description' => 'Need a custom miniature bracket printed in PETG.',
        'material' => 'PETG',
        'quantity' => 5,
        'files' => [
            ['stored_path' => $stlMeta['stored_path'], 'original_name' => 'cube.stl', 'size_bytes' => 999999],
            ['stored_path' => $upCleanSvg['json']['file']['stored_path'], 'original_name' => 'clean.svg'],
        ],
    ], ['actor' => 'customer1']);
    Assertions::assertStatus(201, $validInq, 'Submit valid custom inquiry');

    // GET /api/inquiries/my returns decoded files with server-side size_bytes
    $myInq = $client->request('GET', '/api/inquiries/my', null, ['actor' => 'customer1']);
    Assertions::assertStatus(200, $myInq, 'GET /api/inquiries/my');
    $firstInq = $myInq['json']['inquiries'][0] ?? [];
    Assertions::assertSame(2, count($firstInq['files'] ?? []), 'myInquiries includes decoded files array');
    Assertions::assertSame(strlen("solid cube\nendsolid cube"), (int)($firstInq['files'][0]['size_bytes'] ?? 0), 'Server computed real filesize');

    // 4. GET /api/files access control & security headers
    $pubSvg = $client->request('GET', '/api/files?path=public/2026-11/sample.svg', null, ['actor' => 'guest_anon']);
    Assertions::assertStatus(200, $pubSvg, 'Public SVG served with 200');
    Assertions::assertSame('nosniff', $pubSvg['headers']['x-content-type-options'] ?? null, 'X-Content-Type-Options: nosniff');
    Assertions::assertSame('sandbox', $pubSvg['headers']['content-security-policy'] ?? null, 'SVG sends Content-Security-Policy: sandbox');

    $stlPath = rawurlencode($stlMeta['stored_path']);
    $privAnon = $client->request('GET', "/api/files?path={$stlPath}", null, ['actor' => 'guest_anon', 'omitCookies' => true, 'omitCartToken' => true]);
    Assertions::assertStatus(401, $privAnon, 'Unauthenticated access to inquiries/ returns 401');

    $privOther = $client->request('GET', "/api/files?path={$stlPath}", null, ['actor' => 'customer2']);
    Assertions::assertStatus(403, $privOther, 'Other customer access to inquiries/ returns 403');

    $privOwner = $client->request('GET', "/api/files?path={$stlPath}", null, ['actor' => 'customer1']);
    Assertions::assertStatus(200, $privOwner, 'Owning customer accesses inquiries/ file');
    Assertions::assertContains('no-store', $privOwner['headers']['cache-control'] ?? '', 'Private file has Cache-Control: private, no-store');
    Assertions::assertContains('attachment', $privOwner['headers']['content-disposition'] ?? '', 'Private non-raster file sets Content-Disposition: attachment');

    $privAdmin = $client->request('GET', "/api/files?path={$stlPath}", null, ['actor' => 'admin']);
    Assertions::assertStatus(200, $privAdmin, 'Admin accesses private inquiry file');

    $privToken = $client->request('GET', "/api/files?path={$stlPath}&token=" . rawurlencode($stlMeta['access_token']), null, ['actor' => 'guest_anon', 'omitCookies' => true]);
    Assertions::assertStatus(200, $privToken, 'Valid HMAC file token grants access');

    // Guest cart_token ownership for unpurchased customization upload
    $client->request('GET', '/api/bootstrap', null, ['actor' => 'guest_custom']);
    $guestUpPng = $client->request('POST', '/api/uploads/customization', null, [
        'actor' => 'guest_custom',
        'multipart' => ['file' => new CURLFile($validPng, 'image/png', 'photo.png')],
    ]);
    Assertions::assertStatus(201, $guestUpPng, 'Guest uploads customization PNG');
    $guestUp = $client->request('POST', '/api/uploads/customization', null, [
        'actor' => 'guest_custom',
        'multipart' => ['file' => new CURLFile($stlFile, 'application/octet-stream', 'overlay.stl')],
    ]);
    Assertions::assertStatus(201, $guestUp, 'Guest uploads customization overlay');
    $guestStl = $guestUp['json']['file'];
    $guestAdd = $client->request('POST', '/api/cart/items', [
        'product_id' => 10,
        'quantity' => 1,
        'customizations' => ['litho_size' => '15x15', 'stand_color' => 'bronze'],
        'uploaded_files' => [
            'litho_photo' => $guestUpPng['json']['file'],
            'litho_ref_file' => $guestStl,
        ],
    ], ['actor' => 'guest_custom']);
    Assertions::assertStatus(201, $guestAdd, 'Guest adds customization upload to cart');

    $gStlPath = rawurlencode($guestStl['stored_path']);
    $gFileOk = $client->request('GET', "/api/files?path={$gStlPath}", null, ['actor' => 'guest_custom']);
    Assertions::assertStatus(200, $gFileOk, 'Guest with matching cart_token can read own cart customization file');

    $gFileDenied = $client->request('GET', "/api/files?path={$gStlPath}", null, ['actor' => 'customer2']);
    Assertions::assertStatus(403, $gFileDenied, 'Unrelated user cannot read guest cart customization file');
};
