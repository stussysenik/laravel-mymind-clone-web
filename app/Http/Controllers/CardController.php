<?php

namespace App\Http\Controllers;

use App\Models\Card;
use Illuminate\Http\Request;
use Inertia\Inertia;

class CardController extends Controller
{
    public function index(Request $request)
    {
        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNull('archived_at')
            ->whereNull('deleted_at')
            ->orderBy('created_at', 'desc')
            ->paginate(24);

        return Inertia::render('Feed/Index', [
            'cards' => $cards,
            'query' => $request->query('q'),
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
