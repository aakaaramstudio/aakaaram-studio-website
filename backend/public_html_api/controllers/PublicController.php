<?php
declare(strict_types=1);

final class PublicController
{
    public static function bootstrap(): never
    {
        $csrf = Csrf::ensureToken();
        $user = Auth::user();
        $pdo = Database::pdo();

        $catStmt = $pdo->query(
            'SELECT c.id, c.name, c.slug, c.description, c.image_url, c.sort_order, COUNT(p.id) AS product_count
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.id AND p.is_published = 1
             WHERE c.is_active = 1
             GROUP BY c.id
             ORDER BY c.sort_order ASC, c.id ASC'
        );
        $bannerStmt = $pdo->query(
            'SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
        );

        $settingsRows = $pdo->query('SELECT setting_key, setting_value_json FROM site_settings')->fetchAll();
        $settings = [];
        foreach ($settingsRows as $r) {
            $settings[$r['setting_key']] = json_decode((string)$r['setting_value_json'], true);
        }

        // Never expose secret Razorpay keys; expose only public key_id when enabled
        if (isset($settings['payment']) && is_array($settings['payment'])) {
            $settings['payment']['razorpay_key_id'] = !empty($settings['payment']['razorpay_enabled'])
                ? (string)Config::get('razorpay.key_id', '')
                : '';
        }

        $cart = CartController::resolveOrCreateCart(false);
        $cartPayload = $cart ? CartController::fetchCartPayload($cart) : [
            'cart_token' => null,
            'items' => [],
            'summary' => Pricing::summarizeCart([], null),
        ];

        Response::ok([
            'csrf_token' => $csrf,
            'user' => $user,
            'categories' => $catStmt->fetchAll(),
            'banners' => $bannerStmt->fetchAll(),
            'settings' => $settings,
            'cart' => $cartPayload,
        ]);
    }

    public static function subscribeNewsletter(): never
    {
        RateLimiter::check('newsletter', 10, 300);
        $body = Response::readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please enter a valid email address.', 422);
        }

