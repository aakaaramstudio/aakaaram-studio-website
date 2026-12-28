<?php
declare(strict_types=1);

final class Uploader
{
    private const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
    private const MODEL_EXTENSIONS = ['stl', 'obj', '3mf', 'pdf', 'svg'];

    public static function handleUpload(array $file, string $bucket = 'general', bool $allowModels = false): array
    {
        if (empty($file) || !isset($file['error']) || (int)$file['error'] !== UPLOAD_ERR_OK) {
            $code = (int)($file['error'] ?? -1);
            Response::error('File upload failed (error code ' . $code . ').', 400);
        }

        $tmpPath = (string)($file['tmp_name'] ?? '');
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            Response::error('Invalid uploaded file source.', 400);
        }

        $originalName = basename((string)($file['name'] ?? 'upload'));
        $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

        $allowedExts = $allowModels
            ? array_merge(self::IMAGE_EXTENSIONS, self::MODEL_EXTENSIONS)
            : self::IMAGE_EXTENSIONS;

        if (!in_array($ext, $allowedExts, true)) {
            Response::error('Unsupported file type ".' . $ext . '". Allowed: ' . implode(', ', $allowedExts), 422);
        }

        $sizeBytes = (int)($file['size'] ?? 0);
        $maxBytes = in_array($ext, self::IMAGE_EXTENSIONS, true) ? 10 * 1024 * 1024 : 25 * 1024 * 1024;
        if ($sizeBytes <= 0 || $sizeBytes > $maxBytes) {
            Response::error('File exceeds allowed size limit (' . round($maxBytes / (1024 * 1024)) . ' MB max).', 422);
        }

        // Strict content & magic-byte validation
        $mime = self::detectMime($tmpPath);
        if (in_array($ext, self::IMAGE_EXTENSIONS, true)) {
            $imgInfo = @getimagesize($tmpPath);
            if ($imgInfo === false) {
                Response::error('Uploaded image file appears corrupted or invalid.', 422);
            }
            $imageMimeMap = [
                'jpg' => 'image/jpeg',
                'jpeg' => 'image/jpeg',
                'png' => 'image/png',
                'webp' => 'image/webp',
            ];
            $expectedMime = $imageMimeMap[$ext] ?? '';
            $actualMime = (string)($imgInfo['mime'] ?? '');
            if ($expectedMime === '' || $actualMime !== $expectedMime) {
                Response::error('Image content does not match the file extension ".' . $ext . '".', 422);
            }
            $mime = $actualMime;
        } else {
            self::validateModelOrDoc($tmpPath, $ext);
        }

        $safeBucket = preg_replace('/[^a-z0-9_-]/', '', strtolower($bucket)) ?: 'general';
        $monthDir = date('Y-m');
        $baseDir = rtrim((string)Config::get('uploads_dir'), '/\\');
        $targetDir = $baseDir . DIRECTORY_SEPARATOR . $safeBucket . DIRECTORY_SEPARATOR . $monthDir;

        if (!is_dir($targetDir) && !mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
            Response::error('Could not initialize upload directory.', 500);
        }

        // Ensure uploads root has script-execution disabled on Apache/Hostinger
        $htaccessPath = $baseDir . DIRECTORY_SEPARATOR . '.htaccess';
        if (!is_file($htaccessPath)) {
            @file_put_contents($htaccessPath, "Options -Indexes -ExecCGI\n<FilesMatch \"\\.(php|phtml|php3|php4|php5|php8|cgi|pl|py|sh|exe)$\">\n  Require all denied\n</FilesMatch>\n");
        }

        $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
        $targetPath = $targetDir . DIRECTORY_SEPARATOR . $storedName;

        if (!move_uploaded_file($tmpPath, $targetPath)) {
            Response::error('Unable to save uploaded file.', 500);
        }

