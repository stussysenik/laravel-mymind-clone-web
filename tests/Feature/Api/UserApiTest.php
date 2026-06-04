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
        'graphViewMode' => 'list',
        'graphDimension' => '3d',
    ]);

    $response->assertStatus(200);

    $prefs = UserPreferences::find($this->user->id);
    expect($prefs->theme)->toBe('dark');
    expect($prefs->graph_renderer)->toBe('three');
    expect($prefs->graph_view_mode)->toBe('list');
    expect($prefs->graph_dimension)->toBe('3d');
});

it('updates the feed layout mode preference', function () {
    UserPreferences::factory()->for($this->user)->create();

    $response = $this->patchJson('/api/user/preferences', [
        'feedLayoutMode' => 'editorial',
    ]);

    $response->assertStatus(200);
    expect(UserPreferences::find($this->user->id)->feed_layout_mode)->toBe('editorial');
});

it('rejects an unknown feed layout mode', function () {
    UserPreferences::factory()->for($this->user)->create();

    $this->patchJson('/api/user/preferences', [
        'feedLayoutMode' => 'spreadsheet',
    ])->assertStatus(422);
});

it('requires auth for user endpoints', function () {
    $this->app->get('auth')->forgetGuards();
    $this->getJson('/api/user')->assertStatus(401);
    $this->patchJson('/api/user/preferences', [])->assertStatus(401);
});