        $stmt = Database::pdo()->prepare(
            'INSERT INTO newsletter_subscribers (email, status) VALUES (?, "active")
             ON DUPLICATE KEY UPDATE status = "active"'
        );
        $stmt->execute([$email]);
        Response::ok(['message' => 'Thank you for subscribing to Aakaaram Studio updates.'], 201);
    }

    public static function submitContact(): never
    {
        RateLimiter::check('contact', 10, 300);
        $body = Response::readJsonBody();

        $name = trim((string)($body['name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $phone = trim((string)($body['phone'] ?? ''));
        $subject = trim((string)($body['subject'] ?? 'General Inquiry'));
        $message = trim((string)($body['message'] ?? ''));

        if (mb_strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($message) < 5) {
            Response::error('Please provide your name, valid email, and message.', 422);
        }

        $stmt = Database::pdo()->prepare(
            'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$name, $email, $phone ?: null, $subject ?: 'General Inquiry', $message]);

        Response::ok(['message' => 'Your message has been received. Our team will respond shortly.'], 201);
    }

    public static function uploadFile(string $bucket): never
    {
        RateLimiter::check('upload_' . $bucket, 25, 300);
        if (empty($_FILES['file'])) {
            Response::error('No file received.', 400);
        }
        $allowModels = in_array($bucket, ['customization', 'inquiries'], true);
        $uploaded = Uploader::handleUpload($_FILES['file'], $bucket, $allowModels);
        Response::ok(['file' => $uploaded], 201);
    }

    public static function serveFile(): never
    {
        $rawPath = (string)($_GET['path'] ?? '');
        if ($rawPath === '' || str_contains($rawPath, "\0") || str_contains($rawPath, '..') || str_contains($rawPath, '\\')) {
            http_response_code(404);
            exit;
        }
        $cleanPath = ltrim($rawPath, '/');
        if ($cleanPath === '') {
            http_response_code(404);
            exit;
        }

        $isPublicCatalog = str_starts_with($cleanPath, 'public/')
            || str_starts_with($cleanPath, 'products/')
            || str_starts_with($cleanPath, 'categories/')
            || str_starts_with($cleanPath, 'banners/');

        if (!$isPublicCatalog) {
            if (!str_starts_with($cleanPath, 'inquiries/') && !str_starts_with($cleanPath, 'customization/')) {
                Response::error('Access denied.', 403);
            }
            self::authorizePrivateFile($cleanPath);
        }

        $baseDir = realpath((string)Config::get('uploads_dir'));
        if ($baseDir === false) {
            http_response_code(404);
            exit;
        }

        $fullPath = realpath($baseDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanPath));
        $basePrefix = rtrim($baseDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if ($fullPath === false || !str_starts_with($fullPath, $basePrefix) || !is_file($fullPath)) {
            http_response_code(404);
            exit;
        }

        $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
        $mimeMap = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
            'svg' => 'image/svg+xml',
            'pdf' => 'application/pdf',
            'stl' => 'application/octet-stream',
            'obj' => 'text/plain',
            '3mf' => 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml',
        ];
        $mime = $mimeMap[$ext] ?? 'application/octet-stream';

        header('X-Content-Type-Options: nosniff');
        header('Content-Type: ' . $mime);
        if ($ext === 'svg') {
            header('Content-Security-Policy: sandbox');
        }
        if (!$isPublicCatalog) {
            header('Cache-Control: private, no-store');
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
                header('Content-Disposition: attachment; filename="' . basename($fullPath) . '"');
            }
        } else {
            header('Cache-Control: public, max-age=604800');
        }
        header('Content-Length: ' . filesize($fullPath));
        readfile($fullPath);
        exit;
    }

    private static function authorizePrivateFile(string $cleanPath): void
    {
        $user = Auth::user();
        if ($user && $user['role'] === 'admin') {
            return;
        }

        $fileToken = trim((string)($_GET['token'] ?? $_SERVER['HTTP_X_FILE_TOKEN'] ?? ''));
        if ($fileToken !== '' && Uploader::verifyFileToken($fileToken, $cleanPath)) {
            return;
        }

        $cartToken = (string)($_SERVER['HTTP_X_CART_TOKEN'] ?? $_COOKIE[CartController::CART_COOKIE] ?? '');
        $hasValidCartToken = $cartToken !== '' && preg_match('/^[a-f0-9]{32,96}$/', $cartToken) === 1;

        $pdo = Database::pdo();
        $escapedName = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], basename($cleanPath));
        $likePattern = '%' . $escapedName . '%';

        if (str_starts_with($cleanPath, 'inquiries/')) {
            if ($user) {
                $stmt = $pdo->prepare(
                    'SELECT files_json FROM custom_inquiries WHERE (user_id = ? OR LOWER(email) = LOWER(?)) AND files_json LIKE ?'
                );
                $stmt->execute([(int)$user['id'], (string)$user['email'], $likePattern]);
                foreach ($stmt->fetchAll() as $row) {
                    $files = json_decode((string)($row['files_json'] ?? '[]'), true);
                    if (is_array($files)) {
                        foreach ($files as $f) {
                            if (is_array($f) && ($f['stored_path'] ?? '') === $cleanPath) {
                                return;
                            }
                        }
                    }
                }
            }
        } elseif (str_starts_with($cleanPath, 'customization/')) {
            if ($user) {
                $oStmt = $pdo->prepare(
                    'SELECT oi.customization_snapshot_json
                     FROM order_items oi
                     JOIN orders o ON o.id = oi.order_id
                     WHERE o.user_id = ? AND oi.customization_snapshot_json LIKE ?'
                );
                $oStmt->execute([(int)$user['id'], $likePattern]);
                foreach ($oStmt->fetchAll() as $row) {
                    $snap = json_decode((string)($row['customization_snapshot_json'] ?? '{}'), true);
                    $uploads = is_array($snap['uploaded_files'] ?? null) ? $snap['uploaded_files'] : [];
                    foreach ($uploads as $uf) {
                        if (is_array($uf) && ($uf['stored_path'] ?? '') === $cleanPath) {
                            return;
                        }
                    }
                }

                $cStmt = $pdo->prepare(
                    'SELECT ci.uploaded_files_json
                     FROM cart_items ci
                     JOIN carts c ON c.id = ci.cart_id
                     WHERE c.user_id = ? AND ci.uploaded_files_json LIKE ?'
                );
                $cStmt->execute([(int)$user['id'], $likePattern]);
                foreach ($cStmt->fetchAll() as $row) {
                    $uploads = json_decode((string)($row['uploaded_files_json'] ?? '{}'), true);
                    if (is_array($uploads)) {
                        foreach ($uploads as $uf) {
                            if (is_array($uf) && ($uf['stored_path'] ?? '') === $cleanPath) {
                                return;
                            }
                        }
                    }
                }
            }

            if ($hasValidCartToken) {
                $gStmt = $pdo->prepare(
                    'SELECT ci.uploaded_files_json
                     FROM cart_items ci
                     JOIN carts c ON c.id = ci.cart_id
                     WHERE c.cart_token = ? AND c.user_id IS NULL AND ci.uploaded_files_json LIKE ?'
                );
                $gStmt->execute([$cartToken, $likePattern]);
                foreach ($gStmt->fetchAll() as $row) {
                    $uploads = json_decode((string)($row['uploaded_files_json'] ?? '{}'), true);
                    if (is_array($uploads)) {
                        foreach ($uploads as $uf) {
                            if (is_array($uf) && ($uf['stored_path'] ?? '') === $cleanPath) {
                                return;
                            }
                        }
                    }
                }
            }
        }

        if (!$user && $fileToken === '' && !$hasValidCartToken) {
            Response::error('Authentication required to access this file.', 401);
        }
        Response::error('You do not have permission to access this file.', 403);
    }
}
