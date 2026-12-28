<?php
declare(strict_types=1);

final class Assertions
{
    public static int $passed = 0;
    public static int $failed = 0;
    /** @var string[] */
    public static array $failures = [];

    public static function assertTrue(bool $condition, string $message): void
    {
        if ($condition) {
            self::$passed++;
            return;
        }
        self::$failed++;
        self::$failures[] = $message;
        throw new RuntimeException('Assertion failed: ' . $message);
    }

    public static function assertFalse(bool $condition, string $message): void
    {
        self::assertTrue(!$condition, $message);
    }

    public static function assertSame(mixed $expected, mixed $actual, string $message): void
    {
        if ($expected === $actual) {
            self::$passed++;
            return;
        }
        $expStr = var_export($expected, true);
        $actStr = var_export($actual, true);
        self::assertTrue(false, "{$message} (expected {$expStr}, got {$actStr})");
    }

    public static function assertEquals(mixed $expected, mixed $actual, string $message): void
    {
        if ($expected == $actual) {
            self::$passed++;
            return;
        }
        $expStr = var_export($expected, true);
        $actStr = var_export($actual, true);
        self::assertTrue(false, "{$message} (expected {$expStr}, got {$actStr})");
    }

    public static function assertStatus(int $expectedStatus, array $response, string $context): void
    {
        $actual = (int)($response['status'] ?? 0);
        if ($actual === $expectedStatus) {
            self::$passed++;
            return;
        }
        $body = (string)($response['raw'] ?? '');
        self::assertTrue(
            false,
            "{$context}: expected HTTP {$expectedStatus}, got HTTP {$actual}. Body: {$body}"
        );
    }

    public static function assertContains(string $needle, string $haystack, string $message): void
    {
        self::assertTrue(str_contains($haystack, $needle), "{$message} (missing '{$needle}')");
    }
}
