<?php

use App\Models\User;
use App\Models\UserPreferences;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = User::factory()->create();
    Sanctum::actingAs($this->user);
});

it('returns the authenticated user', function () {
    $response = $this->getJson('/api/user');

    $response->assertStatus(200);
    $response->assertJsonPath('id', $this->user->id);
    $response->assertJsonPath('email', $this->user->email);
});

it('updates user preferences', function () {
    UserPreferences::factory()->for($this->user)->create();

    $response = $this->patchJson('/api/user/preferences', [
        'theme' => 'dark',
        'graphRenderer' => 'three',
    ]);

    $response->assertStatus(200);
});

it('requires auth for user endpoints', function () {
    $this->app->get('auth')->forgetGuards();
    $this->getJson('/api/user')->assertStatus(401);
    $this->patchJson('/api/user/preferences', [])->assertStatus(401);
});
