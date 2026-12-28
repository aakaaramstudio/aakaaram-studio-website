<?php
declare(strict_types=1);

$configPath = getenv('AAKAARAM_CONFIG_PATH');
if (!is_string($configPath) || $configPath === '') {
    putenv('AAKAARAM_CONFIG_PATH=' . __DIR__ . '/secrets.e2e.php');
}

$rootDir = dirname(__DIR__, 2);
require_once $rootDir . '/backend/public_html_api/core/Config.php';

$dbCfg = Config::get('db');
$host = (string)($dbCfg['host'] ?? '127.0.0.1');
$port = (int)($dbCfg['port'] ?? 3306);
$dbName = (string)($dbCfg['name'] ?? '');
$user = (string)($dbCfg['user'] ?? 'root');
$pass = (string)($dbCfg['pass'] ?? '');
$charset = (string)($dbCfg['charset'] ?? 'utf8mb4');

if ($dbName === '' || strtolower($dbName) === 'aakaaram_studio') {
    fwrite(STDERR, "Refusing to reset database '{$dbName}'. Target must be an isolated E2E database.\n");
    exit(1);
}

if (!preg_match('/^[a-zA-Z0-9_]+$/', $dbName)) {
    fwrite(STDERR, "Invalid E2E database name '{$dbName}'. Only [a-zA-Z0-9_] allowed.\n");
    exit(1);
}

/**
 * Quote-aware SQL statement splitter so multi-statement SQL files work cleanly
 * with PDO::ATTR_EMULATE_PREPARES => false.
 *
 * @return list<string>
 */
function splitSqlStatements(string $sql): array
{
    $statements = [];
    $buffer = '';
    $len = strlen($sql);
    $inSingle = false;
    $inDouble = false;
    $inBacktick = false;
    $inLineComment = false;
    $inBlockComment = false;

    for ($i = 0; $i < $len; $i++) {
        $ch = $sql[$i];
        $next = $i + 1 < $len ? $sql[$i + 1] : '';

        if ($inLineComment) {
            if ($ch === "\n") {
                $inLineComment = false;
                $buffer .= $ch;
            }
            continue;
        }

        if ($inBlockComment) {
            if ($ch === '*' && $next === '/') {
                $inBlockComment = false;
                $i++;
            }
            continue;
        }

        if (!$inSingle && !$inDouble && !$inBacktick) {
            if ($ch === '-' && $next === '-' && ($i + 2 >= $len || ctype_space($sql[$i + 2]))) {
                $inLineComment = true;
                $i++;
                continue;
            }
            if ($ch === '#') {
                $inLineComment = true;
                continue;
            }
            if ($ch === '/' && $next === '*') {
                $inBlockComment = true;
                $i++;
                continue;
            }
        }

        if ($ch === "'" && !$inDouble && !$inBacktick) {
            $buffer .= $ch;
            if ($inSingle) {
                if ($next === "'") {
                    $buffer .= $next;
                    $i++;
                    continue;
                }
                $backslashes = 0;
                for ($j = $i - 1; $j >= 0 && $sql[$j] === '\\'; $j--) {
                    $backslashes++;
                }
                if ($backslashes % 2 === 0) {
                    $inSingle = false;
                }
            } else {
                $inSingle = true;
            }
            continue;
        }

        if ($ch === '"' && !$inSingle && !$inBacktick) {
            $buffer .= $ch;
            if ($inDouble) {
                $backslashes = 0;
                for ($j = $i - 1; $j >= 0 && $sql[$j] === '\\'; $j--) {
                    $backslashes++;
                }
                if ($backslashes % 2 === 0) {
                    $inDouble = false;
                }
            } else {
                $inDouble = true;
            }
            continue;
        }

        if ($ch === '`' && !$inSingle && !$inDouble) {
            $inBacktick = !$inBacktick;
            $buffer .= $ch;
            continue;
        }

        if ($ch === ';' && !$inSingle && !$inDouble && !$inBacktick) {
            $trimmed = trim($buffer);
            if ($trimmed !== '') {
                $statements[] = $trimmed;
            }
            $buffer = '';
            continue;
        }

        $buffer .= $ch;
    }

    $tail = trim($buffer);
    if ($tail !== '') {
        $statements[] = $tail;
    }

    return $statements;
}

function assertValidPathSegmentsForContainment(string $path): void
{
    if (preg_match('/^[a-zA-Z]:(?![\/\\\\])/', $path) === 1) {
        throw new InvalidArgumentException("Windows drive-relative paths are not allowed ('{$path}').");
    }

    $hasDrivePrefix = preg_match('/^[a-zA-Z]:[\/\\\\]/', $path) === 1;
    $segments = preg_split('/[\/\\\\]/', $path);
    if ($segments === false) {
        throw new InvalidArgumentException("Unable to inspect path segments ('{$path}').");
    }

    foreach ($segments as $index => $segment) {
        if ($index === 0 && $hasDrivePrefix) {
            continue;
        }
        if (str_contains($segment, ':')) {
            throw new InvalidArgumentException("Path segment '{$segment}' contains forbidden ':'.");
        }
    }
}

