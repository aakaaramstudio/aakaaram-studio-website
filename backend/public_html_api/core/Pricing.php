<?php
declare(strict_types=1);

final class Pricing
{
    public static function getSettings(string $key, array $default = []): array
    {
        $stmt = Database::pdo()->prepare('SELECT setting_value_json FROM site_settings WHERE setting_key = ? LIMIT 1');
        $stmt->execute([$key]);
        $row = $stmt->fetch();
        if (!$row) {
            return $default;
        }
        $decoded = json_decode((string)$row['setting_value_json'], true);
        return is_array($decoded) ? $decoded : $default;
    }

    public static function computeProductCustomization(array $product, array $inputCustomizations, array $inputUploads = [], bool $strict = true): array
    {
        $basePrice = ($product['discount_price_inr'] !== null && (float)$product['discount_price_inr'] > 0)
            ? (float)$product['discount_price_inr']
            : (float)$product['price_inr'];

        if ((int)$product['is_customizable'] !== 1) {
            return [
                'unit_base_price' => round($basePrice, 2),
                'unit_customization_price' => 0.00,
                'sanitized_customizations' => [],
                'sanitized_uploads' => [],
            ];
        }

        $stmt = Database::pdo()->prepare(
            'SELECT * FROM product_customization_fields WHERE product_id = ? ORDER BY sort_order ASC, id ASC'
        );
        $stmt->execute([(int)$product['id']]);
        $fields = $stmt->fetchAll();

        $extra = 0.00;
        $sanitized = [];
        $sanitizedUploads = [];

        foreach ($fields as $field) {
            $key = (string)$field['field_key'];
            $type = (string)$field['field_type'];
            $required = (int)$field['is_required'] === 1;
            $options = json_decode((string)($field['options_json'] ?? '[]'), true);
            if (!is_array($options)) {
                $options = [];
            }

            if ($type === 'image_upload' || $type === 'file_upload') {
                $upload = $inputUploads[$key] ?? null;
                if ($strict && $required && (!is_array($upload) || empty($upload['stored_path']))) {
                    Response::error("Please upload the required file for \"{$field['label']}\".", 422);
                }
                if (is_array($upload) && !empty($upload['stored_path'])) {
                    $cleanPath = Uploader::validateStoredPath((string)$upload['stored_path'], 'customization', $strict);
                    if ($cleanPath !== null) {
                        $origName = preg_replace(
                            '/[^\w.\-\s()]/',
                            '_',
                            basename((string)($upload['original_name'] ?? basename($cleanPath)))
                        ) ?: basename($cleanPath);
                        $sanitizedUploads[$key] = [
                            'label' => $field['label'],
                            'original_name' => $origName,
                            'stored_path' => $cleanPath,
                            'url' => '/api/files?path=' . rawurlencode($cleanPath),
                            'size_bytes' => Uploader::resolveStoredFileSize($cleanPath),
                        ];
                        $extra += (float)$field['base_price_delta'];
                    }
                }
                continue;
            }

            $rawValue = $inputCustomizations[$key] ?? null;

            if ($type === 'multiselect') {
                $selectedValues = is_array($rawValue) ? $rawValue : [];
                $selectedValues = array_values(array_unique(array_filter(
                    array_map(static fn($v): string => trim((string)$v), $selectedValues),
                    static fn(string $v): bool => $v !== ''
                )));
                if ($strict && $required && $selectedValues === []) {
                    Response::error("Please select at least one option for \"{$field['label']}\".", 422);
                }
                if ($selectedValues !== []) {
                    $optionMap = [];
                    foreach ($options as $opt) {
                        $optVal = (string)($opt['value'] ?? '');
                        if ($optVal !== '') {
                            $optionMap[$optVal] = $opt;
                        }
                    }

                    $matchedLabels = [];
                    $delta = (float)$field['base_price_delta'];
                    foreach ($selectedValues as $sv) {
                        if (!isset($optionMap[$sv])) {
                            if ($strict) {
                                Response::error("Invalid option \"{$sv}\" for \"{$field['label']}\".", 422);
                            }
                            continue;
                        }
                        $opt = $optionMap[$sv];
                        $matchedLabels[] = [
                            'value' => $sv,
                            'label' => (string)($opt['label'] ?? $sv),
                            'price_delta' => (float)($opt['price_delta'] ?? 0),
                        ];
                        $delta += (float)($opt['price_delta'] ?? 0);
                    }
                    if ($strict && $required && $matchedLabels === []) {
                        Response::error("Please select at least one option for \"{$field['label']}\".", 422);
                    }
                    if ($matchedLabels !== []) {
                        $extra += $delta;
                        $sanitized[$key] = [
                            'label' => $field['label'],
                            'type' => $type,
                            'value' => array_column($matchedLabels, 'label'),
                            'raw' => array_column($matchedLabels, 'value'),
                            'price_delta' => round($delta, 2),
                        ];
                    }
                }
                continue;
            }

            $valStr = is_string($rawValue) || is_numeric($rawValue) ? trim((string)$rawValue) : '';
            if ($strict && $required && $valStr === '') {
                Response::error("Please complete the required customization field \"{$field['label']}\".", 422);
            }
            if ($valStr === '') {
                continue;
            }

            if (in_array($type, ['select', 'color', 'radio', 'size'], true)) {
                $matched = null;
                foreach ($options as $opt) {
                    if ((string)($opt['value'] ?? '') === $valStr) {
                        $matched = $opt;
                        break;
                    }
                }
                if ($matched === null) {
                    if ($strict) {
                        Response::error("Invalid selection for \"{$field['label']}\".", 422);
                    }
                    continue;
                }
                $delta = (float)$field['base_price_delta'] + (float)($matched['price_delta'] ?? 0);
                $extra += $delta;
                $sanitized[$key] = [
                    'label' => $field['label'],
                    'type' => $type,
                    'value' => (string)($matched['label'] ?? $valStr),
                    'raw' => $valStr,
                    'hex' => $matched['hex'] ?? null,
                    'price_delta' => round($delta, 2),
                ];
                continue;
            }

            // text or textarea
            $maxLen = $field['max_length'] !== null ? (int)$field['max_length'] : 500;
            if (mb_strlen($valStr) > $maxLen) {
                $valStr = mb_substr($valStr, 0, $maxLen);
            }
            $delta = (float)$field['base_price_delta'];
            $extra += $delta;
            $sanitized[$key] = [
                'label' => $field['label'],
                'type' => $type,
                'value' => $valStr,
                'raw' => $valStr,
                'price_delta' => round($delta, 2),
            ];
        }

        return [
            'unit_base_price' => round($basePrice, 2),
            'unit_customization_price' => round($extra, 2),
            'sanitized_customizations' => $sanitized,
            'sanitized_uploads' => $sanitizedUploads,
        ];
    }

