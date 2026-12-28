<?php
declare(strict_types=1);

final class HttpClient
{
    private string $baseUrl;
    /** @var array<string, array<string, string>> */
    private array $cookiesByActor = [];
    /** @var array<string, string> */
    private array $cartTokensByActor = [];

    public function __construct(string $baseUrl)
    {
        $this->baseUrl = rtrim($baseUrl, '/');
    }

    public function setCartToken(string $actor, ?string $token): void
    {
        if ($token === null || $token === '') {
            unset($this->cartTokensByActor[$actor]);
        } else {
            $this->cartTokensByActor[$actor] = $token;
        }
    }

    public function getCartToken(string $actor): string
    {
        return $this->cartTokensByActor[$actor] ?? '';
    }

    public function getCookie(string $actor, string $name): string
    {
        return $this->cookiesByActor[$actor][$name] ?? '';
    }

    public function clearCookies(string $actor): void
    {
        unset($this->cookiesByActor[$actor]);
    }

    public function request(string $method, string $path, ?array $json = null, array $opts = []): array
    {
        $actor = (string)($opts['actor'] ?? 'guest');
        $method = strtoupper($method);
        $url = $this->baseUrl . (str_starts_with($path, '/') ? $path : '/' . $path);

        $ch = curl_init($url);
        if ($ch === false) {
            throw new RuntimeException('Failed to initialize cURL.');
        }

        $headers = [];
        $cookieJar = $this->cookiesByActor[$actor] ?? [];
        if (!empty($opts['omitCookies'])) {
            $cookieJar = [];
        }
        if ($cookieJar !== []) {
            $pairs = [];
            foreach ($cookieJar as $k => $v) {
                $pairs[] = $k . '=' . $v;
            }
            $headers[] = 'Cookie: ' . implode('; ', $pairs);
        }

        if (empty($opts['omitCartToken'])) {
            $cartToken = $opts['cartToken'] ?? ($this->cartTokensByActor[$actor] ?? '');
            if ($cartToken !== '') {
                $headers[] = 'X-Cart-Token: ' . $cartToken;
            }
        }

        if (!in_array($method, ['GET', 'HEAD', 'OPTIONS'], true) && empty($opts['omitCsrf'])) {
            $csrf = $opts['overrideCsrf'] ?? ($cookieJar['aakaaram_csrf'] ?? '');
            if ($csrf !== '') {
                $headers[] = 'X-CSRF-Token: ' . $csrf;
            }
        }

        if (!empty($opts['headers']) && is_array($opts['headers'])) {
            foreach ($opts['headers'] as $hk => $hv) {
                $headers[] = $hk . ': ' . $hv;
            }
        }

        $responseHeaders = [];
        $setCookies = [];

        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$responseHeaders, &$setCookies): int {
                $len = strlen($headerLine);
                $trimmed = trim($headerLine);
                if ($trimmed === '' || !str_contains($trimmed, ':')) {
                    return $len;
                }
                [$name, $value] = explode(':', $trimmed, 2);
                $lname = strtolower(trim($name));
                $val = trim($value);
                if ($lname === 'set-cookie') {
                    $setCookies[] = $val;
                } else {
                    $responseHeaders[$lname] = $val;
                }
                return $len;
            },
        ]);

        if (isset($opts['multipart']) && is_array($opts['multipart'])) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $opts['multipart']);
        } elseif ($json !== null) {
            $headers[] = 'Content-Type: application/json';
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($json, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        }

        if ($headers !== []) {
            curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        }

        $raw = curl_exec($ch);
        if ($raw === false) {
            $err = curl_error($ch);
            curl_close($ch);
            throw new RuntimeException("cURL error on {$method} {$url}: {$err}");
        }
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (empty($opts['omitCookies'])) {
            foreach ($setCookies as $sc) {
                $parts = explode(';', $sc);
                $kv = trim($parts[0]);
                if (!str_contains($kv, '=')) {
                    continue;
                }
                [$ckName, $ckVal] = explode('=', $kv, 2);
                $ckName = trim($ckName);
                $ckVal = urldecode(trim($ckVal));

                $isExpired = ($ckVal === '');
                foreach (array_slice($parts, 1) as $attr) {
                    $attrTrim = trim($attr);
                    if (stripos($attrTrim, 'expires=') === 0) {
                        $expTs = strtotime(substr($attrTrim, 8));
                        if ($expTs !== false && $expTs <= time()) {
                            $isExpired = true;
                        }
                    } elseif (stripos($attrTrim, 'max-age=') === 0) {
                        if ((int)substr($attrTrim, 8) <= 0) {
                            $isExpired = true;
                        }
                    }
                }

                if ($isExpired) {
                    unset($this->cookiesByActor[$actor][$ckName]);
                } else {
                    $this->cookiesByActor[$actor][$ckName] = $ckVal;
                }
            }
        }

        $decoded = json_decode($raw, true);
        if (is_array($decoded) && !empty($decoded['cart']['cart_token'])) {
            $this->cartTokensByActor[$actor] = (string)$decoded['cart']['cart_token'];
        } elseif (is_array($decoded) && !empty($decoded['cart_token'])) {
            $this->cartTokensByActor[$actor] = (string)$decoded['cart_token'];
        }

        return [
            'status' => $status,
            'headers' => $responseHeaders,
            'set_cookies' => $setCookies,
            'raw' => $raw,
            'json' => is_array($decoded) ? $decoded : null,
        ];
    }
}
