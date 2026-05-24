<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SpaceResource;
use App\Models\Space;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\ResourceCollection;

class SpaceApiController extends Controller
{
    public function index(): ResourceCollection
    {
        $spaces = Space::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->withCount('cards')
            ->orderBy('name')
            ->get();

        return SpaceResource::collection($spaces);
    }

    public function show(string $id): SpaceResource
    {
        $space = Space::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->withCount('cards')
            ->findOrFail($id);

        return new SpaceResource($space);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'sometimes|string|max:1000',
        ]);

        $space = Space::create([
            'user_id' => auth()->id() ?? 'demo-user',
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
        ]);

        return response()->json(new SpaceResource($space), 201);
    }

    public function update(Request $request, string $id): SpaceResource
    {
        $space = Space::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'description' => 'sometimes|string|max:1000',
        ]);

        $space->update($validated);

        return new SpaceResource($space->fresh());
    }

    public function destroy(string $id): JsonResponse
    {
        $space = Space::query()
            ->where('user_id', auth()->id() ?? 'demo-user')
            ->findOrFail($id);

        $space->delete();

        return response()->json(['message' => 'Space deleted'], 200);
    }
}