    public static function validateCoupon(?string $code, float $merchandiseSubtotal): ?array
    {
        if ($code === null || trim($code) === '') {
            return null;
        }
        $cleanCode = strtoupper(trim($code));
        $stmt = Database::pdo()->prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1 LIMIT 1');
        $stmt->execute([$cleanCode]);
        $coupon = $stmt->fetch();
        if (!$coupon) {
            return ['error' => 'Invalid or inactive coupon code.'];
        }

        $now = time();
        if (!empty($coupon['starts_at']) && strtotime((string)$coupon['starts_at']) > $now) {
            return ['error' => 'This coupon is not active yet.'];
        }
        if (!empty($coupon['expires_at']) && strtotime((string)$coupon['expires_at']) < $now) {
            return ['error' => 'This coupon has expired.'];
        }
        if ($coupon['usage_limit'] !== null && (int)$coupon['used_count'] >= (int)$coupon['usage_limit']) {
            return ['error' => 'This coupon has reached its usage limit.'];
        }
        if ($merchandiseSubtotal < (float)$coupon['min_order_inr']) {
            return ['error' => 'Minimum order of ₹' . number_format((float)$coupon['min_order_inr'], 0) . ' required for this coupon.'];
        }

        $discount = 0.0;
        if ($coupon['discount_type'] === 'percent') {
            $discount = $merchandiseSubtotal * ((float)$coupon['discount_value'] / 100.0);
            if ($coupon['max_discount_inr'] !== null && (float)$coupon['max_discount_inr'] > 0) {
                $discount = min($discount, (float)$coupon['max_discount_inr']);
            }
        } else {
            $discount = (float)$coupon['discount_value'];
        }
        $discount = min($discount, $merchandiseSubtotal);

        return [
            'coupon' => $coupon,
            'discount_inr' => round($discount, 2),
        ];
    }