function normalizePathForContainment(string $path): string
{
    assertValidPathSegmentsForContainment($path);

    $normalized = str_replace('\\', '/', $path);
    $isUnc = str_starts_with($normalized, '//');
    $drive = '';
    if (preg_match('/^([a-zA-Z]:)(\/.*)$/', $normalized, $m)) {
        $drive = strtolower($m[1]);
        $rest = $m[2];
    } elseif ($isUnc) {
        $rest = $normalized;
    } elseif (str_starts_with($normalized, '/')) {
        $drive = '/';
        $rest = substr($normalized, 1);
    } else {
        $cwd = getcwd();
        $cwdNorm = str_replace('\\', '/', $cwd !== false ? $cwd : __DIR__);
        return normalizePathForContainment($cwdNorm . '/' . $normalized);
    }

    $parts = explode('/', $rest);
    $stack = [];
    foreach ($parts as $part) {
        if ($part === '' || $part === '.') {
            continue;
        }
        if ($part === '..') {
            array_pop($stack);
            continue;
        }
        $stack[] = $part;
    }

    if ($drive === '/') {
        $lexical = '/' . implode('/', $stack);
    } elseif ($isUnc) {
        $lexical = '//' . implode('/', $stack);
    } else {
        $lexical = $drive . '/' . implode('/', $stack);
    }

    $probe = $lexical;
    $suffix = [];
    while ($probe !== '' && $probe !== '/' && !preg_match('/^[a-zA-Z]:\/?$/', $probe)) {
        if (file_exists($probe)) {
            $real = realpath($probe);
            if ($real !== false) {
                $realNorm = rtrim(str_replace('\\', '/', $real), '/');
                if (PHP_OS_FAMILY === 'Windows') {
                    $realNorm = strtolower($realNorm);
                }
                if (!empty($suffix)) {
                    $tail = implode('/', array_reverse($suffix));
                    if (PHP_OS_FAMILY === 'Windows') {
                        $tail = strtolower($tail);
                    }
                    return $realNorm . '/' . $tail;
                }
                return $realNorm;
            }
            break;
        }
        $parent = str_replace('\\', '/', dirname($probe));
        if ($parent === $probe) {
            break;
        }
        $suffix[] = basename($probe);
        $probe = $parent;
    }

    if (PHP_OS_FAMILY === 'Windows') {
        $lexical = strtolower($lexical);
    }
    return rtrim($lexical, '/');
}

function assertSafeUploadsDir(string $uploadsDir): void
{
    if ($uploadsDir === '') {
        fwrite(STDERR, "Refusing to reset uploads directory: uploads_dir is empty.\n");
        exit(1);
    }

    $tmpBase = __DIR__ . DIRECTORY_SEPARATOR . '.tmp';
    try {
        assertValidPathSegmentsForContainment($uploadsDir);
        $allowedRoot = normalizePathForContainment($tmpBase);
        $resolvedUploads = normalizePathForContainment($uploadsDir);
    } catch (InvalidArgumentException $e) {
        fwrite(
            STDERR,
            "Refusing to reset uploads directory '{$uploadsDir}'. Target must resolve inside '{$tmpBase}' ({$e->getMessage()})\n"
        );
        exit(1);
    }

    if (!str_starts_with($resolvedUploads, $allowedRoot . '/')) {
        fwrite(
            STDERR,
            "Refusing to reset uploads directory '{$uploadsDir}'. Target must resolve inside '{$tmpBase}'.\n"
        );
        exit(1);
    }
}

$uploadsDir = (string)Config::get('uploads_dir');
assertSafeUploadsDir($uploadsDir);

function removeDirectoryRecursive(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    $items = scandir($dir);
    if ($items === false) {
        return;
    }
    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }
        $target = $dir . DIRECTORY_SEPARATOR . $item;
        if (is_dir($target) && !is_link($target)) {
            removeDirectoryRecursive($target);
        } else {
            @unlink($target);
        }
    }
    @rmdir($dir);
}

$serverPdo = new PDO("mysql:host={$host};port={$port};charset={$charset}", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

$serverPdo->exec("DROP DATABASE IF EXISTS `{$dbName}`");
$serverPdo->exec("CREATE DATABASE `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");

$pdo = new PDO("mysql:host={$host};port={$port};dbname={$dbName};charset={$charset}", $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

foreach (['schema.sql', 'seed.sql'] as $sqlFile) {
    $path = $rootDir . '/backend/database/' . $sqlFile;
    $sql = file_get_contents($path);
    if ($sql === false) {
        throw new RuntimeException("Unable to read SQL file: {$path}");
    }
    foreach (splitSqlStatements($sql) as $stmt) {
        $pdo->exec($stmt);
    }
}

$adminEmail = getenv('AAKAARAM_ADMIN_EMAIL') ?: 'admin@aakaaramstudio.in';
$adminPassword = getenv('AAKAARAM_ADMIN_PASSWORD') ?: 'AakaaramAdmin@2026!';
$adminStmt = $pdo->prepare(
    'INSERT INTO users (name, email, phone, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)'
);
$adminStmt->execute([
    'Aakaaram Studio Admin',
    $adminEmail,
    '+91 91069 92275',
    password_hash($adminPassword, PASSWORD_DEFAULT),
    'admin',
]);

$uploadsDir = (string)Config::get('uploads_dir');
assertSafeUploadsDir($uploadsDir);
removeDirectoryRecursive($uploadsDir);
if (!is_dir($uploadsDir) && !mkdir($uploadsDir, 0775, true) && !is_dir($uploadsDir)) {
    throw new RuntimeException("Failed to recreate uploads_dir: {$uploadsDir}");
}
$htaccessContent = "Options -Indexes -ExecCGI\n<FilesMatch \"\\.(php|phtml|php3|php4|php5|phar|pl|py|jsp|asp|sh|cgi|exe|bat|cmd)$\">\n    Require all denied\n</FilesMatch>\n";
file_put_contents($uploadsDir . DIRECTORY_SEPARATOR . '.htaccess', $htaccessContent);

$resolvedUploads = realpath($uploadsDir);
if ($resolvedUploads === false) {
    throw new RuntimeException("realpath() failed for uploads_dir: {$uploadsDir}");
}

echo "E2E DB '{$dbName}' reset and seeded (uploads: {$resolvedUploads}).\n";
