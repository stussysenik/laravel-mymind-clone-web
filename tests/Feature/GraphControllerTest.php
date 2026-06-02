<?php

use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

it('renders the graph page', function () {
    $response = $this->get('/graph');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Graph'));
});

it('requires auth for graph page', function () {
    $this->app->get('auth')->forgetGuards();

    $this->get('/graph')->assertRedirect('/login');
});
