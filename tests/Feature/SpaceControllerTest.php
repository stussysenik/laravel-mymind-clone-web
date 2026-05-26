<?php

use App\Models\Space;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

it('renders the spaces index', function () {
    Space::factory()->count(2)->for($this->user)->create();

    $response = $this->get('/spaces');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Spaces/Index'));
});

it('renders a single space page', function () {
    $space = Space::factory()->for($this->user)->create();

    $response = $this->get("/spaces/{$space->id}");

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Spaces/Show'));
});
