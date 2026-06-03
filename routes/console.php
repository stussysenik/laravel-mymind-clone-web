<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Self-healing: retry incomplete / stuck-processing cards so they auto-complete.
// withoutOverlapping keeps a single sweep in flight (thread discipline).
// Requires the scheduler to be running in prod (`php artisan schedule:work`).
Schedule::command('cards:autocomplete')->everyFiveMinutes()->withoutOverlapping();
