<?php
declare(strict_types=1);

final class Auth
{
    public const COOKIE_NAME = 'aakaaram_auth';
    private static ?array $cachedUser = null;
    private static bool $resolved = false;

    public static function secret(): string
    {
        return (string)Config::get('app_secret', 'fallback-secret-change-in-production');
    }

    public static function issueToken(int $userId, string $role, int $ttlSeconds = 604800): string
    {
        $payload = [
            'uid' => $userId,
            'role' => $role,
            'exp' => time() + $ttlSeconds,
            'nonce' => bin2hex(random_bytes(8)),
        ];
        $encoded = self::base64UrlEncode((string)json_encode($payload));
        $sig = hash_hmac('sha256', $encoded, self::secret(), true);
        return $encoded . '.' . self::base64UrlEncode($sig);
    }

    public static function setAuthCookie(string $token, int $ttlSeconds = 604800): void
    {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        setcookie(self::COOKIE_NAME, $token, [
            'expires' => time() + $ttlSeconds,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    public static function clearAuthCookie(): void
    {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        setcookie(self::COOKIE_NAME, '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        unset($_COOKIE[self::COOKIE_NAME]);
    }

    public static function user(): ?array
    {
        if (self::$resolved) {
            return self::$cachedUser;
        }
        self::$resolved = true;

        $token = $_COOKIE[self::COOKIE_NAME] ?? '';
        if ($token === '' && !empty($_SERVER['HTTP_AUTHORIZATION'])) {
            if (preg_match('/^Bearer\s+(.+)$/i', $_SERVER['HTTP_AUTHORIZATION'], $m)) {
                $token = trim($m[1]);
            }
        }
        if ($token === '' || !str_contains($token, '.')) {
            return null;
        }

        [$encoded, $sigEncoded] = explode('.', $token, 2);
        $expectedSig = self::base64UrlEncode(hash_hmac('sha256', $encoded, self::secret(), true));
        if (!hash_equals($expectedSig, $sigEncoded)) {
            return null;
        }

        $payload = json_decode(self::base64UrlDecode($encoded), true);
        if (!is_array($payload) || empty($payload['uid']) || empty($payload['exp']) || (int)$payload['exp'] < time()) {
            return null;
        }

        $stmt = Database::pdo()->prepare(
            'SELECT id, name, email, phone, role, is_active, created_at FROM users WHERE id = ? LIMIT 1'
        );
        $stmt->execute([(int)$payload['uid']]);
        $user = $stmt->fetch();
        if (!$user || (int)$user['is_active'] !== 1) {
            return null;
        }

        self::$cachedUser = $user;
        return $user;
    }

    public static function requireUser(): array
    {
        $user = self::user();
        if (!$user) {
            Response::error('Authentication required. Please sign in.', 401);
        }
        return $user;
    }

    public static function requireAdmin(): array
    {
        $user = self::requireUser();
        if ($user['role'] !== 'admin') {
            Response::error('Administrator access required.', 403);
        }
        return $user;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $pad = strlen($data) % 4;
        if ($pad > 0) {
            $data .= str_repeat('=', 4 - $pad);
        }
        return (string)base64_decode(strtr($data, '-_', '+/'));
    }
}
