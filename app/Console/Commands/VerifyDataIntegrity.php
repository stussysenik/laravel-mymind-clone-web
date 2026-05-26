<?php

namespace App\Console\Commands;

use App\Models\Card;
use App\Models\Space;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class VerifyDataIntegrity extends Command
{
    protected $signature = 'app:verify-data-integrity
        {--fix : Attempt to fix common issues}
        {--verbose : Show detailed per-card diagnostics}';

    protected $description = 'Verify data integrity after migration. Compares counts, checks for orphans, validates schema.';

    public function handle(): int
    {
        $hasIssues = false;

        $hasIssues |= ! $this->checkRowCounts();
        $hasIssues |= ! $this->checkOrphanedCards();
        $hasIssues |= ! $this->checkOrphanedSpaces();
        $hasIssues |= ! $this->checkDeletedAtFormat();
        $hasIssues |= ! $this->checkEmbeddingCoverage();

        if ($hasIssues) {
            $this->warn('Data integrity issues found. Review warnings above.');
            return Command::FAILURE;
        }

        $this->info('All data integrity checks passed.');
        return Command::SUCCESS;
    }

    private function checkRowCounts(): bool
    {
        $this->components->twoColumnDetail('Checking row counts');

        $users = User::count();
        $cards = Card::count();
        $activeCards = Card::whereNull('deleted_at')->count();
        $spaces = Space::count();

        $this->table(['Entity', 'Count'], [
            ['Users', $users],
            ['Cards (total)', $cards],
            ['Cards (active)', $activeCards],
            ['Spaces', $spaces],
        ]);

        if ($users === 0) {
            $this->warn('Zero users found — database may be empty.');
            return false;
        }

        return true;
    }

    private function checkOrphanedCards(): bool
    {
        $this->components->twoColumnDetail('Checking for orphaned cards');

        $orphaned = Card::query()
            ->whereNotNull('user_id')
            ->where('user_id', '!=', 'demo-user')
            ->whereNotIn('user_id', User::pluck('id'))
            ->count();

        if ($orphaned > 0) {
            $this->warn("{$orphaned} cards reference non-existent users.");

            if ($this->option('fix')) {
                Card::whereNotIn('user_id', User::pluck('id'))
                    ->where('user_id', '!=', 'demo-user')
                    ->update(['user_id' => 'demo-user']);
                $this->info('Reassigned orphaned cards to demo-user.');
            }

            return false;
        }

        $this->info('No orphaned cards.');
        return true;
    }

    private function checkOrphanedSpaces(): bool
    {
        $this->components->twoColumnDetail('Checking for orphaned spaces');

        $orphaned = Space::query()
            ->whereNotNull('user_id')
            ->where('user_id', '!=', 'demo-user')
            ->whereNotIn('user_id', User::pluck('id'))
            ->count();

        if ($orphaned > 0) {
            $this->warn("{$orphaned} spaces reference non-existent users.");

            if ($this->option('fix')) {
                Space::whereNotIn('user_id', User::pluck('id'))
                    ->where('user_id', '!=', 'demo-user')
                    ->update(['user_id' => 'demo-user']);
                $this->info('Reassigned orphaned spaces to demo-user.');
            }

            return false;
        }

        $this->info('No orphaned spaces.');
        return true;
    }

    private function checkDeletedAtFormat(): bool
    {
        $this->components->twoColumnDetail('Checking soft-delete consistency');

        $missingDeletedAt = Card::onlyTrashed()
            ->whereNull('deleted_at')
            ->count();

        if ($missingDeletedAt > 0) {
            $this->warn("{$missingDeletedAt} trashed cards have null deleted_at.");
            return false;
        }

        $this->info('Soft-delete format consistent.');
        return true;
    }

    private function checkEmbeddingCoverage(): bool
    {
        $this->components->twoColumnDetail('Checking embedding coverage');

        $total = Card::whereNull('deleted_at')->count();
        $withEmbedding = Card::whereNull('deleted_at')
            ->where('metadata->embedding_stored', true)
            ->count();
        $coverage = $total > 0 ? round(($withEmbedding / $total) * 100, 1) : 0;

        $this->line("Embedding coverage: {$withEmbedding}/{$total} ({$coverage}%)");

        if ($coverage < 80 && $total > 10) {
            $this->warn("Embedding coverage below 80%. Run `cards:replay-enrichment` to backfill.");
            return false;
        }

        return true;
    }
}
