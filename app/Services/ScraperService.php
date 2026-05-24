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
                'header' => "User-Agent: Mozilla/5.0 (compatible; BYOA/1.0)\r\n",
                'follow_location' => true,
                'max_redirects' => 3,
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

        return $result;
    }
}
