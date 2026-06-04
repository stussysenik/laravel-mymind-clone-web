<?php

namespace App\Support;

/**
 * Canonicalizes a URL so that semantically-identical links produce the same
 * idempotency key, while keeping genuinely-distinct artifacts distinct. The
 * rule is deliberately conservative: when in doubt, keep more of the URL.
 */
class UrlNormalizer
{
    /** Query parameters that never identify the artifact (analytics/referral). */
    private const TRACKING_PARAMS = [
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
        'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid',
        'mc_cid', 'mc_eid', 'ref', 'ref_src', 'ref_url', 'igshid',
        '_hsenc', '_hsmi', 'spm', 'vero_id',
    ];

    public static function normalize(string $url): string
    {
        $url = trim($url);
        $parts = parse_url($url);

        if ($parts === false || empty($parts['host'])) {
            // Unparseable — fall back to a stable lowercase form rather than guess.
            return mb_strtolower($url);
        }

        $scheme = mb_strtolower($parts['scheme'] ?? 'https');
        $host = mb_strtolower($parts['host']);
        $host = preg_replace('/^www\./', '', $host);
        $port = isset($parts['port']) ? ':' . $parts['port'] : '';

        $path = rtrim($parts['path'] ?? '', '/');
        if ($path === '') {
            $path = '/';
        }

        $query = '';
        if (! empty($parts['query'])) {
            parse_str($parts['query'], $params);
            foreach (self::TRACKING_PARAMS as $param) {
                unset($params[$param]);
            }
            ksort($params);
            if ($params !== []) {
                $query = '?' . http_build_query($params);
            }
        }

        // Fragments (#...) are intentionally dropped: they never address a
        // distinct server resource for our purposes.
        return $scheme . '://' . $host . $port . $path . $query;
    }

    /** Deterministic per-user idempotency key for a saved URL. */
    public static function key(string $userId, string $url): string
    {
        return hash('sha256', $userId . ':' . self::normalize($url));
    }
}