    public static function summarizeCart(array $items, ?string $couponCode, string $paymentMethod = 'cod'): array
    {
        $shippingCfg = self::getSettings('shipping', [
            'flat_rate_inr' => 79,
            'free_shipping_threshold_inr' => 999,
            'cod_fee_inr' => 0,
        ]);
        $taxCfg = self::getSettings('tax', [
            'gst_enabled' => true,
            'gst_rate_percent' => 18,
            'prices_include_gst' => true,
        ]);

        $baseSubtotal = 0.0;
        $customTotal = 0.0;
        $totalItemsCount = 0;

        foreach ($items as $item) {
            $qty = max(1, (int)$item['quantity']);
            $baseSubtotal += (float)$item['unit_base_price'] * $qty;
            $customTotal += (float)$item['unit_customization_price'] * $qty;
            $totalItemsCount += $qty;
        }

        $merchandiseTotal = round($baseSubtotal + $customTotal, 2);

        $discountInr = 0.0;
        $appliedCoupon = null;
        $couponError = null;
        if ($couponCode !== null && trim($couponCode) !== '' && $merchandiseTotal > 0) {
            $res = self::validateCoupon($couponCode, $merchandiseTotal);
            if (isset($res['error'])) {
                $couponError = $res['error'];
            } elseif (isset($res['discount_inr'])) {
                $discountInr = (float)$res['discount_inr'];
                $appliedCoupon = $res['coupon']['code'];
            }
        }

        $afterDiscount = max(0.0, $merchandiseTotal - $discountInr);

        $flatRate = (float)($shippingCfg['flat_rate_inr'] ?? 79);
        $freeThreshold = (float)($shippingCfg['free_shipping_threshold_inr'] ?? 999);
        $shippingInr = 0.0;
        if ($merchandiseTotal > 0) {
            $shippingInr = ($afterDiscount >= $freeThreshold) ? 0.0 : $flatRate;
            if ($paymentMethod === 'cod') {
                $shippingInr += (float)($shippingCfg['cod_fee_inr'] ?? 0);
            }
        }

        $taxInr = 0.0;
        $gstEnabled = !empty($taxCfg['gst_enabled']);
        $gstRate = (float)($taxCfg['gst_rate_percent'] ?? 18);
        $pricesIncludeGst = !empty($taxCfg['prices_include_gst']);

        if ($gstEnabled && $gstRate > 0 && $afterDiscount > 0) {
            if ($pricesIncludeGst) {
                $taxInr = round($afterDiscount - ($afterDiscount / (1 + ($gstRate / 100))), 2);
                $grandTotal = round($afterDiscount + $shippingInr, 2);
            } else {
                $taxInr = round($afterDiscount * ($gstRate / 100), 2);
                $grandTotal = round($afterDiscount + $taxInr + $shippingInr, 2);
            }
        } else {
            $grandTotal = round($afterDiscount + $shippingInr, 2);
        }

        return [
            'item_count' => $totalItemsCount,
            'subtotal_inr' => round($baseSubtotal, 2),
            'customization_total_inr' => round($customTotal, 2),
            'merchandise_total_inr' => $merchandiseTotal,
            'discount_inr' => round($discountInr, 2),
            'applied_coupon' => $appliedCoupon,
            'coupon_error' => $couponError,
            'shipping_inr' => round($shippingInr, 2),
            'free_shipping_threshold_inr' => $freeThreshold,
            'tax_inr' => $taxInr,
            'prices_include_gst' => $pricesIncludeGst,
            'gst_rate_percent' => $gstRate,
            'total_inr' => $grandTotal,
        ];
    }
}
