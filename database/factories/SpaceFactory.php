<?php

namespace Database\Factories;

use App\Models\Space;
use Illuminate\Database\Eloquent\Factories\Factory;

class SpaceFactory extends Factory
{
    protected $model = Space::class;

    public function definition(): array
    {
        return [
            'name' => fake()->unique()->words(rand(1, 3), true),
            'query' => fake()->word(),
            'is_smart' => true,
        ];
    }

    public function static(): static
    {
        return $this->state(fn (array $attrs) => [
            'query' => null,
            'is_smart' => false,
        ]);
    }
}
