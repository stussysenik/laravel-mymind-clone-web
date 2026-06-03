<?php

namespace App\Services\AI;

use App\Contracts\AIProvider;
use Illuminate\Support\Facades\Log;

class ProviderRouter
{
    private array $providers = [];

    public function register(AIProvider $provider): void
    {
        $this->providers[$provider->name()] = $provider;
    }

    public function classify(array $input): array
    {
        $chain = config('ai.fallback_chain.classify', []);

        foreach ($chain as $driver) {
            $provider = $this->resolve($driver);
            if (! $provider || ! $provider->isAvailable()) {
                continue;
            }

            Log::debug("AI classify via {$provider->name()}", ['driver' => $driver]);

            $result = $provider->classify($input);

            if ($this->isValidClassification($result)) {
                return $result;
            }

            Log::warning("AI classify via {$provider->name()} returned invalid result, falling back");
        }

        return $this->emptyClassification();
    }

    public function embed(string $text): ?array
    {
        $chain = config('ai.fallback_chain.embed', []);

        foreach ($chain as $driver) {
            $provider = $this->resolve($driver);
            if (! $provider || ! $provider->isAvailable()) {
                continue;
            }

            Log::debug("AI embed via {$provider->name()}", ['driver' => $driver]);

            $result = $provider->embed($text);

            if ($result !== null && count($result) > 0) {
                return $result;
            }

            Log::warning("AI embed via {$provider->name()} returned empty, falling back");
        }

        return null;
    }

    public function hasClassificationProvider(): bool
    {
        foreach (config('ai.fallback_chain.classify', []) as $driver) {
            if ($this->resolve($driver)?->isAvailable()) {
                return true;
            }
        }
        return false;
    }

    private function resolve(string $driver): ?AIProvider
    {
        return $this->providers[$driver] ?? null;
    }

    private function isValidClassification(array $result): bool
    {
        return ($result['tags'] ?? []) !== [] || ($result['title'] ?? null) !== null;
    }

    private function emptyClassification(): array
    {
        return [
            'type' => 'link',
            'title' => null,
            'summary' => null,
            'tags' => [],
            'title_confidence' => 0.1,
            'description_confidence' => null,
            'tag_confidence' => 0.2,
        ];
    }
}
