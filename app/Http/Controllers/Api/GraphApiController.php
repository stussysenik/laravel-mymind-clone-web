<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Card;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GraphApiController extends Controller
{
    public function nodes(Request $request): JsonResponse
    {
        $userId = auth()->id() ?? 'demo-user';
        $limit = min((int) $request->query('limit', 200), 500);

        $cards = Card::query()
            ->select('id', 'title', 'type', 'url', 'image_url', 'tags', 'created_at')
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->orderBy('created_at', 'desc')
            ->limit($limit)
            ->get();

        $nodes = $cards->map(fn ($card) => [
            'id' => $card->id,
            'label' => $card->title ?? 'Untitled',
            'type' => $card->type,
            'url' => $card->url,
            'imageUrl' => $card->image_url,
            'tags' => $card->tags ?? [],
            'createdAt' => $card->created_at,
        ]);

        $tagEdges = [];
        $tagGroups = [];
        foreach ($cards as $card) {
            foreach ($card->tags ?? [] as $tag) {
                $tagGroups[$tag][] = $card->id;
            }
        }
        foreach ($tagGroups as $tag => $cardIds) {
            for ($i = 0; $i < count($cardIds); $i++) {
                for ($j = $i + 1; $j < count($cardIds); $j++) {
                    $key = $cardIds[$i].'---'.$cardIds[$j];
                    $tagEdges[$key] = ($tagEdges[$key] ?? 0) + 1;
                }
            }
        }

        $edges = collect($tagEdges)
            ->filter(fn ($weight) => $weight >= ($request->query('minWeight', 1)))
            ->map(fn ($weight, $key) => [
                'source' => explode('---', $key)[0],
                'target' => explode('---', $key)[1],
                'weight' => $weight,
            ])
            ->values();

        return response()->json([
            'nodes' => $nodes,
            'edges' => $edges,
        ]);
    }

    public function stats(): JsonResponse
    {
        $userId = auth()->id() ?? 'demo-user';

        $total = Card::query()
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->count();

        $byType = Card::query()
            ->select('type', DB::raw('count(*) as count'))
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->groupBy('type')
            ->pluck('count', 'type');

        $cards = Card::query()
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->select('tags')
            ->get();

        $tagCounts = [];
        foreach ($cards as $card) {
            foreach ($card->tags ?? [] as $tag) {
                $tagCounts[$tag] = ($tagCounts[$tag] ?? 0) + 1;
            }
        }
        arsort($tagCounts);
        $topTags = array_slice($tagCounts, 0, 20);

        return response()->json([
            'totalCards' => $total,
            'byType' => $byType,
            'topTags' => collect($topTags)->map(fn ($count, $tag) => [
                'tag' => $tag,
                'count' => $count,
            ])->values(),
        ]);
    }

    public function serendipity(): JsonResponse
    {
        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNull('archived_at')
            ->whereNull('deleted_at')
            ->inRandomOrder()
            ->limit(12)
            ->get();

        return response()->json([
            'cards' => $cards->map(fn ($card) => [
                'id' => $card->id,
                'title' => $card->title,
                'type' => $card->type,
                'url' => $card->url,
                'imageUrl' => $card->image_url,
                'tags' => $card->tags ?? [],
                'createdAt' => $card->created_at,
            ]),
        ]);
    }
}
