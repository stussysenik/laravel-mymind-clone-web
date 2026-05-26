<?php

use App\Models\Card;
use App\Models\User;
use App\Services\EmbeddingService;
use App\Services\SearchService;

beforeEach(function () {
    $this->user = User::factory()->create(['id' => 'test-user-id']);
    $this->actingAs($this->user);
});

it('returns cards matching full-text query', function () {
    Card::factory()->for($this->user)->create(['title' => 'Machine Learning Guide']);
    Card::factory()->for($this->user)->create(['title' => 'Cooking Recipes']);

    $result = app(SearchService::class)->search('Machine');

    expect($result['cards'])->toHaveCount(1);
    expect($result['mode'])->toBe('search');
});

it('filters by type', function () {
    Card::factory()->for($this->user)->create(['type' => 'video', 'title' => 'Video Title']);

    $result = app(SearchService::class)->search('', 'video');

    expect($result['cards'])->toHaveCount(1);
});

it('returns all cards in browse mode', function () {
    Card::factory()->count(3)->for($this->user)->create();

    $result = app(SearchService::class)->search('');

    expect($result['cards'])->toHaveCount(3);
    expect($result['mode'])->toBe('browse');
});

it('excludes deleted cards', function () {
    Card::factory()->for($this->user)->create(['title' => 'Visible']);
    Card::factory()->for($this->user)->trashed()->create(['title' => 'Hidden']);

    $result = app(SearchService::class)->search('');

    expect($result['cards'])->toHaveCount(1);
});

it('returns empty results for non-matching query', function () {
    Card::factory()->for($this->user)->create(['title' => 'Some Title']);

    $result = app(SearchService::class)->search('xyznonexistent');

    expect($result['cards'])->toHaveCount(0);
});

it('returns empty similar cards when card has no embedding', function () {
    $card = Card::factory()->for($this->user)->create();

    $result = app(SearchService::class)->similarCards($card->id);

    expect($result)->toBe([]);
});
