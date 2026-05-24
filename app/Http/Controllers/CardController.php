<?php

namespace App\Http\Controllers;

use App\Models\Card;
use App\Services\SearchService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class CardController extends Controller
{
    public function index(Request $request)
    {
        $searchService = app(SearchService::class);

        $query = $request->query('q');
        $type = $request->query('type');
        $tag = $request->query('tag');

        if ($query || $type || $tag) {
            $result = $searchService->search($query ?? '', $type, $tag);
        } else {
            $result = $searchService->search('');
        }

        return Inertia::render('Feed/Index', [
            'cards' => $result['cards'],
            'query' => $query,
        ]);
    }

    public function search(Request $request)
    {
        $searchService = app(SearchService::class);

        $mode = $request->query('mode', 'fulltext');
        $query = $request->query('q', '');
        $type = $request->query('type');
        $tag = $request->query('tag');

        if ($mode === 'semantic' && $query) {
            $cards = $searchService->semanticSearch($query);
            return Inertia::render('Feed/Index', [
                'cards' => $cards,
                'query' => $query,
                'mode' => 'semantic',
            ]);
        }

        $result = $searchService->search($query, $type, $tag);
        return Inertia::render('Feed/Index', [
            'cards' => $result['cards'],
            'query' => $query,
            'mode' => $result['mode'],
        ]);
    }

    public function similar(Request $request, string $id)
    {
        $searchService = app(SearchService::class);
        $cards = $searchService->similarCards($id);
        $card = Card::find($id);

        return Inertia::render('Feed/Similar', [
            'cards' => $cards,
            'source' => $card,
        ]);
    }

    public function archive()
    {
        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNotNull('archived_at')
            ->whereNull('deleted_at')
            ->orderBy('archived_at', 'desc')
            ->paginate(24);

        return Inertia::render('Archive', [
            'cards' => $cards,
        ]);
    }

    public function trash()
    {
        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNotNull('deleted_at')
            ->orderBy('deleted_at', 'desc')
            ->paginate(24);

        return Inertia::render('Trash', [
            'cards' => $cards,
        ]);
    }

    public function serendipity()
    {
        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNull('archived_at')
            ->whereNull('deleted_at')
            ->inRandomOrder()
            ->limit(12)
            ->get();

        return Inertia::render('Serendipity', [
            'cards' => $cards,
        ]);
    }
}
