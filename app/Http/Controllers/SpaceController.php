<?php

namespace App\Http\Controllers;

use App\Models\Card;
use App\Models\Space;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class SpaceController extends Controller
{
    public function index()
    {
        $userId = auth()->id() ?? 'demo-user';

        $spaces = Space::query()
            ->where('user_id', $userId)
            ->orderBy('name')
            ->get()
            ->map(function ($space) use ($userId) {
                $cardCount = 0;
                if ($space->query) {
                    $cardCount = Card::query()
                        ->where('user_id', $userId)
                        ->whereNull('deleted_at')
                        ->whereNull('archived_at')
                        ->whereRaw('tags @> ARRAY[?]::text[]', [$space->query])
                        ->count();
                }
                return [
                    ...$space->toArray(),
                    'cardCount' => $cardCount,
                ];
            });

        return Inertia::render('Spaces/Index', [
            'spaces' => $spaces,
        ]);
    }

    public function show(Space $space)
    {
        $userId = auth()->id() ?? 'demo-user';

        $cards = collect();
        if ($space->query) {
            $cards = Card::query()
                ->where('user_id', $userId)
                ->whereNull('deleted_at')
                ->whereNull('archived_at')
                ->whereRaw('tags @> ARRAY[?]::text[]', [$space->query])
                ->orderBy('created_at', 'desc')
                ->paginate(24);
        }

        return Inertia::render('Spaces/Show', [
            'space' => $space,
            'cards' => $cards,
        ]);
    }
}
