<?php
declare(strict_types=1);

final class Csrf
{
    public const COOKIE_NAME = 'aakaaram_csrf';

    public static function ensureToken(): string
    {
        $existing = $_COOKIE[self::COOKIE_NAME] ?? '';
        if (is_string($existing) && preg_match('/^[a-f0-9]{64}$/', $existing)) {
            return $existing;
        }
        $token = bin2hex(random_bytes(32));
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        setcookie(self::COOKIE_NAME, $token, [
            'expires' => time() + 86400 * 7,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
        $_COOKIE[self::COOKIE_NAME] = $token;
        return $token;
    }

    public static function verify(): void
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            return;
        }

        $cookieToken = $_COOKIE[self::COOKIE_NAME] ?? '';
        $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';

        if (
            !is_string($cookieToken) ||
            !is_string($headerToken) ||
            $cookieToken === '' ||
            $headerToken === '' ||
            !hash_equals($cookieToken, $headerToken)
        ) {
            Response::error('Security verification failed (CSRF token invalid or expired). Please refresh and try again.', 419);
        }
    }
}
