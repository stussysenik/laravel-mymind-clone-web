<?php

use App\Models\Card;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = User::factory()->create();
    Sanctum::actingAs($this->user);
});

it('returns graph nodes', function () {
    Card::factory()->count(3)->for($this->user)->sequence(
        ['tags' => ['tag-a']],
        ['tags' => ['tag-b']],
        ['tags' => ['tag-c']],
    )->create();

    $response = $this->getJson('/api/graph/nodes');

    $response->assertStatus(200);
    $response->assertJsonCount(3, 'nodes');
    $response->assertJsonCount(0, 'edges');
});

it('returns graph stats', function () {
    Card::factory()->count(5)->for($this->user)->create([
        'type' => 'website',
    ]);
    Card::factory()->count(2)->for($this->user)->create([
        'type' => 'video',
    ]);

    $response = $this->getJson('/api/graph/stats');

    $response->assertStatus(200);
    $response->assertJsonStructure([
        'totalCards',
        'byType',
        'topTags',
    ]);
});

it('returns serendipity cards', function () {
    Card::factory()->count(5)->for($this->user)->create();

    $response = $this->getJson('/api/graph/serendipity');

    $response->assertStatus(200);
    $response->assertJsonStructure(['cards']);
});

it('excludes deleted cards from graph', function () {
    Card::factory()->for($this->user)->create();
    Card::factory()->for($this->user)->trashed()->create();

    $response = $this->getJson('/api/graph/nodes');

    $response->assertJsonCount(1, 'nodes');
});

it('requires auth for graph endpoints', function () {
    $this->app->get('auth')->forgetGuards();
    $this->getJson('/api/graph/nodes')->assertStatus(401);
    $this->getJson('/api/graph/stats')->assertStatus(401);
    $this->getJson('/api/graph/serendipity')->assertStatus(401);
});
