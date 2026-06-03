<?php

namespace App\Services;

class ScraperService
{
    public function scrape(string $url): ?array
    {
        $platform = app(PlatformService::class)->detect($url);
        $method = 'scrape'.ucfirst($platform['id']);

        if (method_exists($this, $method)) {
            return $this->$method($url);
        }

        return $this->scrapeGeneric($url);
    }

    public function scrapeGeneric(string $url): ?array
    {
        $html = $this->fetchUrl($url);
        if (! $html) {
            return null;
        }

        return $this->extractMeta($html, $url);
    }

    public function captureScreenshot(string $url): ?string
    {
        return null;
    }

    private function fetchUrl(string $url): ?string
    {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 10,
                // A real browser UA — many SSR sites (are.na, etc.) return 403 or
                // strip metadata for obvious bot agents, which is what made these
                // links land without a preview.
                'header' => "User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36\r\n"
                    . "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8\r\n",
                'follow_location' => true,
                'max_redirects' => 5,
            ],
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false,
            ],
        ]);

        return @file_get_contents($url, false, $ctx);
    }

    private function extractMeta(string $html, string $url): array
    {
        $result = [
            'title' => null,
            'description' => null,
            'image_url' => null,
            'site_name' => null,
            'type' => null,
        ];

        if (preg_match('/<title[^>]*>(.*?)<\/title>/si', $html, $m)) {
            $result['title'] = trim($m[1]);
        }
        if (preg_match('/<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)
            || preg_match('/<meta[^>]+content=["\']([^"\']*)["\'][^>]+property=["\']og:title["\']/si', $html, $m)) {
            $result['title'] = $m[1];
        }
        if (preg_match('/<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['description'] = $m[1];
        }
        if (preg_match('/<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['image_url'] = $m[1];
        }
        if (preg_match('/<meta[^>]+property=["\']og:site_name["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['site_name'] = $m[1];
        }
        if (preg_match('/<meta[^>]+property=["\']og:type["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['type'] = $m[1];
        }

        // Fallbacks for sites that use Twitter cards or name= (not property=) — so
        // a missing og:image doesn't leave the card without a preview.
        if (! $result['image_url'] && preg_match('/<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['image_url'] = $m[1];
        }
        if (! $result['title'] && preg_match('/<meta[^>]+name=["\']twitter:title["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['title'] = $m[1];
        }
        if (! $result['description'] && preg_match('/<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)["\']/si', $html, $m)) {
            $result['description'] = $m[1];
        }

        foreach (['title', 'description', 'site_name'] as $field) {
            if ($result[$field] !== null) {
                $result[$field] = html_entity_decode(trim($result[$field]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            }
        }

        return $result;
    }
}
