<?php
declare(strict_types=1);

ini_set('display_errors', '0');
error_reporting(E_ALL);

// Load core classes
require_once __DIR__ . '/core/Config.php';
require_once __DIR__ . '/core/Database.php';
require_once __DIR__ . '/core/Response.php';
require_once __DIR__ . '/core/Auth.php';
require_once __DIR__ . '/core/Csrf.php';
require_once __DIR__ . '/core/RateLimiter.php';
require_once __DIR__ . '/core/Uploader.php';
require_once __DIR__ . '/core/Mailer.php';
require_once __DIR__ . '/core/Pricing.php';

require_once __DIR__ . '/controllers/PublicController.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/CategoryController.php';
require_once __DIR__ . '/controllers/ProductController.php';
require_once __DIR__ . '/controllers/CartController.php';
require_once __DIR__ . '/controllers/CheckoutController.php';
require_once __DIR__ . '/controllers/OrderController.php';
require_once __DIR__ . '/controllers/CustomInquiryController.php';
require_once __DIR__ . '/controllers/Admin/AdminProductController.php';
require_once __DIR__ . '/controllers/Admin/AdminOrderController.php';
require_once __DIR__ . '/controllers/Admin/AdminManagementController.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    Response::sendHeaders();
    http_response_code(204);
    exit;
}

