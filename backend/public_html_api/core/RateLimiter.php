<?php
declare(strict_types=1);

final class RateLimiter
{
    public static function check(string $bucket, int $maxHits = 30, int $windowSeconds = 60): void
    {
        $ip = self::clientIp();
        $key = substr($bucket . ':' . hash('sha256', $ip), 0, 150);
        $now = time();

        try {
            $pdo = Database::pdo();
            if (random_int(1, 50) === 1) {
                $cutoff = $now - max($windowSeconds, 3600);
                $pdo->prepare('DELETE FROM rate_limits WHERE window_start < ?')->execute([$cutoff]);
            }
            $stmt = $pdo->prepare('SELECT hits, window_start FROM rate_limits WHERE rate_key = ? LIMIT 1');
            $stmt->execute([$key]);
            $row = $stmt->fetch();

            if (!$row || ($now - (int)$row['window_start']) >= $windowSeconds) {
                $upsert = $pdo->prepare(
                    'INSERT INTO rate_limits (rate_key, hits, window_start) VALUES (?, 1, ?)
                     ON DUPLICATE KEY UPDATE hits = 1, window_start = VALUES(window_start)'
                );
                $upsert->execute([$key, $now]);
                return;
            }

            $hits = (int)$row['hits'] + 1;
            if ($hits > $maxHits) {
                $retryAfter = max(1, $windowSeconds - ($now - (int)$row['window_start']));
                header('Retry-After: ' . $retryAfter);
                Response::error('Too many requests. Please wait a moment and try again.', 429);
            }

            $upd = $pdo->prepare('UPDATE rate_limits SET hits = hits + 1 WHERE rate_key = ?');
            $upd->execute([$key]);
        } catch (Throwable) {
            // Do not fail open/crash if rate_limits table is temporarily unavailable during install
        }
    }

    public static function clientIp(): string
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
    }
}
