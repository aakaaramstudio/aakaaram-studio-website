<?php
declare(strict_types=1);

require_once __DIR__ . '/Assertions.php';
require_once __DIR__ . '/HttpClient.php';

$rootDir = dirname(__DIR__, 2);
$runtimeDir = __DIR__ . '/.runtime';
$uploadsDir = $runtimeDir . '/uploads';
$configPath = $runtimeDir . '/secrets.test.php';
$testDbName = 'aakaaram_studio_test';

// Clean up any leftover runtime dir first
$removeDir = static function (string $dir) use (&$removeDir): void {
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
        $p = $dir . DIRECTORY_SEPARATOR . $item;
        if (is_dir($p)) {
            $removeDir($p);
        } else {
            @unlink($p);
        }
    }
    @rmdir($dir);
};

$removeDir($runtimeDir);
mkdir($uploadsDir . '/public/2026-11', 0755, true);
mkdir($uploadsDir . '/products/2026-11', 0755, true);

// Create public file fixtures for GET /api/files tests
file_put_contents(
    $uploadsDir . '/public/2026-11/sample.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#C85A32"/></svg>'
);
$im = imagecreatetruecolor(16, 16);
imagejpeg($im, $uploadsDir . '/products/2026-11/sample.jpg', 90);
imagedestroy($im);

// Inherit local MariaDB credentials if present
$baseCfg = [];
$localCfgFile = $rootDir . '/backend/config_outside_public/secrets.local.php';
if (is_file($localCfgFile)) {
    $loaded = require $localCfgFile;
    if (is_array($loaded)) {
        $baseCfg = $loaded;
    }
}

$dbHost = $baseCfg['db']['host'] ?? '127.0.0.1';
$dbPort = (int)($baseCfg['db']['port'] ?? 3306);
$dbUser = $baseCfg['db']['user'] ?? 'root';
$dbPass = $baseCfg['db']['pass'] ?? '';

$testConfig = [
    'app_env' => 'local',
    'app_url' => 'http://127.0.0.1:5173',
    'api_base' => '/api',
    'app_secret' => 'test-secret-key-aakaaram-studio-m1-verification-0123456789abcdef',
    'db' => [
        'host' => $dbHost,
        'port' => $dbPort,
        'name' => $testDbName,
        'user' => $dbUser,
        'pass' => $dbPass,
        'charset' => 'utf8mb4',
    ],
    'razorpay' => [
        'key_id' => 'rzp_test_local',
        'key_secret' => 'rzp_secret_local_123',
        'webhook_secret' => 'rzp_webhook_secret_123',
    ],
    'mail' => [
        'enabled' => false,
        'from_email' => 'no-reply@aakaaramstudio.in',
        'from_name' => 'Aakaaram Studio',
        'admin_notify_email' => 'aakaaramstudio@gmail.com',
    ],
    'install_token' => 'test-install-token',
    'uploads_dir' => $uploadsDir,
    'uploads_public_prefix' => '/api/files',
];

file_put_contents($configPath, "<?php\ndeclare(strict_types=1);\nreturn " . var_export($testConfig, true) . ";\n");

// Connect to MariaDB & load schema.sql + seed.sql into isolated test DB
$rootPdo = new PDO("mysql:host={$dbHost};port={$dbPort};charset=utf8mb4", $dbUser, $dbPass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);
$rootPdo->exec("DROP DATABASE IF EXISTS `{$testDbName}`");
$rootPdo->exec("CREATE DATABASE `{$testDbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");

$pdo = new PDO(
    "mysql:host={$dbHost};port={$dbPort};dbname={$testDbName};charset=utf8mb4",
    $dbUser,
    $dbPass,
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]
);

$runSqlFile = static function (PDO $pdo, string $path): void {
    $sql = file_get_contents($path);
    if ($sql === false) {
        throw new RuntimeException("Cannot read SQL file: {$path}");
    }
    $lines = preg_split('/\R/', $sql) ?: [];
    $clean = [];
    foreach ($lines as $line) {
        if (str_starts_with(ltrim($line), '--')) {
            continue;
        }
        $clean[] = $line;
    }
    $statements = array_filter(array_map('trim', explode(";\n", implode("\n", $clean))));
    foreach ($statements as $stmt) {
        if ($stmt !== '') {
            $pdo->exec($stmt);
        }
    }
};

