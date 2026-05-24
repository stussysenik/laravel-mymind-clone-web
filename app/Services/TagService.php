<?php

namespace App\Services;

class TagService
{
    private array $blockedTags = [
        'article', 'blog', 'website', 'page', 'link', 'image', 'video',
        'photo', 'picture', 'screenshot', 'clip', 'audio', 'music',
        'bookmark', 'favorite', 'save', 'readlater', 'read_later',
        'interesting', 'cool', 'awesome', 'nice', 'great', 'amazing',
        'new', 'news', 'update', 'information', 'reference',
        'content', 'media', 'social', 'post', 'thread',
        'home', 'index', 'main', 'other', 'misc', 'miscellaneous',
        'general', 'random', 'default', 'untagged', 'no-tag',
        'todo', 'to-read', 'to-watch', 'to-do',
    ];

    public function normalize(string $tag): string
    {
        $tag = trim(mb_strtolower($tag));
        $tag = preg_replace('/[^a-z0-9\s\-_#]/', '', $tag);
        $tag = preg_replace('/\s+/', '-', $tag);

        return $tag;
    }

    public function isValid(string $tag): bool
    {
        $normalized = $this->normalize($tag);

        if (strlen($normalized) < 2 || strlen($normalized) > 40) {
            return false;
        }

        if (in_array($normalized, $this->blockedTags, true)) {
            return false;
        }

        return true;
    }

    public function normalizeList(array $tags): array
    {
        $normalized = array_map(fn ($t) => $this->normalize($t), $tags);
        $filtered = array_filter($normalized, fn ($t) => $this->isValid($t));
        $deduped = array_values(array_unique($filtered));

        return array_slice($deduped, 0, 20);
    }

    public function merge(array $existing, array $incoming): array
    {
        $merged = array_merge($existing, $incoming);

        return $this->normalizeList($merged);
    }
}