        $relativePath = $safeBucket . '/' . $monthDir . '/' . $storedName;
        $prefix = rtrim((string)Config::get('uploads_public_prefix', '/api/files'), '/');
        $isPrivateBucket = in_array($safeBucket, ['customization', 'inquiries'], true);
        $accessToken = $isPrivateBucket ? self::issueFileToken($relativePath) : null;
        $url = $prefix . '?path=' . rawurlencode($relativePath)
            . ($accessToken !== null ? '&token=' . rawurlencode($accessToken) : '');

        $result = [
            'original_name' => preg_replace('/[^\w.\-\s()]/', '_', $originalName) ?: $storedName,
            'stored_path' => $relativePath,
            'url' => $url,
            'size_bytes' => $sizeBytes,
            'mime_type' => $mime,
            'extension' => $ext,
        ];
        if ($accessToken !== null) {
            $result['access_token'] = $accessToken;
        }
        return $result;
    }

    public static function issueFileToken(string $relativePath, int $ttlSeconds = 7200): string
    {
        $payload = [
            'path' => $relativePath,
            'exp' => time() + $ttlSeconds,
        ];
        $encoded = self::base64UrlEncode((string)json_encode($payload, JSON_UNESCAPED_SLASHES));
        $sig = hash_hmac('sha256', $encoded, Auth::secret(), true);
        return $encoded . '.' . self::base64UrlEncode($sig);
    }

    public static function verifyFileToken(string $token, string $relativePath): bool
    {
        if ($token === '' || !str_contains($token, '.')) {
            return false;
        }
        [$encoded, $sigEncoded] = explode('.', $token, 2);
        $expectedSig = self::base64UrlEncode(hash_hmac('sha256', $encoded, Auth::secret(), true));
        if (!hash_equals($expectedSig, $sigEncoded)) {
            return false;
        }
        $payload = json_decode(self::base64UrlDecode($encoded), true);
        if (!is_array($payload) || empty($payload['path']) || empty($payload['exp'])) {
            return false;
        }
        if ((int)$payload['exp'] < time()) {
            return false;
        }
        return hash_equals($relativePath, (string)$payload['path']);
    }

    public static function validateStoredPath(string $rawPath, string $expectedBucket, bool $strict = true): ?string
    {
        $trimmed = trim($rawPath);
        if ($trimmed === '' || str_contains($trimmed, "\0") || str_contains($trimmed, '..') || str_contains($trimmed, '\\')) {
            if ($strict) {
                Response::error('Invalid or missing uploaded file reference.', 422);
            }
            return null;
        }
        $cleanPath = ltrim($trimmed, '/');
        if (preg_match('#^(customization|inquiries)/\d{4}-\d{2}/[a-f0-9]{32}\.[a-z0-9]+$#', $cleanPath) !== 1) {
            if ($strict) {
                Response::error('Invalid or missing uploaded file reference.', 422);
            }
            return null;
        }
        if (!str_starts_with($cleanPath, $expectedBucket . '/')) {
            if ($strict) {
                Response::error('Invalid or missing uploaded file reference.', 422);
            }
            return null;
        }

        $baseDir = realpath((string)Config::get('uploads_dir'));
        $fullPath = $baseDir !== false
            ? realpath($baseDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanPath))
            : false;

        if (
            $baseDir === false ||
            $fullPath === false ||
            !str_starts_with($fullPath, rtrim($baseDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) ||
            !is_file($fullPath)
        ) {
            if ($strict) {
                Response::error('Invalid or missing uploaded file reference.', 422);
            }
            return null;
        }

        return $cleanPath;
    }

    public static function resolveStoredFileSize(string $cleanPath): int
    {
        $baseDir = realpath((string)Config::get('uploads_dir'));
        if ($baseDir === false) {
            return 0;
        }
        $fullPath = realpath($baseDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanPath));
        if ($fullPath === false || !str_starts_with($fullPath, rtrim($baseDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) || !is_file($fullPath)) {
            return 0;
        }
        $size = filesize($fullPath);
        return $size === false ? 0 : (int)$size;
    }

    private static function detectMime(string $path): string
    {
        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $mime = finfo_file($finfo, $path) ?: 'application/octet-stream';
                finfo_close($finfo);
                return $mime;
            }
        }
        return 'application/octet-stream';
    }

    private static function validateModelOrDoc(string $path, string $ext): void
    {
        $size = filesize($path);
        if ($size === false || $size <= 0) {
            Response::error('Uploaded file is empty or unreadable.', 422);
        }

        $head = file_get_contents($path, false, null, 0, 2048);
        if ($head === false) {
            Response::error('Could not read uploaded file.', 400);
        }

        // Reject executable headers at offset 0
        if (
            str_starts_with($head, "\x7fELF") ||
            str_starts_with($head, '#!') ||
            (in_array($ext, ['svg', 'obj', 'pdf', '3mf'], true) && str_starts_with($head, 'MZ')) ||
            ($ext === 'stl' && (str_starts_with($head, "MZ\x90") || (str_starts_with($head, 'MZ') && str_contains($head, 'DOS mode'))))
        ) {
            Response::error('Rejected executable or unsupported binary payload.', 422);
        }

        if ($ext === '3mf' && !str_starts_with($head, "PK\x03\x04")) {
            Response::error('Invalid 3MF archive header.', 422);
        }
        if ($ext === 'pdf' && !str_starts_with($head, '%PDF-')) {
            Response::error('Invalid PDF header.', 422);
        }

        if ($ext === 'svg') {
            if ($size > 5 * 1024 * 1024) {
                Response::error('SVG file exceeds the 5 MB limit.', 422);
            }
            $content = file_get_contents($path);
            if ($content === false || preg_match('/<svg\b/i', $content) !== 1) {
                Response::error('Invalid SVG document.', 422);
            }
            $svgPattern = '/<\?(?:php|=|\s)|<\s*(?:script|foreignObject|iframe|object|embed|applet|meta|link|base)\b|<!ENTITY|\bon[a-z]{2,}\s*=|(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i';
            $decoded = html_entity_decode($content, ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $decodedNoCtrl = preg_replace('/[\x00-\x1f\x7f]+/', '', $decoded) ?? $decoded;
            $decodedNoCtrl = str_replace(
                ["\xe2\x80\x8b", "\xe2\x80\x8c", "\xe2\x80\x8d", "\xe2\x80\x8e", "\xe2\x80\x8f", "\xef\xbb\xbf"],
                '',
                $decodedNoCtrl
            );
            $decodedCompact = preg_replace('/\s+/', '', $decodedNoCtrl) ?? $decodedNoCtrl;

            if (
                preg_match($svgPattern, $content) ||
                preg_match($svgPattern, $decoded) ||
                preg_match($svgPattern, $decodedNoCtrl) ||
                preg_match('/(?:javascript|vbscript):|data:text\/html/i', $decodedCompact)
            ) {
                Response::error('Rejected potentially unsafe SVG contents.', 422);
            }
            return;
        }

        // Full-file chunked scan with overlap for stl, obj, pdf, 3mf
        $fh = fopen($path, 'rb');
        if ($fh === false) {
            Response::error('Could not read uploaded file.', 400);
        }

        $pattern = in_array($ext, ['obj', 'stl'], true)
            ? '/<\?php|<\?=|<\s*(?:script|foreignObject|iframe|object|embed)\b|<!ENTITY|\bon[a-z]{2,}\s*=|(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i'
            : '/<\?php|<\?=|<\s*(?:script|foreignObject|iframe)\b/i';

        $overlap = '';
        $chunkSize = 65536;
        try {
            while (!feof($fh)) {
                $chunk = fread($fh, $chunkSize);
                if ($chunk === false) {
                    Response::error('Could not read uploaded file.', 400);
                }
                $window = $overlap . $chunk;
                if ($window !== '' && preg_match($pattern, $window)) {
                    Response::error('Rejected potentially unsafe file contents.', 422);
                }
                $overlap = strlen($window) > 1024 ? substr($window, -1024) : $window;
            }
        } finally {
            fclose($fh);
        }
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $pad = strlen($data) % 4;
        if ($pad > 0) {
            $data .= str_repeat('=', 4 - $pad);
        }
        return (string)base64_decode(strtr($data, '-_', '+/'));
    }
}
