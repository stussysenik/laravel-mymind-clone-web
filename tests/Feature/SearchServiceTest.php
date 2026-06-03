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

it('accepts a URL as a search query without crashing', function () {
    // Regression: pasting an Instagram URL into the feed search built an invalid
    // to_tsquery on Postgres (SQLSTATE 42601), failing the /feed request. Search
    // must accept arbitrary user input — URLs and special chars included.
    Card::factory()->for($this->user)->create(['title' => 'A saved post']);

    $result = app(SearchService::class)->search('https://www.instagram.com/p/DYeglm7gbT-/');

    expect($result['mode'])->toBe('search');
    expect($result['cards'])->toHaveCount(0);
});

it('handles tsquery operator characters in the query on postgres', function () {
    if (\Illuminate\Support\Facades\DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Full-text query path is Postgres-only.');
    }

    Card::factory()->for($this->user)->create(['title' => 'A saved post']);

    foreach (['cat & dog | !bird', '(unbalanced', 'trailing space ', 'a:b/c'] as $q) {
        $result = app(SearchService::class)->search($q);
        expect($result['mode'])->toBe('search');
    }
});

it('returns empty similar cards when card has no embedding', function () {
    $card = Card::factory()->for($this->user)->create();

    $result = app(SearchService::class)->similarCards($card->id);

    expect($result)->toBe([]);
});
