<?php

namespace App\Services;

use App\Models\Card;
use Illuminate\Support\Facades\DB;

class SearchService
{
    public function search(string $query, ?string $type = null, ?string $tag = null, int $perPage = 24, bool $includeIncomplete = false): array
    {
        $userId = auth()->id() ?? 'demo-user';
        $driver = DB::connection()->getDriverName();

        $builder = Card::query()
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->whereNull('archived_at');

        // The feed/search surface is "protected": only complete cards by default.
        // Incomplete ones are still in the DB (never lost) and surface when the
        // caller explicitly opts in (the "show incomplete" ledger toggle).
        if (! $includeIncomplete) {
            $builder->where('status', 'complete');
        }

        if ($type) {
            $builder->where('type', $type);
        }

        if ($tag) {
            if ($driver === 'pgsql') {
                $builder->whereRaw('? = ANY(tags)', [$tag]);
            } else {
                $builder->where('tags', 'like', '%"' . $tag . '"%');
            }
        }

        if ($query) {
            $builder->where(function ($q) use ($query, $driver) {
                if ($driver === 'pgsql') {
                    // websearch_to_tsquery parses arbitrary user input safely — URLs,
                    // ':' '/' '&' '|' '!' '(' ')', quotes, trailing spaces. Plain
                    // to_tsquery throws SQLSTATE 42601 on any of those (e.g. pasting
                    // an Instagram URL into search), which surfaced as a failed /feed
                    // request. Implicit-AND word semantics are preserved.
                    $q->whereRaw("to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, '')) @@ websearch_to_tsquery('english', ?)", [$query])
                      ->orWhere('title', 'ilike', '%' . $query . '%')
                      ->orWhere('content', 'ilike', '%' . $query . '%');
                } else {
                    $q->where('title', 'like', '%' . $query . '%')
                      ->orWhere('content', 'like', '%' . $query . '%');
                }
            });
        }

        $cards = $builder->orderBy('created_at', 'desc')->paginate($perPage);

        return [
            'cards' => $cards,
            'total' => $cards->total(),
            'mode' => $query ? 'search' : 'browse',
        ];
    }

    public function similarCards(string $cardId, int $limit = 10): array
    {
        $card = Card::find($cardId);
        if (! $card || ! $card->embedding) {
            return [];
        }

        $driver = DB::connection()->getDriverName();
        if ($driver !== 'pgsql') {
            return [];
        }

        $userId = auth()->id() ?? 'demo-user';

        $cards = Card::fromQuery('
            WITH card_tags AS (
                SELECT unnest(tags) AS tag FROM cards WHERE id = ?
            ),
            similar AS (
                SELECT
                    c.id,
                    c.title,
                    c.type,
                    c.url,
                    c.image_url,
                    c.tags,
                    c.created_at,
                    c.metadata,
                    (
                        COALESCE(1 - (c.embedding <=> (SELECT embedding FROM cards WHERE id = ?)), 0) * 0.6 +
                        COALESCE((
                            SELECT COUNT(*) FROM (
                                SELECT unnest(c.tags)
                                INTERSECT
                                SELECT unnest(ca.tags)
                            ) t
                        )::real / GREATEST(
                            (SELECT COUNT(*) FROM unnest(c.tags) t),
                            (SELECT COUNT(*) FROM unnest(ca.tags) t)
                        ), 0) * 0.4
                    ) AS similarity
                FROM cards c
                WHERE c.user_id = ?
                    AND c.id != ?
                    AND c.deleted_at IS NULL
                    AND c.embedding IS NOT NULL
                ORDER BY similarity DESC
                LIMIT ?
            )
            SELECT * FROM similar WHERE similarity > 0.3
        ', [$cardId, $cardId, $userId, $cardId, $limit]);

        return $cards->toArray();
    }

    public function semanticSearch(string $query, int $limit = 24): array
    {
        $driver = DB::connection()->getDriverName();
        if ($driver !== 'pgsql') {
            return [];
        }

        $userId = auth()->id() ?? 'demo-user';

        $embedding = app(EmbeddingService::class)->generateEmbedding($query);
        if (! $embedding) {
            return [];
        }

        $vectorJson = json_encode($embedding);

        $cards = Card::fromQuery('
            SELECT
                c.id,
                c.title,
                c.type,
                c.url,
                c.image_url,
                c.tags,
                c.created_at,
                c.metadata,
                (1 - (c.embedding <=> ?::vector)) AS similarity
            FROM cards c
            WHERE c.user_id = ?
                AND c.deleted_at IS NULL
                AND c.embedding IS NOT NULL
            ORDER BY c.embedding <=> ?::vector
            LIMIT ?
        ', [$vectorJson, $userId, $vectorJson, $limit]);

        return $cards->toArray();
    }
}
