<?php

namespace App\Http\Controllers\Api;

use App\Actions\ArchiveCardAction;
use App\Actions\DeleteCardAction;
use App\Actions\RestoreCardAction;
use App\Actions\SaveCardAction;
use App\Actions\UpdateCardAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\CardResource;
use App\Models\Card;
use App\Services\SearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\ResourceCollection;

class CardApiController extends Controller
{
    public function index(Request $request): ResourceCollection
    {
        $query = $request->query('q');
        $type = $request->query('type');
        $tag = $request->query('tag');
        $perPage = min((int) $request->query('per_page', 24), 100);
        // Binary "show incomplete" toggle from the UI reveals the full ledger.
        $includeIncomplete = $request->boolean('include_incomplete');

        if ($query || $type || $tag) {
            $result = app(SearchService::class)->search($query ?? '', $type, $tag, $perPage, $includeIncomplete);
            return CardResource::collection($result['cards']);
        }

        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNull('archived_at')
            ->whereNull('deleted_at')
            ->when(! $includeIncomplete, fn ($q) => $q->complete())
            ->orderBy('created_at', 'desc')
            ->paginate($perPage);

        return CardResource::collection($cards);
    }

    public function show(string $id): CardResource
    {
        $card = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        return new CardResource($card);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'url' => 'required|url|max:2048',
            'type' => 'sometimes|string|max:50',
            'title' => 'sometimes|string|max:500',
            'content' => 'sometimes|string',
            'tags' => 'sometimes|array',
            'tags.*' => 'string|max:100',
        ]);

        $card = app(SaveCardAction::class)->execute(
            auth()->id() ?? 'demo-user',
            $validated['url'],
            $validated['type'] ?? 'link',
            $validated['title'] ?? null,
            $validated['content'] ?? null,
            $validated['tags'] ?? [],
        );

        return response()->json(new CardResource($card), 201);
    }

    public function update(Request $request, string $id): CardResource
    {
        $card = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        $validated = $request->validate([
            'title' => 'sometimes|string|max:500',
            'content' => 'sometimes|string',
            'type' => 'sometimes|string|max:50',
            'tags' => 'sometimes|array',
            'tags.*' => 'string|max:100',
            'imageUrl' => 'sometimes|string|max:2048',
        ]);

        $updateData = [];
        if (isset($validated['title'])) $updateData['title'] = $validated['title'];
        if (isset($validated['content'])) $updateData['content'] = $validated['content'];
        if (isset($validated['type'])) $updateData['type'] = $validated['type'];
        if (isset($validated['tags'])) $updateData['tags'] = $validated['tags'];
        if (isset($validated['imageUrl'])) $updateData['image_url'] = $validated['imageUrl'];

        app(UpdateCardAction::class)->execute($card->id, $updateData);

        return new CardResource($card->fresh());
    }

    public function destroy(string $id): JsonResponse
    {
        $card = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        app(DeleteCardAction::class)->softDelete($card->id);

        return response()->json(['message' => 'Card moved to trash'], 200);
    }

    public function forceDelete(string $id): JsonResponse
    {
        $card = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        app(DeleteCardAction::class)->forceDelete($card->id);

        return response()->json(['message' => 'Card permanently deleted'], 200);
    }

    public function archive(string $id): JsonResponse
    {
        $card = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        app(ArchiveCardAction::class)->archive($card->id);

        return response()->json(['message' => 'Card archived'], 200);
    }

    public function unarchive(string $id): JsonResponse
    {
        $card = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->whereNotNull('archived_at')
            ->findOrFail($id);

        app(ArchiveCardAction::class)->unarchive($card->id);

        return response()->json(['message' => 'Card unarchived'], 200);
    }

    public function restore(string $id): JsonResponse
    {
        $card = Card::onlyTrashed()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        app(RestoreCardAction::class)->execute($card->id);

        return response()->json(['message' => 'Card restored'], 200);
    }

    public function search(Request $request): ResourceCollection
    {
        $query = $request->query('q', '');
        $mode = $request->query('mode', 'fulltext');
        $type = $request->query('type');
        $tag = $request->query('tag');
        $perPage = min((int) $request->query('per_page', 24), 100);

        $searchService = app(SearchService::class);

        if ($mode === 'semantic' && $query) {
            $cards = $searchService->semanticSearch($query);
            return CardResource::collection($cards);
        }

        $result = $searchService->search($query, $type, $tag, $perPage);
        return CardResource::collection($result['cards']);
    }

    public function similar(string $id): ResourceCollection
    {
        $cards = app(SearchService::class)->similarCards($id);
        return CardResource::collection($cards);
    }

    public function archived(): ResourceCollection
    {
        $cards = Card::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->archived()
            ->orderBy('archived_at', 'desc')
            ->paginate(24);

        return CardResource::collection($cards);
    }

    public function trashed(): ResourceCollection
    {
        $cards = Card::withTrashed()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->trashed()
            ->orderBy('deleted_at', 'desc')
            ->paginate(24);

        return CardResource::collection($cards);
    }
}
