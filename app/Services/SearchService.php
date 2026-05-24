<?php

namespace App\Services;

use App\Models\Card;
use Illuminate\Support\Facades\DB;

class SearchService
{
    public function search(string $query, ?string $type = null, ?string $tag = null, int $limit = 24): array
    {
        $userId = auth()->id() ?? 'demo-user';

        $builder = Card::query()
            ->where('user_id', $userId)
            ->whereNull('deleted_at');

        if ($type) {
            $builder->where('type', $type);
        }

        if ($tag) {
            $builder->whereRaw('? = ANY(tags)', [$tag]);
        }

        if ($query) {
            $tsQuery = implode(' & ', array_map(fn ($w) => trim($w), explode(' ', $query)));

            $builder->where(function ($q) use ($query, $tsQuery) {
                $q->whereRaw("to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, '')) @@ to_tsquery('english', ?)", [$tsQuery])
                  ->orWhere('title', 'ilike', '%'.$query.'%')
                  ->orWhere('content', 'ilike', '%'.$query.'%');
            });
        }

        $cards = $builder->orderBy('created_at', 'desc')->limit($limit)->get();

        return [
            'cards' => $cards,
            'total' => $cards->count(),
            'mode' => $query ? 'search' : 'browse',
        ];
    }

    public function similarCards(string $cardId, int $limit = 10): array
    {
        $card = Card::find($cardId);
        if (! $card || ! ($card->metadata['embedding_stored'] ?? false)) {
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
                        COALESCE(1 - (c.metadata->>\'embedding\')::vector <-> (SELECT (ca.metadata->>\'embedding\')::vector FROM cards ca WHERE ca.id = ?), 0) * 0.6 +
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
                    AND (c.metadata->>\'embedding_stored\')::boolean = true
                ORDER BY similarity DESC
                LIMIT ?
            )
            SELECT * FROM similar WHERE similarity > 0.3
        ', [$cardId, $cardId, $userId, $cardId, $limit]);

        return $cards->toArray();
    }
}
