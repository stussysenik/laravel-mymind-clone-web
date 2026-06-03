<?php

namespace App\Console\Commands;

use App\Models\Card;
use App\Services\ScraperService;
use Illuminate\Console\Command;

class EnrichAllCards extends Command
{
    protected $signature = 'byoa:enrich-all
        {--batch=50 : Cards per batch}
        {--max=0 : Max cards (0 = all)}
        {--delay=500 : Delay in ms between scrapes}';

    protected $description = 'Backfill missing titles, images, and descriptions for all cards via URL scraping';

    public function handle(ScraperService $scraper): int
    {
        $query = Card::query()
            ->whereNull('deleted_at')
            ->whereNotNull('url')
            ->where('url', '!=', '')
            ->where(function ($q) {
                $q->whereNull('title')
                    ->orWhere('title', '')
                    ->orWhere('title', 'Unknown')
                    ->orWhereNull('image_url')
                    ->orWhere('image_url', '');
            });

        $total = $query->count();

        if ($total === 0) {
            $this->info('All cards have titles and images. Nothing to backfill.');
            return 0;
        }

        $this->info("Found {$total} cards with missing title or image.");

        $max = (int) $this->option('max');
        if ($max > 0) {
            $query->limit($max);
        }

        $batch = (int) $this->option('batch');
        $delay = (int) $this->option('delay');
        $updated = 0;
        $scraped = 0;
        $failed = 0;

        $bar = $this->output->createProgressBar($query->count());
        $bar->start();

        $query->chunk($batch, function ($cards) use ($scraper, $delay, &$updated, &$scraped, &$failed, $bar) {
            foreach ($cards as $card) {
                $needsTitle = !$card->title || $card->title === 'Unknown' || $card->title === '';
                $needsImage = !$card->image_url || $card->image_url === '';

                if (!$needsTitle && !$needsImage) {
                    $bar->advance();
                    continue;
                }

                try {
                    $meta = $scraper->scrapeGeneric($card->url);

                    if (!$meta) {
                        $failed++;
                        $bar->advance();
                        continue;
                    }

                    $scraped++;
                    $updates = [];

                    if ($needsTitle && !empty($meta['title'])) {
                        $title = html_entity_decode($meta['title'], ENT_QUOTES | ENT_HTML5, 'UTF-8');
                        $title = mb_substr(trim($title), 0, 500);
                        if ($title && $title !== 'Unknown') {
                            $updates['title'] = $title;
                        }
                    }

                    if ($needsImage && !empty($meta['image_url'])) {
                        $updates['image_url'] = $meta['image_url'];

                        if ($card->archived_at && ($card->metadata['auto_archived'] ?? false)) {
                            $updates['archived_at'] = null;
                        }
                    }

                    if (empty($updates['title']) && $needsTitle && !empty($meta['description'])) {
                        $desc = mb_substr(trim($meta['description']), 0, 80);
                        if ($desc && $desc !== 'Unknown') {
                            $updates['title'] = $desc;
                        }
                    }

                    if (!empty($updates)) {
                        $card->update($updates);
                        $updated++;
                    }
                } catch (\Throwable $e) {
                    $failed++;
                }

                if ($delay > 0) {
                    usleep($delay * 1000);
                }

                $bar->advance();
            }
        });

        $bar->finish();
        $this->newLine(2);

        $this->table(
            ['Metric', 'Count'],
            [
                ['Total processed', $total],
                ['URLs scraped', $scraped],
                ['Cards updated', $updated],
                ['Scrape failures', $failed],
            ]
        );

        $this->info('Backfill complete. Run `php artisan byoa:enrich-all` again to retry failures.');
        return 0;
    }
}
