<?php
declare(strict_types=1);

final class Config
{
    private static ?array $data = null;

    public static function all(): array
    {
        if (self::$data !== null) {
            return self::$data;
        }

        $candidates = [];
        $envPath = getenv('AAKAARAM_CONFIG_PATH');
        if (is_string($envPath) && $envPath !== '') {
            $candidates[] = $envPath;
        }

        // Hostinger recommended path: outside public_html (../aakaaram_config/secrets.php)
        $candidates[] = dirname(__DIR__, 3) . '/aakaaram_config/secrets.php';
        $candidates[] = dirname(__DIR__, 2) . '/aakaaram_config/secrets.php';
        // Local development secrets inside backend/config_outside_public/
        $candidates[] = dirname(__DIR__, 2) . '/config_outside_public/secrets.local.php';
        $candidates[] = dirname(__DIR__, 2) . '/config_outside_public/secrets.example.php';

        foreach ($candidates as $file) {
            if (is_file($file)) {
                $loaded = require $file;
                if (is_array($loaded)) {
                    self::$data = $loaded;
                    return self::$data;
                }
            }
        }

        throw new RuntimeException('Configuration file not found.');
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $config = self::all();
        $segments = explode('.', $key);
        $current = $config;
        foreach ($segments as $segment) {
            if (!is_array($current) || !array_key_exists($segment, $current)) {
                return $default;
            }
            $current = $current[$segment];
        }
        return $current;
    }

    public static function isLocal(): bool
    {
        return self::get('app_env', 'production') === 'local';
    }
}
