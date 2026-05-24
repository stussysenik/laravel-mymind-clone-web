<?php

namespace App\Console\Commands;

use App\Models\Card;
use App\Models\EnrichmentReviewItem;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DiagnoseEnrichmentCommand extends Command
{
    protected $signature = 'cards:diagnose-enrichment
        {--user= : Filter by user ID}
        {--json : Output as JSON for programmatic consumption}';

    protected $description = 'Check enrichment health and diagnostics';

    public function handle(): int
    {
        $userId = $this->option('user');
        $asJson = $this->option('json');

        $query = Card::query();
        if ($userId) {
            $query->where('user_id', $userId);
        }

        $total = (clone $query)->count();
        $withEmbedding = (clone $query)->whereNotNull('embedding')->count();
        $enrichmentStages = (clone $query)
            ->select('metadata->>enrichment_stage as stage', DB::raw('count(*) as count'))
            ->groupBy('metadata->>enrichment_stage')
            ->pluck('count', 'stage');

        $pendingClassification = (clone $query)
            ->whereNull('type')
            ->orWhere('type', '')
            ->count();

        $pendingTitle = (clone $query)
            ->whereNull('title')
            ->orWhere('title', '')
            ->count();

        $reviewItems = EnrichmentReviewItem::query()->count();
        $pendingReview = EnrichmentReviewItem::query()
            ->whereNull('resolution')
            ->count();

        $diagnostics = [
            'totalCards' => $total,
            'withEmbedding' => $withEmbedding,
            'embeddingCoverage' => $total > 0 ? round(($withEmbedding / $total) * 100, 1) : 0,
            'enrichmentStages' => $enrichmentStages,
            'pendingClassification' => $pendingClassification,
            'pendingTitle' => $pendingTitle,
            'reviewItems' => $reviewItems,
            'pendingReview' => $pendingReview,
        ];

        if ($asJson) {
            $this->line(json_encode($diagnostics, JSON_PRETTY_PRINT));
            return Command::SUCCESS;
        }

        $this->table(
            ['Metric', 'Value'],
            collect($diagnostics)->map(fn ($v, $k) => [$k, is_array($v) ? json_encode($v) : $v])->toArray()
        );

        return Command::SUCCESS;
    }
}
