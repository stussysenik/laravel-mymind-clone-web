<?php

use App\Http\Controllers\Api\CardApiController;
use App\Http\Controllers\Api\GraphApiController;
use App\Http\Controllers\Api\SpaceApiController;
use App\Http\Controllers\Api\UserApiController;
use Illuminate\Support\Facades\Route;

Route::middleware(['web', 'auth'])->group(function () {
    // User
    Route::get('/user', [UserApiController::class, 'me']);
    Route::patch('/user/preferences', [UserApiController::class, 'updatePreferences']);

    // Cards
    Route::get('/cards', [CardApiController::class, 'index']);
    Route::get('/cards/search', [CardApiController::class, 'search']);
    Route::post('/cards', [CardApiController::class, 'store']);
    Route::get('/cards/archived', [CardApiController::class, 'archived']);
    Route::get('/cards/trashed', [CardApiController::class, 'trashed']);
    Route::get('/cards/{id}', [CardApiController::class, 'show']);
    Route::put('/cards/{id}', [CardApiController::class, 'update']);
    Route::delete('/cards/{id}', [CardApiController::class, 'destroy']);
    Route::delete('/cards/{id}/force', [CardApiController::class, 'forceDelete']);
    Route::post('/cards/{id}/archive', [CardApiController::class, 'archive']);
    Route::post('/cards/{id}/unarchive', [CardApiController::class, 'unarchive']);
    Route::post('/cards/{id}/restore', [CardApiController::class, 'restore']);
    Route::get('/cards/{id}/similar', [CardApiController::class, 'similar']);

    // Graph
    Route::get('/graph/nodes', [GraphApiController::class, 'nodes']);
    Route::get('/graph/stats', [GraphApiController::class, 'stats']);
    Route::get('/graph/serendipity', [GraphApiController::class, 'serendipity']);

    // Spaces
    Route::get('/spaces', [SpaceApiController::class, 'index']);
    Route::post('/spaces', [SpaceApiController::class, 'store']);
    Route::get('/spaces/{id}', [SpaceApiController::class, 'show']);
    Route::put('/spaces/{id}', [SpaceApiController::class, 'update']);
    Route::delete('/spaces/{id}', [SpaceApiController::class, 'destroy']);
});
