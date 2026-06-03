<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Recover the real card corpus from the legacy Supabase project.
 *
 * This is a *recovery* import: rows are inserted preserving their existing
 * title / url / image / tags / metadata / timestamps. It deliberately does NOT
 * route through SaveCardAction (which would re-scrape and re-enrich every row,
 * destroying already-good data). Idempotent via upsert on the primary key.
 */
class ImportFromSupabase extends Command
{
    protected $signature = 'cards:import-from-supabase
        {--dry-run : Fetch and map rows but write nothing}
        {--limit=0 : Cap the number of rows imported (0 = all)}
        {--page-size=1000 : REST page size}
        {--include-deleted : Also import rows with deleted_at set}';

    protected $description = 'Recover cards from the legacy Supabase project into the local Postgres DB.';

    /** Types accepted by the cards_type_check constraint. */
    private const ALLOWED_TYPES = [
        'article', 'image', 'note', 'product', 'book',
        'video', 'audio', 'social', 'movie', 'website',
    ];

    public function handle(): int
    {
        $url = config('services.supabase.url');
        $key = config('services.supabase.anon_key');

        if (! $url || ! $key) {
            $this->error('SUPABASE_URL / SUPABASE_ANON_KEY are not configured.');
            return self::FAILURE;
        }

        $targetUser = User::query()->orderBy('created_at')->first();
        if (! $targetUser) {
            $this->error('No local user to assign imported cards to. Seed a user first.');
            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');
        $limit = (int) $this->option('limit');
        $pageSize = max(1, (int) $this->option('page-size'));
        $includeDeleted = (bool) $this->option('include-deleted');

        $this->info(sprintf(
            '%s import → user %s (%s)',
            $dryRun ? 'DRY-RUN' : 'LIVE',
            $targetUser->email,
            $targetUser->id,
        ));

        $offset = 0;
        $imported = 0;
        $skipped = 0;
        $typeRemap = 0;
        $samples = [];

        while (true) {
            if ($limit > 0 && $imported >= $limit) {
                break;
            }

            $take = $pageSize;
            if ($limit > 0) {
                $take = min($pageSize, $limit - $imported);
            }

            $query = [
                'select' => '*',
                'order' => 'created_at.asc',
                'limit' => $take,
                'offset' => $offset,
            ];
            if (! $includeDeleted) {
                $query['deleted_at'] = 'is.null';
            }

            $response = Http::withHeaders([
                'apikey' => $key,
                'Authorization' => 'Bearer ' . $key,
            ])->get(rtrim($url, '/') . '/rest/v1/cards', $query);

            if ($response->failed()) {
                $this->error('REST fetch failed at offset ' . $offset . ': ' . $response->status());
                return self::FAILURE;
            }

            $rows = $response->json();
            if (empty($rows)) {
                break;
            }

            $batch = [];
            foreach ($rows as $row) {
                [$mapped, $remapped] = $this->mapRow($row, $targetUser->id);
                $typeRemap += $remapped ? 1 : 0;
                $batch[] = $mapped;
                if (count($samples) < 5 && ! empty($mapped['url'])) {
                    $samples[] = $mapped;
                }
            }

            if (! $dryRun) {
                DB::table('cards')->upsert(
                    $batch,
                    ['id'],
                    ['type', 'title', 'content', 'url', 'image_url', 'metadata',
                        'tags', 'created_at', 'updated_at', 'deleted_at', 'archived_at',
                        'title_confidence', 'description_confidence', 'tag_confidence'],
                );
            }

            $imported += count($batch);
            $offset += count($rows);
            $this->line(sprintf('  …%d rows processed', $imported));

            if (count($rows) < $take) {
                break;
            }
        }

        $this->newLine();
        $this->info("Processed: {$imported}  •  type-normalized: {$typeRemap}  •  skipped: {$skipped}");

        if (! empty($samples)) {
            $this->newLine();
            $this->line('Sample mapped rows:');
            foreach ($samples as $s) {
                $this->line(sprintf('  [%s] %s — %s', $s['type'], \Illuminate\Support\Str::limit($s['title'] ?: '(untitled)', 50), \Illuminate\Support\Str::limit($s['url'] ?? '', 50)));
            }
        }

        if (! $dryRun) {
            $total = DB::table('cards')->count();
            $this->info("Local cards table now holds {$total} rows.");
        }

        return self::SUCCESS;
    }

    /**
     * @return array{0: array<string,mixed>, 1: bool} mapped row + whether type was remapped
     */
    private function mapRow(array $row, string $userId): array
    {
        $rawType = (string) ($row['type'] ?? 'website');
        $type = $this->normalizeType($rawType, $row['url'] ?? null);
        $metadata = $row['metadata'] ?? [];
        if (! is_array($metadata)) {
            $metadata = [];
        }
        $metadata['imported_from'] = 'supabase';

        $mapped = [
            'id' => $row['id'],
            'user_id' => $userId,
            'type' => $type,
            'title' => $row['title'] ?? '',
            'content' => $row['content'] ?? '',
            'url' => $row['url'] ?? null,
            'image_url' => $row['image_url'] ?? null,
            'metadata' => json_encode($metadata),
            'tags' => json_encode($row['tags'] ?? []),
            'created_at' => $row['created_at'] ?? now(),
            'updated_at' => $row['updated_at'] ?? now(),
            'deleted_at' => $row['deleted_at'] ?? null,
            'archived_at' => $row['archived_at'] ?? null,
            'title_confidence' => $row['title_confidence'] ?? null,
            'description_confidence' => $row['description_confidence'] ?? null,
            'tag_confidence' => $row['tag_confidence'] ?? null,
        ];

        return [$mapped, $type !== $rawType];
    }

    private function normalizeType(string $type, ?string $url): string
    {
        if (in_array($type, self::ALLOWED_TYPES, true)) {
            return $type;
        }

        return match ($type) {
            'twitter', 'instagram', 'reddit', 'tiktok', 'mastodon', 'linkedin', 'pinterest' => 'social',
            'youtube' => 'video',
            'spotify' => 'audio',
            'link' => 'website',
            default => $url ? 'website' : 'note',
        };
    }
}