// Parse API path cleanly whether served from /api/... on Apache or PHP built-in server
$uriPath = (string)(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$path = preg_replace('#^/api#', '', $uriPath) ?: '/';
$path = '/' . trim($path, '/');

// Stream uploaded files directly (no CSRF required on GET)
if ($method === 'GET' && $path === '/files') {
    PublicController::serveFile();
}

// Health check
if ($method === 'GET' && $path === '/health') {
    Response::ok(['status' => 'healthy', 'timestamp' => date('c')]);
}

// Enforce CSRF on all state-changing endpoints except /auth/logout when cookie is missing/expired
if (!($method === 'POST' && $path === '/auth/logout')) {
    Csrf::verify();
}

try {
    // Public Storefront & Bootstrap
    if ($method === 'GET' && $path === '/bootstrap') PublicController::bootstrap();
    if ($method === 'GET' && $path === '/categories') CategoryController::index();
    if ($method === 'GET' && $path === '/products') ProductController::index();
    if ($method === 'GET' && preg_match('#^/products/([^/]+)$#', $path, $m)) ProductController::show(urldecode($m[1]));

    // Cart
    if ($method === 'GET' && $path === '/cart') CartController::get();
    if ($method === 'POST' && $path === '/cart/items') CartController::addItem();
    if (($method === 'PATCH' || $method === 'PUT') && preg_match('#^/cart/items/(\d+)$#', $path, $m)) CartController::updateItem((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/cart/items/(\d+)$#', $path, $m)) CartController::removeItem((int)$m[1]);
    if ($method === 'POST' && $path === '/cart/coupon') CartController::applyCoupon();

    // Uploads (Customization & Custom Inquiries)
    if ($method === 'POST' && $path === '/uploads/customization') PublicController::uploadFile('customization');
    if ($method === 'POST' && $path === '/uploads/inquiry') PublicController::uploadFile('inquiries');

    // Checkout & Orders
    if ($method === 'POST' && $path === '/checkout/place-order') CheckoutController::placeOrder();
    if ($method === 'POST' && $path === '/checkout/verify-razorpay') CheckoutController::verifyRazorpay();
    if ($method === 'GET' && $path === '/orders/track') OrderController::trackPublic();
    if ($method === 'GET' && $path === '/orders/my') OrderController::myOrders();
    if ($method === 'GET' && preg_match('#^/orders/([^/]+)$#', $path, $m)) OrderController::show(urldecode($m[1]));

    // Custom Product Requests
    if ($method === 'POST' && $path === '/inquiries') CustomInquiryController::submit();
    if ($method === 'GET' && $path === '/inquiries/my') CustomInquiryController::myInquiries();

    // Marketing & Contact
    if ($method === 'POST' && $path === '/newsletter') PublicController::subscribeNewsletter();
    if ($method === 'POST' && $path === '/contact') PublicController::submitContact();

    // Customer Auth & Addresses
    if ($method === 'POST' && $path === '/auth/register') AuthController::register();
    if ($method === 'POST' && $path === '/auth/login') AuthController::login();
    if ($method === 'POST' && $path === '/auth/logout') AuthController::logout();
    if ($method === 'POST' && $path === '/auth/forgot-password') AuthController::forgotPassword();
    if ($method === 'POST' && $path === '/auth/reset-password') AuthController::resetPassword();
    if ($method === 'GET' && $path === '/auth/me') AuthController::me();
    if ($method === 'PUT' && $path === '/auth/profile') AuthController::updateProfile();
    if ($method === 'GET' && $path === '/account/addresses') AuthController::listAddresses();
    if ($method === 'POST' && $path === '/account/addresses') AuthController::saveAddress();
    if ($method === 'DELETE' && preg_match('#^/account/addresses/(\d+)$#', $path, $m)) AuthController::deleteAddress((int)$m[1]);

    // Admin Routes
    if ($method === 'GET' && $path === '/admin/overview') AdminProductController::overview();
    if ($method === 'GET' && $path === '/admin/products') AdminProductController::listProducts();
    if ($method === 'GET' && preg_match('#^/admin/products/(\d+)$#', $path, $m)) AdminProductController::getProduct((int)$m[1]);
    if ($method === 'POST' && $path === '/admin/products') AdminProductController::saveProduct(null);
    if ($method === 'PUT' && preg_match('#^/admin/products/(\d+)$#', $path, $m)) AdminProductController::saveProduct((int)$m[1]);
    if ($method === 'DELETE' && $path === '/admin/products/samples') AdminProductController::deleteSampleProducts();
    if ($method === 'DELETE' && preg_match('#^/admin/products/(\d+)$#', $path, $m)) AdminProductController::deleteProduct((int)$m[1]);

    if ($method === 'POST' && $path === '/admin/upload') AdminManagementController::uploadAdminMedia();

    if ($method === 'GET' && $path === '/admin/categories') AdminManagementController::listCategories();
    if ($method === 'POST' && $path === '/admin/categories') AdminManagementController::saveCategory(null);
    if ($method === 'PUT' && preg_match('#^/admin/categories/(\d+)$#', $path, $m)) AdminManagementController::saveCategory((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/admin/categories/(\d+)$#', $path, $m)) AdminManagementController::deleteCategory((int)$m[1]);

    if ($method === 'GET' && $path === '/admin/orders') AdminOrderController::listOrders();
    if ($method === 'PUT' && preg_match('#^/admin/orders/(\d+)$#', $path, $m)) AdminOrderController::updateOrder((int)$m[1]);

    if ($method === 'GET' && $path === '/admin/inquiries') AdminOrderController::listInquiries();
    if ($method === 'PUT' && preg_match('#^/admin/inquiries/(\d+)$#', $path, $m)) AdminOrderController::updateInquiry((int)$m[1]);

    if ($method === 'GET' && $path === '/admin/coupons') AdminManagementController::listCoupons();
    if ($method === 'POST' && $path === '/admin/coupons') AdminManagementController::saveCoupon(null);
    if ($method === 'PUT' && preg_match('#^/admin/coupons/(\d+)$#', $path, $m)) AdminManagementController::saveCoupon((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/admin/coupons/(\d+)$#', $path, $m)) AdminManagementController::deleteCoupon((int)$m[1]);

    if ($method === 'GET' && $path === '/admin/customers') AdminManagementController::listCustomers();
    if ($method === 'PUT' && preg_match('#^/admin/customers/(\d+)$#', $path, $m)) AdminManagementController::toggleCustomer((int)$m[1]);

    if ($method === 'GET' && $path === '/admin/banners') AdminManagementController::listBanners();
    if ($method === 'POST' && $path === '/admin/banners') AdminManagementController::saveBanner(null);
    if ($method === 'PUT' && preg_match('#^/admin/banners/(\d+)$#', $path, $m)) AdminManagementController::saveBanner((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/admin/banners/(\d+)$#', $path, $m)) AdminManagementController::deleteBanner((int)$m[1]);

    if ($method === 'GET' && $path === '/admin/settings') AdminManagementController::getSettings();
    if ($method === 'PUT' && $path === '/admin/settings') AdminManagementController::saveSettings();

    if ($method === 'GET' && $path === '/admin/subscribers') AdminManagementController::listSubscribers();
    if ($method === 'DELETE' && preg_match('#^/admin/subscribers/(\d+)$#', $path, $m)) AdminManagementController::deleteSubscriber((int)$m[1]);
    if ($method === 'PUT' && preg_match('#^/admin/contact-messages/(\d+)$#', $path, $m)) AdminManagementController::updateContactMessage((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/admin/contact-messages/(\d+)$#', $path, $m)) AdminManagementController::deleteContactMessage((int)$m[1]);

    Response::error('API endpoint not found.', 404);
} catch (Throwable $e) {
    $msg = Config::isLocal() ? ('Server error: ' . $e->getMessage()) : 'An unexpected server error occurred.';
    Response::error($msg, 500);
}
