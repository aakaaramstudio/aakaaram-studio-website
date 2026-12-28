<?php
declare(strict_types=1);

/**
 * Aakaaram Studio Database & Admin Setup Script.
 * Run once via CLI: `php install.php`
 * Or via Hostinger web setup with `?token=YOUR_SETUP_TOKEN` (then delete or lock).
 */

$apiCoreCandidates = array_filter([
    getenv('AAKAARAM_API_DIR') ? rtrim((string)getenv('AAKAARAM_API_DIR'), '/\\') . '/core' : null,
    __DIR__ . '/api/core',
    dirname(__DIR__) . '/api/core',
    dirname(__DIR__) . '/public_html_api/core',
]);

$coreDir = null;
foreach ($apiCoreCandidates as $candidate) {
    if (is_file($candidate . '/Config.php') && is_file($candidate . '/Database.php')) {
        $coreDir = $candidate;
        break;
    }
}
if ($coreDir === null) {
    throw new RuntimeException('Unable to locate API core files (Config.php, Database.php).');
}

require_once $coreDir . '/Config.php';
require_once $coreDir . '/Database.php';

$lockFile = __DIR__ . '/.installed.lock';
if (is_file($lockFile)) {
    echo "Installation already completed (.installed.lock present).\n";
    exit(0);
}

$isCli = PHP_SAPI === 'cli';
if (!$isCli) {
    $expectedToken = (string)Config::get('install_token', '');
    $givenToken = (string)($_GET['token'] ?? '');
    if ($expectedToken === '' || !hash_equals($expectedToken, $givenToken)) {
        http_response_code(403);
        echo 'Forbidden: Invalid or missing install token.';
        exit(1);
    }
}

$dbCfg = Config::get('db');
$host = $dbCfg['host'] ?? '127.0.0.1';
$port = (int)($dbCfg['port'] ?? 3306);
$dbName = $dbCfg['name'] ?? 'aakaaram_studio';
$user = $dbCfg['user'] ?? 'root';
$pass = $dbCfg['pass'] ?? '';

// Try creating the database when running with sufficient privileges; on shared hosting DBs pre-created in hPanel this may be denied
try {
    $rootPdo = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    $safeDbName = str_replace('`', '``', $dbName);
    $rootPdo->exec("CREATE DATABASE IF NOT EXISTS `{$safeDbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
} catch (PDOException) {
    // Proceed to connect directly to the configured database via Database::pdo()
}

$pdo = Database::pdo();

$runSqlFile = static function (PDO $pdo, string $path): void {
    $sql = file_get_contents($path);
    if ($sql === false) {
        throw new RuntimeException("Cannot read SQL file: {$path}");
    }
    // Strip single-line comments and execute statements cleanly
    $lines = preg_split('/\R/', $sql) ?: [];
    $clean = [];
    foreach ($lines as $line) {
        if (str_starts_with(ltrim($line), '--')) continue;
        $clean[] = $line;
    }
    $statements = array_filter(array_map('trim', explode(";\n", implode("\n", $clean))));
    foreach ($statements as $stmt) {
        if ($stmt !== '') {
            $pdo->exec($stmt);
        }
    }
};

$runSqlFile($pdo, __DIR__ . '/schema.sql');
$runSqlFile($pdo, __DIR__ . '/seed.sql');

// Ensure Admin user exists
$adminEmail = getenv('AAKAARAM_ADMIN_EMAIL') ?: 'admin@aakaaramstudio.in';
$adminPassword = getenv('AAKAARAM_ADMIN_PASSWORD') ?: 'AakaaramAdmin@2026!';
$adminName = 'Aakaaram Studio Admin';

$chk = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
$chk->execute([$adminEmail]);
if (!$chk->fetch()) {
    $ins = $pdo->prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "admin")');
    $ins->execute([$adminName, $adminEmail, '+91 91069 92275', password_hash($adminPassword, PASSWORD_DEFAULT)]);
}

file_put_contents($lockFile, 'Installed on ' . date('c') . "\n");
echo "Aakaaram Studio database installed and seeded successfully.\n";
echo "Admin Login: {$adminEmail}\n";
