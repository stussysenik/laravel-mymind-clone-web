<?php

namespace App\Console\Commands;

use App\Models\Card;
use Illuminate\Console\Command;

class FixCardTitles extends Command
{
    protected $signature = 'byoa:fix-titles';
    protected $description = 'Generate meaningful titles for cards with placeholder/broken titles';

    public function handle(): int
    {
        $cards = Card::query()
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('title')
                    ->orWhere('title', '')
                    ->orWhere('title', 'Unknown')
                    ->orWhere('title', 'like', '%Instagram Post%')
                    ->orWhere('title', 'like', '%Post Instagram%')
                    ->orWhere('title', 'like', '@p:%')
                    ->orWhere('title', 'like', '@reel:%')
                    ->orWhere('title', 'like', '%@p %')
                    ->orWhere('title', 'like', '%@reel %');
            })
            ->get();

        $updated = 0;

        foreach ($cards as $card) {
            $newTitle = $this->deriveTitle($card);

            if ($newTitle && $newTitle !== $card->title) {
                $card->update(['title' => $newTitle]);
                $updated++;
                $this->line("  <info>✓</info> {$card->title} → <comment>{$newTitle}</comment>");
            }
        }

        $this->info("Updated {$updated} of {$cards->count()} cards.");
        return 0;
    }

    private function deriveTitle(Card $card): ?string
    {
        $url = $card->url;
        $content = $card->content;

        // Strip broken @p: / @reel: prefixes
        $currentTitle = $card->title;
        if ($currentTitle && preg_match('/^@(p|reel):?\s*(.*)/', $currentTitle, $m)) {
            $currentTitle = trim($m[2]) ?: null;
        }

        if (!$url) {
            if ($content) return mb_substr(trim($content), 0, 140);
            if ($currentTitle && !preg_match('/^@/', $currentTitle)) return $currentTitle;
            return $card->type ? ucfirst($card->type) : 'Untitled';
        }

        $host = parse_url($url, PHP_URL_HOST);
        $path = parse_url($url, PHP_URL_PATH) ?? '';

        // Instagram
        if ($host && preg_match('/instagram\.com$/', $host)) {
            return $this->instagramTitle($path, $content, $card->metadata ?? []);
        }

        // X / Twitter
        if ($host && preg_match('/x\.com$/', $host)) {
            return $this->twitterTitle($path, $content);
        }

        // Generic with path segments
        if ($path && mb_strlen($path) > 3) {
            $segments = array_filter(explode('/', trim($path, '/')));
            $last = end($segments);
            $last = preg_replace('/[._-]+/', ' ', urldecode($last));
            $last = trim($last);

            if (mb_strlen($last) > 3 && !preg_match('/^\d+$/', $last)) {
                $title = ucwords($last);
                if ($host) $title .= " — {$host}";
                return mb_substr($title, 0, 200);
            }

            // Path was numeric or short - try content
            if ($content) {
                $excerpt = $this->cleanExcerpt($content, 140);
                if ($host) $excerpt .= " — {$host}";
                return $excerpt;
            }
        }

        // Just use host + excerpt
        $excerpt = $content ? $this->cleanExcerpt($content, 120) : '';
        if ($host) {
            return $excerpt ? "{$excerpt} — {$host}" : $host;
        }

        return $excerpt ?: ($card->type ? ucfirst($card->type) : 'Untitled');
    }

    private function instagramTitle(string $path, ?string $content, array $metadata): string
    {
        // Determine if it's a real username or just a post/reel endpoint
        $username = null;
        if (preg_match('#^/([^/?]+)/#', $path, $m)) {
            $seg = $m[1];
            // Real usernames vs endpoints like p, reel, explore
            if (!in_array($seg, ['p', 'reel', 'stories', 'explore', 'about', 'accounts'])) {
                $username = $seg;
            }
        }

        $hasCaption = $content && mb_strlen(trim($content)) > 20;

        if ($hasCaption) {
            $excerpt = $this->cleanExcerpt($content, 160);
            return $username ? "@{$username} \u2022 {$excerpt}" : $excerpt;
        }

        $summary = $metadata['summary'] ?? null;
        if ($summary && mb_strlen(trim($summary)) > 10) {
            $excerpt = $this->cleanExcerpt($summary, 160);
            return $username ? "@{$username} \u2022 {$excerpt}" : $excerpt;
        }

        if ($username) {
            return "Instagram \u2022 @" . $username;
        }

        return "Instagram";
    }

    private function twitterTitle(string $path, ?string $content): string
    {
        $username = null;
        if (preg_match('#^/([^/?]+)/#', $path, $m)) {
            $username = $m[1];
        }

        if ($content && mb_strlen(trim($content)) > 10) {
            $excerpt = $this->cleanExcerpt($content, 160);
            return $username ? "@{$username}: {$excerpt}" : $excerpt;
        }

        return $username ? "X \u2022 @" . $username : "X";
    }

    private function cleanExcerpt(string $text, int $maxLen): string
    {
        $text = trim($text);
        $text = preg_replace('/^(Instagram Post\s?)+/i', '', $text);
        $text = preg_replace('/\s+/', ' ', $text);
        return mb_substr($text, 0, $maxLen);
    }
}
