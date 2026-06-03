<?php

namespace App\Providers;

use App\Contracts\AIProvider;
use App\Services\AI\ProviderRouter;
use App\Services\AI\Providers\GeminiProvider;
use App\Services\AI\Providers\NimProvider;
use App\Services\AI\Providers\ZhipuProvider;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(ProviderRouter::class, function () {
            $router = new ProviderRouter;
            $router->register(new NimProvider);
            $router->register(new ZhipuProvider);
            $router->register(new GeminiProvider);
            return $router;
        });
    }

    public function boot(): void
    {
        if ($this->app->isProduction()) {
            URL::forceScheme('https');
        }

        Vite::prefetch(concurrency: 3);
    }
}
