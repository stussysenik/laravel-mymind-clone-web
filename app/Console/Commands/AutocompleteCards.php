<?php

namespace App\Console\Commands;

use App\Jobs\EnrichCardJob;
use App\Models\Card;
use Illuminate\Console\Command;

class AutocompleteCards extends Command
{
    protected $signature = 'cards:autocomplete {--limit=50 : Max cards to re-enrich per run} {--stale=10 : Minutes after which a processing card is considered stuck}';

    protected $description = 'Self-healing sweep: re-run enrichment for incomplete or stuck-processing cards so they auto-complete over time.';

    public function handle(): int
    {
        $limit = (int) $this->option('limit');
        $cutoff = now()->subMinutes((int) $this->option('stale'));

        $cards = Card::query()
            ->whereNull('deleted_at')
            ->whereNull('archived_at')
            ->whereNotNull('url')
            ->where(function ($q) use ($cutoff) {
                // Cards that never completed, plus cards wedged in 'processing'
                // past the stale cutoff (orphaned by a dead worker).
                $q->where('status', 'incomplete')
                    ->orWhere(function ($q2) use ($cutoff) {
                        $q2->where('status', 'processing')->where('updated_at', '<', $cutoff);
                    });
            })
            ->orderBy('updated_at')
            ->limit($limit)
            ->get();

        $dispatched = 0;
        foreach ($cards as $card) {
            $card->update(['status' => 'processing']);
            dispatch(new EnrichCardJob($card->id))->onQueue('enrichment');
            $dispatched++;
        }

        $this->info("[cards:autocomplete] dispatched {$dispatched} re-enrichment job(s).");

        return self::SUCCESS;
    }
}
