<?php

use App\Http\Controllers\CardController;
use App\Http\Controllers\CardStreamController;
use App\Http\Controllers\GraphController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\SpaceController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    if (auth()->check()) {
        return to_route('feed');
    }
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/feed', [CardController::class, 'index'])->name('feed');
    // SSE: live enrichment-stage stream for the authenticated owner's cards.
    Route::get('/cards/stream', [CardStreamController::class, 'stream'])->name('cards.stream');
    Route::redirect('/dashboard', '/feed')->name('dashboard');
    Route::get('/search', [CardController::class, 'search'])->name('search');
    Route::get('/card/{id}/similar', [CardController::class, 'similar'])->name('card.similar');
    Route::get('/spaces', [SpaceController::class, 'index'])->name('spaces');
    Route::get('/spaces/{space}', [SpaceController::class, 'show'])->name('spaces.show');
    Route::get('/archive', [CardController::class, 'archive'])->name('archive');
    Route::get('/trash', [CardController::class, 'trash'])->name('trash');
    Route::get('/serendipity', [CardController::class, 'serendipity'])->name('serendipity');
    Route::get('/graph', [GraphController::class, 'index'])->name('graph');
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings');
    Route::redirect('/editor', '/feed'); // Editor functionality handled by FAB AddModal in layout

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
