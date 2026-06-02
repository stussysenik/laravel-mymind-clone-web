<?php

use App\Models\User;
use App\Models\UserPreferences;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

it('renders the settings page', function () {
    UserPreferences::factory()->for($this->user)->create();

    $response = $this->get('/settings');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Settings'));
});

it('requires auth for settings page', function () {
    $this->app->get('auth')->forgetGuards();

    $this->get('/settings')->assertRedirect('/login');
});
