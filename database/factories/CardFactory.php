<?php

namespace Database\Factories;

use App\Models\Card;
use Illuminate\Database\Eloquent\Factories\Factory;

class CardFactory extends Factory
{
    protected $model = Card::class;

    public function definition(): array
    {
        return [
            'type' => fake()->randomElement(['website', 'article', 'video', 'image', 'note']),
            'title' => fake()->sentence(),
            'content' => fake()->paragraphs(3, true),
            'url' => fake()->url(),
            'image_url' => fake()->imageUrl(),
            'metadata' => ['source' => 'factory'],
            'tags' => fake()->randomElements(['design', 'code', 'ai', 'art', 'music', 'video', 'reading'], rand(1, 4)),
        ];
    }

    public function archived(): static
    {
        return $this->state(fn (array $attrs) => [
            'archived_at' => now()->subDays(rand(1, 30)),
        ]);
    }

    public function trashed(): static
    {
        return $this->state(fn (array $attrs) => [
            'deleted_at' => now()->subDays(rand(1, 30)),
        ]);
    }
}
