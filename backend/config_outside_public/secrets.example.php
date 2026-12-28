<?php
declare(strict_types=1);

/**
 * Secrets & environment configuration template.
 * PRODUCTION (Hostinger): Copy this file to a folder OUTSIDE public_html,
 * e.g., /home/u123456789/aakaaram_config/secrets.php and fill in real credentials.
 * NEVER commit real production secrets into version control.
 */
return [
    'app_env' => 'production', // 'local' | 'production'
    'app_url' => 'https://yourdomain.in',
    'api_base' => '/api',
    'app_secret' => 'CHANGE_ME_TO_A_64_CHAR_RANDOM_HEX_STRING_BEFORE_DEPLOYING',

    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'aakaaram_studio',
        'user' => 'root',
        'pass' => '',
        'charset' => 'utf8mb4',
    ],

    // Future payment gateway integration (keep keys server-side only)
    'razorpay' => [
        'key_id' => '',
        'key_secret' => '',
        'webhook_secret' => '',
    ],

    // Optional SMTP / Notification email
    'mail' => [
        'enabled' => false,
        'from_email' => 'no-reply@aakaaramstudio.in',
        'from_name' => 'Aakaaram Studio',
        'admin_notify_email' => 'aakaaramstudio@gmail.com',
    ],

    // Optional temporary setup token for web-based install.php (clear or remove install.php after setup)
    'install_token' => '',

    // Upload storage path (outside public_html on Hostinger so user uploads are never directly script-executable)
    'uploads_dir' => dirname(__DIR__) . '/aakaaram_uploads',
    'uploads_public_prefix' => '/api/files',
];
