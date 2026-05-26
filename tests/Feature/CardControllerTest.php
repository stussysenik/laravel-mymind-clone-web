<?php

use App\Models\Card;
use App\Models\User;
use App\Services\SearchService;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

it('renders the feed index', function () {
    Card::factory()->count(3)->for($this->user)->create();

    $response = $this->get('/feed');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Feed/Index'));
});

it('renders the archive page', function () {
    Card::factory()->count(2)->for($this->user)->archived()->create();
    Card::factory()->for($this->user)->create();

    $response = $this->get('/archive');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Archive'));
});

it('renders the trash page', function () {
    Card::factory()->count(2)->for($this->user)->trashed()->create();

    $response = $this->get('/trash');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Trash'));
});

it('renders the serendipity page', function () {
    Card::factory()->count(5)->for($this->user)->create();

    $response = $this->get('/serendipity');

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page->component('Serendipity'));
});

it('searches cards via query', function () {
    $mock = $this->mock(SearchService::class);
    $mock->shouldReceive('search')
        ->with('test query', null, null)
        ->andReturn(['cards' => collect(), 'total' => 0, 'mode' => 'search']);

    $response = $this->get('/search?q=test+query');

    $response->assertStatus(200);
});

it('filters feed by type', function () {
    $mock = $this->mock(SearchService::class);
    $mock->shouldReceive('search')
        ->with('', 'video', null)
        ->andReturn(['cards' => collect(), 'total' => 0, 'mode' => 'browse']);

    $this->get('/feed?type=video')->assertStatus(200);
});

it('filters feed by tag', function () {
    $mock = $this->mock(SearchService::class);
    $mock->shouldReceive('search')
        ->with('', null, 'design')
        ->andReturn(['cards' => collect(), 'total' => 0, 'mode' => 'browse']);

    $this->get('/feed?tag=design')->assertStatus(200);
});
