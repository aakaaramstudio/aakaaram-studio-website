<?php
declare(strict_types=1);

final class OrderController
{
    public const STAGES = [
        'order_placed',
        'payment_confirmed',
        'processing',
        'printing_in_progress',
        'quality_check',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
    ];

    public static function myOrders(): never
    {
        $user = Auth::requireUser();
        $stmt = Database::pdo()->prepare(
            'SELECT id, order_number, total_inr, payment_method, payment_status, order_status, tracking_number, courier_name, created_at
             FROM orders
             WHERE user_id = ?
             ORDER BY created_at DESC'
        );
        $stmt->execute([(int)$user['id']]);
        Response::ok(['orders' => $stmt->fetchAll()]);
    }

    public static function show(string $orderNumber): never
    {
        RateLimiter::check('order_show', 25, 300);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE order_number = ? LIMIT 1');
        $stmt->execute([trim($orderNumber)]);
        $order = $stmt->fetch();
        if (!$order) {
            Response::error('Order not found.', 404);
        }

        $user = Auth::user();
        $verifyContact = strtolower(trim((string)($_GET['contact'] ?? '')));
        $ownsOrder = $user && ($user['role'] === 'admin' || (int)$order['user_id'] === (int)$user['id']);
        $matchesGuestContact = self::matchesContact($order, $verifyContact);

        if (!$ownsOrder && !$matchesGuestContact) {
            Response::error('Please sign in or enter the matching email/mobile number used on the order.', 403);
        }

        Response::ok(['order' => self::hydrateOrder($pdo, $order)]);
    }

    public static function trackPublic(): never
    {
        RateLimiter::check('track_order', 25, 300);
        $orderNo = strtoupper(trim((string)($_GET['order_number'] ?? '')));
        $contact = strtolower(trim((string)($_GET['contact'] ?? '')));

        if ($orderNo === '' || $contact === '') {
            Response::error('Order ID and matching Email or Mobile Number are required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE order_number = ? LIMIT 1');
        $stmt->execute([$orderNo]);
        $order = $stmt->fetch();
        if (!$order) {
            Response::error('No order found with that Order ID.', 404);
        }

        if (!self::matchesContact($order, $contact)) {
            Response::error('Email or mobile number does not match this order.', 403);
        }

        Response::ok([
            'order' => self::hydrateOrder($pdo, $order),
            'stages' => self::STAGES,
        ]);
    }

    public static function matchesContact(array $order, string $contact): bool
    {
        $cleanContact = strtolower(trim($contact));
        if ($cleanContact === '') {
            return false;
        }
        if (strtolower((string)$order['customer_email']) === $cleanContact) {
            return true;
        }
        $cleanInputPhone = preg_replace('/\D+/', '', $cleanContact) ?? '';
        $cleanOrderPhone = preg_replace('/\D+/', '', (string)$order['customer_phone']) ?? '';
        if (strlen($cleanInputPhone) < 10 || strlen($cleanOrderPhone) < 10) {
            return false;
        }
        return str_ends_with($cleanOrderPhone, $cleanInputPhone) || str_ends_with($cleanInputPhone, $cleanOrderPhone);
    }

    public static function hydrateOrder(PDO $pdo, array $order): array
    {
        $oiStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
        $oiStmt->execute([(int)$order['id']]);
        $items = array_map(static function (array $it): array {
            $it['unit_base_price'] = (float)$it['unit_base_price'];
            $it['customization_price'] = (float)$it['customization_price'];
            $it['line_total'] = (float)$it['line_total'];
            $it['quantity'] = (int)$it['quantity'];
            $it['customization_snapshot'] = json_decode((string)($it['customization_snapshot_json'] ?? '{}'), true) ?: [];
            unset($it['customization_snapshot_json']);
            return $it;
        }, $oiStmt->fetchAll());

        $histStmt = $pdo->prepare('SELECT status, note, changed_by, created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC, id ASC');
        $histStmt->execute([(int)$order['id']]);
        $history = $histStmt->fetchAll();

        $order['shipping_address'] = json_decode((string)($order['shipping_address_json'] ?? '{}'), true) ?: [];
        unset($order['shipping_address_json']);
        $order['subtotal_inr'] = (float)$order['subtotal_inr'];
        $order['customization_total_inr'] = (float)$order['customization_total_inr'];
        $order['discount_inr'] = (float)$order['discount_inr'];
        $order['shipping_inr'] = (float)$order['shipping_inr'];
        $order['tax_inr'] = (float)$order['tax_inr'];
        $order['total_inr'] = (float)$order['total_inr'];
        $order['items'] = $items;
        $order['status_history'] = $history;

        return $order;
    }
}
