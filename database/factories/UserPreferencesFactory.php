<?php

namespace Database\Factories;

use App\Models\UserPreferences;
use Illuminate\Database\Eloquent\Factories\Factory;

class UserPreferencesFactory extends Factory
{
    protected $model = UserPreferences::class;

    public function definition(): array
    {
        return [
            'graph_renderer' => fake()->randomElement(['canvas', 'webgl', 'three']),
            'graph_dimension' => fake()->randomElement(['2d', '3d']),
            'graph_view_mode' => fake()->randomElement(['graph', 'list']),
            'theme' => fake()->randomElement(['light', 'dark', 'system']),
        ];
    }
}
