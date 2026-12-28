<?php
declare(strict_types=1);

final class AuthController
{
    public static function register(): never
    {
        RateLimiter::check('auth_register', 10, 300);
        $body = Response::readJsonBody();

        $name = trim((string)($body['name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $phone = trim((string)($body['phone'] ?? ''));
        $password = (string)($body['password'] ?? '');

        if (mb_strlen($name) < 2) {
            Response::error('Please enter your full name.', 422);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please enter a valid email address.', 422);
        }
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters long.', 422);
        }

        $pdo = Database::pdo();
        $check = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) {
            Response::error('An account with this email already exists.', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "customer")'
        );
        $stmt->execute([$name, $email, $phone ?: null, $hash]);
        $userId = (int)$pdo->lastInsertId();

        $token = Auth::issueToken($userId, 'customer');
        Auth::setAuthCookie($token);

        Response::ok([
            'user' => [
                'id' => $userId,
                'name' => $name,
                'email' => $email,
                'phone' => $phone ?: null,
                'role' => 'customer',
            ],
        ], 201);
    }

    public static function login(): never
    {
        RateLimiter::check('auth_login', 15, 300);
        $body = Response::readJsonBody();

        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
            Response::error('Email and password are required.', 422);
        }

        $stmt = Database::pdo()->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string)$user['password_hash'])) {
            Response::error('Invalid email or password.', 401);
        }
        if ((int)$user['is_active'] !== 1) {
            Response::error('This account has been deactivated. Please contact support.', 403);
        }

        $token = Auth::issueToken((int)$user['id'], (string)$user['role']);
        Auth::setAuthCookie($token);

        Response::ok([
            'user' => [
                'id' => (int)$user['id'],
                'name' => $user['name'],
                'email' => $user['email'],
                'phone' => $user['phone'],
                'role' => $user['role'],
            ],
        ]);
    }

    public static function logout(): never
    {
        Auth::clearAuthCookie();
        CartController::clearCartCookie();
        Response::ok(['message' => 'Signed out successfully.']);
    }

    public static function forgotPassword(): never
    {
        RateLimiter::check('auth_forgot_password', 5, 300);
        $body = Response::readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please enter a valid email address.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, name, email, is_active FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        $resp = [
            'message' => 'If an account matches that email address, password reset instructions have been sent.',
        ];

        if ($user && (int)$user['is_active'] === 1) {
            $rawToken = bin2hex(random_bytes(32));
            $tokenHash = hash('sha256', $rawToken);

            $pdo->prepare(
                'INSERT INTO password_resets (user_id, token_hash, expires_at)
                 VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))'
            )->execute([(int)$user['id'], $tokenHash]);

            $appUrl = rtrim((string)Config::get('app_url', ''), '/');
            $resetUrl = ($appUrl !== '' ? $appUrl : '') . '/reset-password?token=' . urlencode($rawToken);
            Mailer::sendPasswordReset((string)$user['email'], (string)$user['name'], $resetUrl, $rawToken);

            if (Config::isLocal() && !Config::get('mail.enabled', false)) {
                $resp['dev_reset_token'] = $rawToken;
            }
        }

        Response::ok($resp);
    }

    public static function resetPassword(): never
    {
        RateLimiter::check('auth_reset_password', 10, 300);
        $body = Response::readJsonBody();
        $token = trim((string)($body['token'] ?? ''));
        $password = (string)($body['password'] ?? '');

        if (preg_match('/^[a-f0-9]{64}$/', $token) !== 1) {
            Response::error('Invalid or expired password reset token.', 422);
        }
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters long.', 422);
        }

        $tokenHash = hash('sha256', $token);
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT id, user_id FROM password_resets
                 WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
                 LIMIT 1 FOR UPDATE'
            );
            $stmt->execute([$tokenHash]);
            $resetRow = $stmt->fetch();

            if (!$resetRow) {
                $pdo->rollBack();
                Response::error('Invalid or expired password reset token.', 422);
            }

            $userId = (int)$resetRow['user_id'];
            $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                ->execute([password_hash($password, PASSWORD_DEFAULT), $userId]);

            $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL')
                ->execute([$userId]);

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Response::ok(['message' => 'Your password has been reset successfully. You can now sign in.']);
    }

    public static function me(): never
    {
        $user = Auth::user();
        Response::ok(['user' => $user]);
    }

    public static function updateProfile(): never
    {
        $user = Auth::requireUser();
        $body = Response::readJsonBody();

        $name = trim((string)($body['name'] ?? $user['name']));
        $phone = trim((string)($body['phone'] ?? (string)($user['phone'] ?? '')));
        if (mb_strlen($name) < 2) {
            Response::error('Name must be at least 2 characters.', 422);
        }

        $pdo = Database::pdo();

        $newPwd = null;
        if (isset($body['new_password']) && (string)$body['new_password'] !== '') {
            $current = (string)($body['current_password'] ?? '');
            $candidatePwd = (string)$body['new_password'];
            $uStmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
            $uStmt->execute([(int)$user['id']]);
            $row = $uStmt->fetch();
            if (!$row || !password_verify($current, (string)$row['password_hash'])) {
                Response::error('Current password is incorrect.', 422);
            }
            if (strlen($candidatePwd) < 8) {
                Response::error('New password must be at least 8 characters.', 422);
            }
            $newPwd = $candidatePwd;
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?');
            $stmt->execute([$name, $phone !== '' ? $phone : null, (int)$user['id']]);

            if ($newPwd !== null) {
                $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                    ->execute([password_hash($newPwd, PASSWORD_DEFAULT), (int)$user['id']]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $updated = $pdo->prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?');
        $updated->execute([(int)$user['id']]);
        Response::ok(['user' => $updated->fetch()]);
    }

    public static function listAddresses(): never
    {
        $user = Auth::requireUser();
        $stmt = Database::pdo()->prepare(
            'SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC'
        );
        $stmt->execute([(int)$user['id']]);
        Response::ok(['addresses' => $stmt->fetchAll()]);
    }

    public static function saveAddress(): never
    {
        $user = Auth::requireUser();
        $body = Response::readJsonBody();

        $label = trim((string)($body['label'] ?? 'Home'));
        $recipient = trim((string)($body['recipient_name'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $line1 = trim((string)($body['address_line1'] ?? ''));
        $line2 = trim((string)($body['address_line2'] ?? ''));
        $city = trim((string)($body['city'] ?? ''));
        $state = trim((string)($body['state'] ?? ''));
        $pin = trim((string)($body['pin_code'] ?? ''));
        $country = trim((string)($body['country'] ?? 'India')) ?: 'India';
        $isDefault = !empty($body['is_default']) ? 1 : 0;

        if ($recipient === '' || $phone === '' || $line1 === '' || $city === '' || $state === '' || $pin === '') {
            Response::error('Please fill in all required address fields.', 422);
        }

        $pdo = Database::pdo();
        if ($isDefault === 1) {
            $pdo->prepare('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?')->execute([(int)$user['id']]);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO user_addresses (user_id, label, recipient_name, phone, address_line1, address_line2, city, state, pin_code, country, is_default)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([(int)$user['id'], $label, $recipient, $phone, $line1, $line2 ?: null, $city, $state, $pin, $country, $isDefault]);

        Response::ok(['id' => (int)$pdo->lastInsertId()], 201);
    }

    public static function deleteAddress(int $id): never
    {
        $user = Auth::requireUser();
        $stmt = Database::pdo()->prepare('DELETE FROM user_addresses WHERE id = ? AND user_id = ?');
        $stmt->execute([$id, (int)$user['id']]);
        Response::ok(['deleted' => $stmt->rowCount() > 0]);
    }
}
