<?php
declare(strict_types=1);

final class AdminOrderController
{
    public static function listOrders(): never
    {
        Auth::requireAdmin();
        $pdo = Database::pdo();

        $where = ['1=1'];
        $params = [];
        if (!empty($_GET['status'])) {
            $where[] = 'order_status = ?';
            $params[] = trim((string)$_GET['status']);
        }
        if (!empty($_GET['q'])) {
            $q = '%' . trim((string)$_GET['q']) . '%';
            $where[] = '(order_number LIKE ? OR customer_name LIKE ? OR customer_email LIKE ? OR customer_phone LIKE ?)';
            array_push($params, $q, $q, $q, $q);
        }

        $stmt = $pdo->prepare(
            'SELECT * FROM orders WHERE ' . implode(' AND ', $where) . ' ORDER BY created_at DESC'
        );
        $stmt->execute($params);
        $orders = array_map(static fn(array $o): array => OrderController::hydrateOrder($pdo, $o), $stmt->fetchAll());

        Response::ok(['orders' => $orders, 'stages' => OrderController::STAGES]);
    }

    public static function updateOrder(int $id): never
    {
        $admin = Auth::requireAdmin();
        $body = Response::readJsonBody();
        $pdo = Database::pdo();

        $validStatuses = array_merge(OrderController::STAGES, ['cancelled']);
        if (array_key_exists('order_status', $body) && $body['order_status'] !== '' && $body['order_status'] !== null) {
            if (!in_array($body['order_status'], $validStatuses, true)) {
                Response::error('Invalid order status.', 422);
            }
        }

        $validPay = ['pending', 'paid', 'failed', 'refunded', 'awaiting_verification'];
        if (array_key_exists('payment_status', $body) && $body['payment_status'] !== '' && $body['payment_status'] !== null) {
            if (!in_array($body['payment_status'], $validPay, true)) {
                Response::error('Invalid payment status.', 422);
            }
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? LIMIT 1 FOR UPDATE');
            $stmt->execute([$id]);
            $order = $stmt->fetch();
            if (!$order) {
                $pdo->rollBack();
                Response::error('Order not found.', 404);
            }

            $newStatus = isset($body['order_status']) && $body['order_status'] !== ''
                ? (string)$body['order_status']
                : (string)$order['order_status'];
            $newPayStatus = isset($body['payment_status']) && $body['payment_status'] !== ''
                ? (string)$body['payment_status']
                : (string)$order['payment_status'];

            if ($order['order_status'] === 'cancelled' && $newStatus !== 'cancelled') {
                $pdo->rollBack();
                Response::error('Cancelled orders cannot be reopened.', 422);
            }
            if ($order['order_status'] === 'delivered' && $newStatus === 'cancelled') {
                $pdo->rollBack();
                Response::error('Delivered orders cannot be cancelled.', 422);
            }

            $trackingNumber = array_key_exists('tracking_number', $body) ? trim((string)$body['tracking_number']) : (string)($order['tracking_number'] ?? '');
            $courierName = array_key_exists('courier_name', $body) ? trim((string)$body['courier_name']) : (string)($order['courier_name'] ?? '');
            $shippingNotes = array_key_exists('shipping_notes', $body) ? trim((string)$body['shipping_notes']) : (string)($order['shipping_notes'] ?? '');
            $estDelivery = array_key_exists('estimated_delivery', $body) ? trim((string)$body['estimated_delivery']) : (string)($order['estimated_delivery'] ?? '');
            $statusNote = trim((string)($body['status_note'] ?? ''));

            $pdo->prepare(
                'UPDATE orders SET order_status = ?, payment_status = ?, tracking_number = ?, courier_name = ?, shipping_notes = ?, estimated_delivery = ? WHERE id = ?'
            )->execute([
                $newStatus,
                $newPayStatus,
                $trackingNumber !== '' ? $trackingNumber : null,
                $courierName !== '' ? $courierName : null,
                $shippingNotes !== '' ? $shippingNotes : null,
                $estDelivery !== '' ? $estDelivery : null,
                $id,
            ]);

            if ($newStatus !== $order['order_status'] || $statusNote !== '') {
                $defaultNote = 'Order status updated to ' . ucwords(str_replace('_', ' ', $newStatus));
                if ($trackingNumber !== '' && in_array($newStatus, ['shipped', 'out_for_delivery'], true)) {
                    $defaultNote .= " (Tracking: {$trackingNumber}" . ($courierName !== '' ? " via {$courierName}" : '') . ')';
                }
                $pdo->prepare(
                    'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)'
                )->execute([$id, $newStatus, $statusNote !== '' ? $statusNote : $defaultNote, $admin['name']]);
            }

            // Restore inventory and sales_count once when transitioning into cancelled
            if ($order['order_status'] !== 'cancelled' && $newStatus === 'cancelled') {
                $inventoryApplied = ($order['payment_method'] !== 'razorpay')
                    || in_array($order['payment_status'], ['paid', 'refunded'], true)
                    || $order['order_status'] !== 'order_placed';

                if ($inventoryApplied) {
                    $itemsStmt = $pdo->prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?');
                    $itemsStmt->execute([$id]);
                    $lockProd = $pdo->prepare('SELECT id, stock_status, stock_qty, sales_count FROM products WHERE id = ? LIMIT 1 FOR UPDATE');

                    foreach ($itemsStmt->fetchAll() as $it) {
                        if (empty($it['product_id'])) {
                            continue;
                        }
                        $pid = (int)$it['product_id'];
                        $qty = max(1, (int)$it['quantity']);
                        $lockProd->execute([$pid]);
                        $prod = $lockProd->fetch();
                        if (!$prod) {
                            continue;
                        }
                        $newSales = max(0, (int)$prod['sales_count'] - $qty);
                        if ($prod['stock_status'] === 'in_stock') {
                            $pdo->prepare('UPDATE products SET sales_count = ?, stock_qty = stock_qty + ? WHERE id = ?')
                                ->execute([$newSales, $qty, $pid]);
                        } elseif ($prod['stock_status'] === 'out_of_stock' && (int)$prod['stock_qty'] === 0) {
                            $pdo->prepare('UPDATE products SET sales_count = ?, stock_qty = ?, stock_status = "in_stock" WHERE id = ?')
                                ->execute([$newSales, $qty, $pid]);
                        } else {
                            $pdo->prepare('UPDATE products SET sales_count = ? WHERE id = ?')
                                ->execute([$newSales, $pid]);
                        }
                    }
                }
            }

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $fresh = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
        $fresh->execute([$id]);
        Response::ok(['order' => OrderController::hydrateOrder($pdo, $fresh->fetch())]);
    }

    public static function listInquiries(): never
    {
        Auth::requireAdmin();
        $stmt = Database::pdo()->query('SELECT * FROM custom_inquiries ORDER BY created_at DESC');
        $rows = array_map(static function (array $r): array {
            $r['files'] = json_decode((string)($r['files_json'] ?? '[]'), true) ?: [];
            unset($r['files_json']);
            $r['quoted_amount_inr'] = $r['quoted_amount_inr'] !== null ? (float)$r['quoted_amount_inr'] : null;
            return $r;
        }, $stmt->fetchAll());
        Response::ok(['inquiries' => $rows]);
    }

    public static function updateInquiry(int $id): never
    {
        Auth::requireAdmin();
        $body = Response::readJsonBody();
        $pdo = Database::pdo();

        $chk = $pdo->prepare('SELECT id FROM custom_inquiries WHERE id = ? LIMIT 1');
        $chk->execute([$id]);
        if (!$chk->fetch()) {
            Response::error('Inquiry not found.', 404);
        }

        $valid = ['pending', 'reviewing', 'quoted', 'accepted', 'rejected', 'completed'];
        if (!isset($body['status']) || !in_array($body['status'], $valid, true)) {
            Response::error('Invalid inquiry status.', 422);
        }
        $status = (string)$body['status'];
        $quoted = isset($body['quoted_amount_inr']) && $body['quoted_amount_inr'] !== '' && $body['quoted_amount_inr'] !== null
            ? (float)$body['quoted_amount_inr']
            : null;
        if ($quoted !== null && $quoted < 0) {
            Response::error('Quoted amount cannot be negative.', 422);
        }
        if ($status === 'quoted' && ($quoted === null || $quoted <= 0)) {
            Response::error('Please provide a valid quotation amount greater than 0.', 422);
        }
        $notes = trim((string)($body['admin_notes'] ?? ''));

        $stmt = $pdo->prepare('UPDATE custom_inquiries SET status = ?, quoted_amount_inr = ?, admin_notes = ? WHERE id = ?');
        $stmt->execute([$status, $quoted, $notes !== '' ? $notes : null, $id]);

        Response::ok(['updated' => true]);
    }
}
