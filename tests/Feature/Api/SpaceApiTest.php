<?php

use App\Models\Space;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = User::factory()->create();
    Sanctum::actingAs($this->user);
});

it('lists spaces', function () {
    Space::factory()->count(2)->for($this->user)->create();

    $response = $this->getJson('/api/spaces');

    $response->assertStatus(200);
    $response->assertJsonCount(2, 'data');
});

it('shows a single space', function () {
    $space = Space::factory()->for($this->user)->create();

    $response = $this->getJson("/api/spaces/{$space->id}");

    $response->assertStatus(200);
    $response->assertJsonPath('data.id', $space->id);
});

it('creates a space', function () {
    $response = $this->postJson('/api/spaces', [
        'name' => 'My Collection',
        'description' => 'A collection of interesting reads',
    ]);

    $response->assertStatus(201);
    $response->assertJsonPath('name', 'My Collection');
});

it('updates a space', function () {
    $space = Space::factory()->for($this->user)->create();

    $response = $this->putJson("/api/spaces/{$space->id}", [
        'name' => 'Renamed Space',
    ]);

    $response->assertStatus(200);
    $response->assertJsonPath('data.name', 'Renamed Space');
});

it('deletes a space', function () {
    $space = Space::factory()->for($this->user)->create();

    $response = $this->deleteJson("/api/spaces/{$space->id}");

    $response->assertStatus(200);
    $this->assertNull(Space::find($space->id));
});

it('scopes spaces to the authenticated user', function () {
    Space::factory()->for(User::factory()->create())->create();
    $mySpace = Space::factory()->for($this->user)->create();

    $response = $this->getJson('/api/spaces');

    $response->assertJsonCount(1, 'data');
    $response->assertJsonPath('data.0.id', $mySpace->id);
});

it('requires auth for space endpoints', function () {
    $this->app->get('auth')->forgetGuards();
    $this->getJson('/api/spaces')->assertStatus(401);
});