$runSqlFile($pdo, $rootDir . '/backend/database/schema.sql');
$runSqlFile($pdo, $rootDir . '/backend/database/seed.sql');

$adminEmail = 'admin@aakaaramstudio.in';
$adminPassword = 'AakaaramAdmin@2026!';
$pdo->prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "admin")')
    ->execute(['Aakaaram Studio Admin', $adminEmail, '+91 91069 92275', password_hash($adminPassword, PASSWORD_DEFAULT)]);

// Find free ephemeral port
$sock = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
if ($sock === false) {
    throw new RuntimeException("Unable to bind ephemeral port: {$errstr}");
}
$sockName = stream_socket_get_name($sock, false);
fclose($sock);
[, $port] = explode(':', (string)$sockName);

$baseUrl = "http://127.0.0.1:{$port}";
$docRoot = $rootDir . '/backend/public_html_api';
$router = $docRoot . '/router_local.php';

$serverCmd = [
    PHP_BINARY,
    '-S',
    "127.0.0.1:{$port}",
    '-t',
    $docRoot,
    $router,
];

$env = getenv();
if (!is_array($env)) {
    $env = [];
}
$env['AAKAARAM_CONFIG_PATH'] = $configPath;

$descriptors = [
    0 => ['pipe', 'r'],
    1 => ['file', $runtimeDir . '/server.out.log', 'w'],
    2 => ['file', $runtimeDir . '/server.err.log', 'w'],
];

$serverProc = proc_open($serverCmd, $descriptors, $pipes, $rootDir, $env);
if (!is_resource($serverProc)) {
    throw new RuntimeException('Failed to start PHP built-in test server.');
}
if (isset($pipes[0]) && is_resource($pipes[0])) {
    fclose($pipes[0]);
}

$cleanup = static function () use (&$serverProc, $removeDir, $runtimeDir, $rootPdo, $testDbName): void {
    if (is_resource($serverProc)) {
        @proc_terminate($serverProc);
        @proc_close($serverProc);
        $serverProc = null;
    }
    try {
        $rootPdo->exec("DROP DATABASE IF EXISTS `{$testDbName}`");
    } catch (Throwable) {
    }
    $removeDir($runtimeDir);
};

register_shutdown_function($cleanup);

// Wait for /api/health
$client = new HttpClient($baseUrl);
$ready = false;
$deadline = microtime(true) + 8.0;
while (microtime(true) < $deadline) {
    try {
        $res = $client->request('GET', '/api/health');
        if ($res['status'] === 200 && !empty($res['json']['ok'])) {
            $ready = true;
            break;
        }
    } catch (Throwable) {
    }
    usleep(100000);
}

if (!$ready) {
    throw new RuntimeException('Test PHP server failed to respond on /api/health.');
}

$ctx = [
    'rootDir' => $rootDir,
    'runtimeDir' => $runtimeDir,
    'uploadsDir' => $uploadsDir,
    'configPath' => $configPath,
    'baseUrl' => $baseUrl,
    'pdo' => $pdo,
    'client' => $client,
    'adminEmail' => $adminEmail,
    'adminPassword' => $adminPassword,
    'razorpaySecret' => $testConfig['razorpay']['key_secret'],
    'db' => $testConfig['db'],
];

$suites = glob(__DIR__ . '/[0-9][0-9]_*_test.php');
sort($suites);

echo "Running Aakaaram Studio M1 API Integration Test Suite ({$baseUrl})...\n";
$suiteFailed = false;

foreach ($suites as $suiteFile) {
    $suiteName = basename($suiteFile);
    $beforePassed = Assertions::$passed;
    try {
        $fn = require $suiteFile;
        $fn($ctx);
        $delta = Assertions::$passed - $beforePassed;
        echo "  [PASS] {$suiteName} ({$delta} assertions)\n";
    } catch (Throwable $e) {
        $suiteFailed = true;
        echo "  [FAIL] {$suiteName}: {$e->getMessage()}\n";
    }
}

echo "\nSummary: " . Assertions::$passed . " passed, " . Assertions::$failed . " failed.\n";
if ($suiteFailed || Assertions::$failed > 0) {
    exit(1);
}
exit(0);
