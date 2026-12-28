<?php
declare(strict_types=1);

final class CustomInquiryController
{
    public static function submit(): never
    {
        RateLimiter::check('custom_inquiry', 10, 300);
        $body = Response::readJsonBody();

        $name = trim((string)($body['name'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $description = trim((string)($body['description'] ?? ''));
        $dimensions = trim((string)($body['dimensions'] ?? ''));
        $material = trim((string)($body['material'] ?? 'PLA+'));
        $color = trim((string)($body['color'] ?? ''));
        $quantity = max(1, min(10000, (int)($body['quantity'] ?? 1)));
        $budget = trim((string)($body['budget_inr'] ?? ''));
        $instructions = trim((string)($body['instructions'] ?? ''));
        $files = is_array($body['files'] ?? null) ? $body['files'] : [];

        if (mb_strlen($name) < 2 || strlen(preg_replace('/\D+/', '', $phone)) < 10 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please provide your valid name, 10-digit mobile number, and email address.', 422);
        }
        if (mb_strlen($description) < 10) {
            Response::error('Please describe your custom 3D product idea (at least 10 characters).', 422);
        }

        $sanitizedFiles = [];
        foreach ($files as $f) {
            if (is_array($f) && array_key_exists('stored_path', $f)) {
                $clean = Uploader::validateStoredPath((string)$f['stored_path'], 'inquiries', true);
                $origName = preg_replace(
                    '/[^\w.\-\s()]/',
                    '_',
                    basename((string)($f['original_name'] ?? basename($clean)))
                ) ?: basename($clean);
                $sanitizedFiles[] = [
                    'original_name' => $origName,
                    'stored_path' => $clean,
                    'url' => '/api/files?path=' . rawurlencode($clean),
                    'size_bytes' => Uploader::resolveStoredFileSize($clean),
                ];
            }
        }

        $user = Auth::user();
        $inquiryNumber = 'INQ-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));

        $stmt = Database::pdo()->prepare(
            'INSERT INTO custom_inquiries (
                inquiry_number, user_id, name, phone, email, description,
                dimensions, material, color, quantity, budget_inr, instructions, files_json, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "pending")'
        );
        $stmt->execute([
            $inquiryNumber,
            $user ? (int)$user['id'] : null,
            $name,
            $phone,
            $email,
            $description,
            $dimensions !== '' ? $dimensions : null,
            $material !== '' ? $material : null,
            $color !== '' ? $color : null,
            $quantity,
            $budget !== '' ? $budget : null,
            $instructions !== '' ? $instructions : null,
            json_encode($sanitizedFiles, JSON_UNESCAPED_UNICODE),
        ]);

        Mailer::notifyCustomInquiry([
            'inquiry_number' => $inquiryNumber,
            'name' => $name,
            'phone' => $phone,
            'email' => $email,
            'material' => $material,
            'quantity' => $quantity,
            'description' => $description,
        ]);

        Response::ok([
            'inquiry' => [
                'inquiry_number' => $inquiryNumber,
                'status' => 'pending',
                'message' => 'Your custom 3D print request has been submitted. Our engineering & design studio will review your brief and send a custom quotation shortly.',
            ],
        ], 201);
    }

    public static function myInquiries(): never
    {
        $user = Auth::requireUser();
        $stmt = Database::pdo()->prepare(
            'SELECT id, inquiry_number, description, dimensions, material, color, quantity, budget_inr, files_json, status, quoted_amount_inr, admin_notes, created_at
             FROM custom_inquiries
             WHERE user_id = ? OR LOWER(email) = LOWER(?)
             ORDER BY created_at DESC'
        );
        $stmt->execute([(int)$user['id'], (string)$user['email']]);
        $rows = array_map(static function (array $r): array {
            $r['files'] = json_decode((string)($r['files_json'] ?? '[]'), true) ?: [];
            unset($r['files_json']);
            $r['quantity'] = (int)$r['quantity'];
            $r['quoted_amount_inr'] = $r['quoted_amount_inr'] !== null ? (float)$r['quoted_amount_inr'] : null;
            return $r;
        }, $stmt->fetchAll());
        Response::ok(['inquiries' => $rows]);
    }
}
