<?php

namespace App\Http\Controllers;

use App\Models\UserPreferences;
use Illuminate\Http\Request;
use Inertia\Inertia;

class SettingsController extends Controller
{
    public function index()
    {
        $userId = auth()->id() ?? 'demo-user';
        $preferences = UserPreferences::query()->find($userId);

        return Inertia::render('Settings', [
            'preferences' => $preferences,
        ]);
    }
}
