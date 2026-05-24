<?php

namespace App\Services;

class PlatformService
{
    private array $platforms = [
        'twitter.com', 'x.com' => ['id' => 'twitter', 'name' => 'Twitter'],
        'instagram.com' => ['id' => 'instagram', 'name' => 'Instagram'],
        'youtube.com', 'youtu.be' => ['id' => 'youtube', 'name' => 'YouTube'],
        'reddit.com' => ['id' => 'reddit', 'name' => 'Reddit'],
        'wikipedia.org' => ['id' => 'wikipedia', 'name' => 'Wikipedia'],
        'imdb.com' => ['id' => 'imdb', 'name' => 'IMDB'],
        'letterboxd.com' => ['id' => 'letterboxd', 'name' => 'Letterboxd'],
        'amazon.com', 'amzn.eu' => ['id' => 'amazon', 'name' => 'Amazon'],
        'goodreads.com' => ['id' => 'goodreads', 'name' => 'Goodreads'],
        'storygraph.com' => ['id' => 'storygraph', 'name' => 'The StoryGraph'],
        'github.com' => ['id' => 'github', 'name' => 'GitHub'],
        'medium.com' => ['id' => 'medium', 'name' => 'Medium'],
        'substack.com' => ['id' => 'substack', 'name' => 'Substack'],
        'tiktok.com' => ['id' => 'tiktok', 'name' => 'TikTok'],
        'linkedin.com' => ['id' => 'linkedin', 'name' => 'LinkedIn'],
        'pinterest.com' => ['id' => 'pinterest', 'name' => 'Pinterest'],
        'spotify.com' => ['id' => 'spotify', 'name' => 'Spotify'],
        'mastodon.social' => ['id' => 'mastodon', 'name' => 'Mastodon'],
        'perplexity.ai' => ['id' => 'perplexity', 'name' => 'Perplexity'],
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

        foreach ($this->platforms as $key => $platform) {
            if (is_array($platform) && str_contains($host, $key)) {
                return $platform;
            }
            if (is_string($platform) && str_contains($host, $key)) {
                $keyName = $key;
                continue;
            }
        }

        return ['id' => 'unknown', 'name' => 'Unknown'];
    }
}
