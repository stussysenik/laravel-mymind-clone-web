<?php

namespace App\Contracts;

interface AIProvider
{
    public function classify(array $input): array;

    public function embed(string $text): ?array;

    public function isAvailable(): bool;

    public function name(): string;
}
