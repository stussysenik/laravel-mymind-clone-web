<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;

class ScreenshotService
{
    public function capture(string $url, string $cardId): ?string
    {
        $path = $this->getBrowserPath();
        if (! $path) {
            return $this->captureFallback($url, $cardId);
        }

        $outputPath = storage_path("app/screenshots/{$cardId}.png");

        $process = new Process([
            $path,
            '--screenshot='.$outputPath,
            '--headless=new',
            '--no-sandbox',
            '--disable-gpu',
            '--disable-dev-shm-usage',
            '--window-size=1280,800',
            $url,
        ]);

        $process->setTimeout(30);
        $process->run();

        if ($process->isSuccessful() && file_exists($outputPath)) {
            $stored = Storage::disk('public')->put(
                "screenshots/{$cardId}.png",
                file_get_contents($outputPath)
            );

            @unlink($outputPath);

            if ($stored) {
                return Storage::url("screenshots/{$cardId}.png");
            }
        }

        return $this->captureFallback($url, $cardId);
    }

    private function getBrowserPath(): ?string
    {
        $paths = [
            env('CHROME_PATH'),
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
            '/usr/bin/google-chrome',
            '/usr/bin/chromium-browser',
            '/usr/bin/chromium',
            '/snap/bin/chromium',
            'C:\Program Files\Google\Chrome\Application\chrome.exe',
        ];

        foreach ($paths as $path) {
            if ($path && file_exists($path)) {
                return $path;
            }
        }

        return null;
    }

    private function captureFallback(string $url, string $cardId): ?string
    {
        $service = app(PythonBridge::class);
        if (! $service->isAvailable()) {
            return null;
        }

        $result = $service->run('capture_screenshot.py', [$url, $cardId]);
        if ($result['success'] && isset($result['data']['path'])) {
            return $result['data']['path'];
        }

        return null;
    }
}
