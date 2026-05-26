<?php

namespace App\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DrainPhxEnrichment extends Command
{
    protected $signature = 'phx:drain
        {--dry-run : Show what would be drained without doing it}
        {--force : Skip confirmation prompt}';

    protected $description = 'Drain remaining PHX enrichment sidecar jobs before decommissioning';

    public function handle(): int
    {
        $pendingCards = DB::table('cards')
            ->where('metadata->enrichment_stage', 'pending')
            ->orWhere('metadata->enrichment_stage', 'processing')
            ->count();

        $this->info("PHX sidecar status:");
        $this->table(
            ['Metric', 'Value'],
            [
                ['Cards pending enrichment', DB::table('cards')->where('metadata->enrichment_stage', 'pending')->count()],
                ['Cards processing', DB::table('cards')->where('metadata->enrichment_stage', 'processing')->count()],
                ['Cards without embedding', DB::table('cards')->whereNull('embedding')->whereNull('deleted_at')->count()],
                ['Total active cards', DB::table('cards')->whereNull('deleted_at')->count()],
            ]
        );

        if ($pendingCards === 0) {
            $this->info('PHX sidecar is already drained. No pending cards.');
            return Command::SUCCESS;
        }

        if ($this->option('dry-run')) {
            $this->warn("{$pendingCards} cards still need enrichment.");
            $this->line('Run without --dry-run to dispatch Horizon enrichment jobs for these cards.');
            return Command::SUCCESS;
        }

        if (! $this->option('force') && ! $this->confirm("Dispatch {$pendingCards} pending cards to Horizon enrichment?", true)) {
            $this->info('Aborted.');
            return Command::SUCCESS;
        }

        $cards = DB::table('cards')
            ->where(function ($q) {
                $q->where('metadata->enrichment_stage', 'pending')
                  ->orWhere('metadata->enrichment_stage', 'processing')
                  ->orWhereNull('embedding');
            })
            ->whereNull('deleted_at')
            ->get();

        $dispatched = 0;
        foreach ($cards as $card) {
            \App\Jobs\EnrichCardJob::dispatch($card->id)->onQueue('enrichment');
            $dispatched++;
        }

        $this->info("Dispatched {$dispatched} cards to Horizon enrichment. PHX is now drained.");
        $this->warn('After all jobs complete, decommission the PHX sidecar and remove mymind_enrichment/ from deploy.');

        return Command::SUCCESS;
    }
}
