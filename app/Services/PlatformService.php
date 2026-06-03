<?php

namespace App\Services;

class PlatformService
{
    private array $platforms = [
        ['domains' => ['twitter.com', 'x.com'], 'platform' => ['id' => 'twitter', 'name' => 'Twitter/X']],
        ['domains' => ['instagram.com'], 'platform' => ['id' => 'instagram', 'name' => 'Instagram']],
        ['domains' => ['youtube.com', 'youtu.be'], 'platform' => ['id' => 'youtube', 'name' => 'YouTube']],
        ['domains' => ['reddit.com'], 'platform' => ['id' => 'reddit', 'name' => 'Reddit']],
        ['domains' => ['wikipedia.org'], 'platform' => ['id' => 'wikipedia', 'name' => 'Wikipedia']],
        ['domains' => ['imdb.com'], 'platform' => ['id' => 'imdb', 'name' => 'IMDb']],
        ['domains' => ['letterboxd.com'], 'platform' => ['id' => 'letterboxd', 'name' => 'Letterboxd']],
        ['domains' => ['amazon.com', 'amzn.eu', 'amazon.co'], 'platform' => ['id' => 'amazon', 'name' => 'Amazon']],
        ['domains' => ['goodreads.com'], 'platform' => ['id' => 'goodreads', 'name' => 'Goodreads']],
        ['domains' => ['storygraph.com', 'thestorygraph.com'], 'platform' => ['id' => 'storygraph', 'name' => 'The StoryGraph']],
        ['domains' => ['github.com'], 'platform' => ['id' => 'github', 'name' => 'GitHub']],
        ['domains' => ['medium.com'], 'platform' => ['id' => 'medium', 'name' => 'Medium']],
        ['domains' => ['substack.com'], 'platform' => ['id' => 'substack', 'name' => 'Substack']],
        ['domains' => ['tiktok.com'], 'platform' => ['id' => 'tiktok', 'name' => 'TikTok']],
        ['domains' => ['linkedin.com'], 'platform' => ['id' => 'linkedin', 'name' => 'LinkedIn']],
        ['domains' => ['pinterest.com', 'pin.it'], 'platform' => ['id' => 'pinterest', 'name' => 'Pinterest']],
        ['domains' => ['spotify.com'], 'platform' => ['id' => 'spotify', 'name' => 'Spotify']],
        ['domains' => ['mastodon.social'], 'platform' => ['id' => 'mastodon', 'name' => 'Mastodon']],
        ['domains' => ['perplexity.ai'], 'platform' => ['id' => 'perplexity', 'name' => 'Perplexity']],
    ];

    public function detect(?string $url): array
    {
        if (! $url) {
            return ['id' => 'unknown', 'name' => 'Unknown'];
        }

        $host = parse_url($url, PHP_URL_HOST);
        if (! $host) {
            return ['id' => 'unknown', 'name' => 'Unknown'];
        }

        foreach ($this->platforms as $entry) {
            foreach ($entry['domains'] as $domain) {
                if (str_contains($host, $domain)) {
                    return $entry['platform'];
                }
            }
        }

        return ['id' => 'unknown', 'name' => 'Unknown'];
    }
}
