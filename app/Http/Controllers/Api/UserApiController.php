<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserPreferences;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserApiController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'preferences' => UserPreferences::query()->where('user_id', $user->id)->first(),
        ]);
    }

    public function updatePreferences(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'graphViewMode' => 'sometimes|in:graph,list',
            'graphDimension' => 'sometimes|in:2d,3d',
            'graphRenderer' => 'sometimes|in:canvas,webgl,three',
            'theme' => 'sometimes|string|max:50',
        ]);

        UserPreferences::updateOrCreate(
            ['user_id' => $user->id],
            $validated
        );

        return response()->json(['message' => 'Preferences updated']);
    }
}
