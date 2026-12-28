<?php
declare(strict_types=1);

final class Mailer
{
    public static function notifyOrderPlaced(array $order): void
    {
        if (!Config::get('mail.enabled', false)) {
            return;
        }
        $toCustomer = $order['customer_email'] ?? '';
        $adminEmail = (string)Config::get('mail.admin_notify_email', 'aakaaramstudio@gmail.com');
        $orderNo = $order['order_number'] ?? '';
        $total = number_format((float)($order['total_inr'] ?? 0), 2);

        if ($toCustomer !== '') {
            self::send(
                $toCustomer,
                "Order Confirmation #{$orderNo} — Aakaaram Studio",
                "Thank you for ordering with Aakaaram Studio!\n\nOrder ID: {$orderNo}\nTotal: INR {$total}\n\nYou can track your 3D print production stages anytime on our Track Order page."
            );
        }
        if ($adminEmail !== '') {
            self::send(
                $adminEmail,
                "New Order #{$orderNo} (INR {$total})",
                "New order received from {$order['customer_name']} ({$order['customer_phone']}). Log into the Admin Dashboard to review customization details and start production."
            );
        }
    }

    public static function notifyCustomInquiry(array $inquiry): void
    {
        if (!Config::get('mail.enabled', false)) {
            return;
        }
        $adminEmail = (string)Config::get('mail.admin_notify_email', 'aakaaramstudio@gmail.com');
        $inqNo = $inquiry['inquiry_number'] ?? '';
        if ($adminEmail !== '') {
            self::send(
                $adminEmail,
                "New Custom 3D Print Inquiry #{$inqNo}",
                "Customer: {$inquiry['name']} ({$inquiry['phone']} / {$inquiry['email']})\nMaterial: {$inquiry['material']}\nQty: {$inquiry['quantity']}\nDescription: {$inquiry['description']}"
            );
        }
    }

    public static function sendPasswordReset(string $toEmail, string $name, string $resetUrl, string $rawToken): void
    {
        if (!Config::get('mail.enabled', false) || $toEmail === '') {
            return;
        }
        $greeting = $name !== '' ? "Hello {$name}," : 'Hello,';
        self::send(
            $toEmail,
            'Reset Your Password — Aakaaram Studio',
            "{$greeting}\n\nWe received a request to reset your Aakaaram Studio account password.\n\nReset link: {$resetUrl}\nReset token: {$rawToken}\n\nThis token expires in 30 minutes and can be used once. If you did not request a password reset, you can safely ignore this message."
        );
    }

    private static function send(string $to, string $subject, string $body): void
    {
        $fromEmail = (string)Config::get('mail.from_email', 'no-reply@aakaaramstudio.in');
        $fromName = (string)Config::get('mail.from_name', 'Aakaaram Studio');
        $headers = implode("\r\n", [
            "From: {$fromName} <{$fromEmail}>",
            "Reply-To: {$fromEmail}",
            'Content-Type: text/plain; charset=UTF-8',
        ]);
        @mail($to, $subject, $body, $headers);
    }
}
