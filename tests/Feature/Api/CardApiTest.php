<?php

use App\Models\Card;
use App\Models\User;
use App\Services\SearchService;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = User::factory()->create();
    Sanctum::actingAs($this->user);
});

it('lists cards', function () {
    Card::factory()->count(3)->for($this->user)->create();

    $response = $this->getJson('/api/cards');

    $response->assertStatus(200);
    $response->assertJsonCount(3, 'data');
});

it('shows a single card', function () {
    $card = Card::factory()->for($this->user)->create();

    $response = $this->getJson("/api/cards/{$card->id}");

    $response->assertStatus(200);
    $response->assertJsonPath('data.id', $card->id);
});

it('creates a card', function () {
    \Illuminate\Support\Facades\Queue::fake();

    $response = $this->postJson('/api/cards', [
        'url' => 'https://example.com/article',
        'type' => 'website',
        'title' => 'Test Article',
    ]);

    $response->assertStatus(201);
    $response->assertJsonPath('type', 'website');
});

it('updates a card', function () {
    $card = Card::factory()->for($this->user)->create();

    $response = $this->putJson("/api/cards/{$card->id}", [
        'title' => 'Updated Title',
    ]);

    $response->assertStatus(200);
    $response->assertJsonPath('data.title', 'Updated Title');
});

it('soft-deletes a card', function () {
    $card = Card::factory()->for($this->user)->create();

    $response = $this->deleteJson("/api/cards/{$card->id}");

    $response->assertStatus(200);
    $this->assertNotNull($card->fresh()->deleted_at);
});

it('archives a card', function () {
    $card = Card::factory()->for($this->user)->create();

    $response = $this->postJson("/api/cards/{$card->id}/archive");

    $response->assertStatus(200);
    $this->assertNotNull($card->fresh()->archived_at);
});

it('unarchives a card', function () {
    $card = Card::factory()->for($this->user)->archived()->create();

    $response = $this->postJson("/api/cards/{$card->id}/unarchive");

    $response->assertStatus(200);
    $this->assertNull($card->fresh()->archived_at);
});

it('restores a trashed card', function () {
    $card = Card::factory()->for($this->user)->trashed()->create();

    $response = $this->postJson("/api/cards/{$card->id}/restore");

    $response->assertStatus(200);
    $this->assertNull($card->fresh()->deleted_at);
});

it('force-deletes a card', function () {
    $card = Card::factory()->for($this->user)->create();

    $response = $this->deleteJson("/api/cards/{$card->id}/force");

    $response->assertStatus(200);
    $this->assertNull(Card::find($card->id));
});

it('lists archived cards', function () {
    Card::factory()->for($this->user)->archived()->create();

    $response = $this->getJson('/api/cards/archived');

    $response->assertStatus(200);
    $response->assertJsonCount(1, 'data');
});

it('lists trashed cards', function () {
    Card::factory()->for($this->user)->trashed()->create();

    $response = $this->getJson('/api/cards/trashed');

    $response->assertStatus(200);
    $response->assertJsonCount(1, 'data');
});

it('searches cards via API', function () {
    $mock = $this->mock(SearchService::class);
    $mock->shouldReceive('search')
        ->with('test', null, null, 24)
        ->andReturn(['cards' => collect(), 'total' => 0, 'mode' => 'search']);

    $this->getJson('/api/cards/search?q=test')->assertStatus(200);
});

it('scopes cards to the authenticated user', function () {
    $otherUser = User::factory()->create();
    Card::factory()->for($otherUser)->create();
    $myCard = Card::factory()->for($this->user)->create();

    $response = $this->getJson('/api/cards');

    $response->assertJsonCount(1, 'data');
    $response->assertJsonPath('data.0.id', $myCard->id);
});

it('returns similar cards', function () {
    $card = Card::factory()->for($this->user)->create();

    $response = $this->getJson("/api/cards/{$card->id}/similar");

    $response->assertStatus(200);
    $response->assertJsonStructure(['data']);
});

it('requires auth', function () {
    $this->app->get('auth')->forgetGuards();

    $this->getJson('/api/cards')->assertStatus(401);
});
