<?php
declare(strict_types=1);

$webPort = getenv('E2E_WEB_PORT') ?: '14173';
$baseUrl = rtrim((string)(getenv('E2E_BASE_URL') ?: "http://127.0.0.1:{$webPort}"), '/');
$dbName = getenv('E2E_DB_NAME') ?: 'aakaaram_studio_e2e';
$dbPort = (int)(getenv('E2E_DB_PORT') ?: 3306);
$dbUser = getenv('E2E_DB_USER') !== false ? (string)getenv('E2E_DB_USER') : 'root';
$dbPass = getenv('E2E_DB_PASS') !== false ? (string)getenv('E2E_DB_PASS') : '';
$uploadsDir = getenv('E2E_UPLOADS_DIR') ?: (__DIR__ . '/.tmp/uploads');

return [
    'app_env' => 'local',
    'app_url' => $baseUrl,
    'api_base' => '/api',
    'app_secret' => 'aakaaram-e2e-test-secret-0123456789abcdef0123456789abcdef012345',

    'db' => [
        'host' => '127.0.0.1',
        'port' => $dbPort,
        'name' => $dbName,
        'user' => $dbUser,
        'pass' => $dbPass,
        'charset' => 'utf8mb4',
    ],

    'razorpay' => [
        'key_id' => 'rzp_test_aakaaram_e2e',
        'key_secret' => 'rzp_test_secret_aakaaram_e2e',
        'webhook_secret' => 'rzp_webhook_secret_aakaaram_e2e',
    ],

    'mail' => [
        'enabled' => false,
        'from_email' => 'no-reply@aakaaramstudio.in',
        'from_name' => 'Aakaaram Studio',
        'admin_notify_email' => 'aakaaramstudio@gmail.com',
    ],

    'uploads_dir' => $uploadsDir,
    'uploads_public_prefix' => '/api/files',
];
