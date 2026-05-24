<?php

namespace App\Console\Commands;

use App\Jobs\EnrichCardJob;
use App\Models\Card;
use Illuminate\Console\Command;

class ReplayEnrichmentCommand extends Command
{
    protected $signature = 'cards:replay-enrichment
        {--id= : Single card ID to reprocess}
        {--limit=50 : Max cards to reprocess}
        {--failed-only : Only reprocess cards with failed enrichment}
        {--queue=enrichment : Which queue to dispatch to}';

    protected $description = 'Re-run enrichment pipeline for cards';

    public function handle(): int
    {
        $cardId = $this->option('id');
        $limit = (int) $this->option('limit');
        $failedOnly = $this->option('failed-only');
        $queue = $this->option('queue');

        if ($cardId) {
            $card = Card::find($cardId);
            if (! $card) {
                $this->error("Card not found: {$cardId}");
                return Command::FAILURE;
            }
            dispatch(new EnrichCardJob($card->id))->onQueue($queue);
            $this->info("Dispatched enrichment for card: {$cardId}");
            return Command::SUCCESS;
        }

        $query = Card::query()->whereNull('deleted_at');

        if ($failedOnly) {
            $query->where(function ($q) {
                $q->whereNull('metadata->enrichment_stage')
                  ->orWhere('metadata->enrichment_stage', '!=', 'complete');
            });
        } else {
            $query->where(function ($q) {
                $q->whereNull('metadata->enrichment_stage')
                  ->orWhere('metadata->enrichment_stage', '!=', 'complete')
                  ->orWhere('metadata->embedding_stored', false);
            });
        }

        $cards = $query->limit($limit)->get();
        $count = 0;

        foreach ($cards as $card) {
            dispatch(new EnrichCardJob($card->id))->onQueue($queue);
            $count++;
        }

        $this->info("Dispatched enrichment for {$count} cards");
        return Command::SUCCESS;
    }
}
