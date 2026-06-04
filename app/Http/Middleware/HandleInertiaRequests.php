<?php

namespace App\Http\Middleware;

use App\Models\UserPreferences;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
                'warning' => $request->session()->get('warning'),
                'info' => $request->session()->get('info'),
            ],
            'appConfig' => [
                'name' => config('app.name'),
                'env' => config('app.env'),
            ],
            // The active feed layout mode is a global user preference, so it
            // rides shared props rather than being threaded through every
            // page's controller. Defaults to the are.na 'gallery' north-star.
            'feedLayoutMode' => $request->user()
                ? (UserPreferences::query()->whereKey($request->user()->id)->value('feed_layout_mode') ?? 'gallery')
                : 'gallery',
        ];
    }
}
