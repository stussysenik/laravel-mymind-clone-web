<?php

use App\Models\Card;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create();

    // Keep the held connection short and brisk so the test doesn't hang.
    config([
        'sse.max_lifetime' => 1,
        'sse.idle_timeout' => 0,
        'sse.poll_interval' => 0.1,
        'sse.replay_window' => 120,
    ]);
});

it('streams an authenticated owner an event-stream of their in-flight card', function () {
    $card = Card::factory()->for($this->user)->create([
        'type' => 'website',
        'status' => 'processing',
        'metadata' => ['enrichment_stage' => 'scraping'],
    ]);

    $response = $this->actingAs($this->user)->get('/cards/stream');

    $response->assertOk();
    expect($response->headers->get('Content-Type'))->toContain('text/event-stream');

    $body = $response->streamedContent();
    expect($body)->toContain('event: card.progress');
    expect($body)->toContain($card->id);
    expect($body)->toContain('"stage":"scraping"');
});

it('rejects an unauthenticated request', function () {
    $this->get('/cards/stream')->assertRedirect();
});

it('never leaks another user\'s card transitions', function () {
    $other = User::factory()->create();
    $foreign = Card::factory()->for($other)->create([
        'type' => 'website',
        'status' => 'processing',
        'metadata' => ['enrichment_stage' => 'analyzing'],
    ]);

    $body = $this->actingAs($this->user)->get('/cards/stream')->streamedContent();

    expect($body)->not->toContain($foreign->id);
});

it('replays a recent terminal transition on connect (missed graduation)', function () {
    // Card graduated to complete moments ago — a reconnecting client must still
    // receive the terminal event it missed while disconnected.
    $card = Card::factory()->for($this->user)->create([
        'type' => 'website',
        'status' => 'complete',
        'metadata' => ['enrichment_stage' => 'complete'],
    ]);

    $body = $this->actingAs($this->user)->get('/cards/stream')->streamedContent();

    expect($body)->toContain($card->id);
    expect($body)->toContain('"stage":"complete"');
});

it('emits a failed terminal stage for an errored card', function () {
    $card = Card::factory()->for($this->user)->create([
        'type' => 'website',
        'status' => 'incomplete',
        'metadata' => ['enrichment_error' => 'scrape gave up'],
    ]);

    $body = $this->actingAs($this->user)->get('/cards/stream')->streamedContent();

    expect($body)->toContain($card->id);
    expect($body)->toContain('"stage":"failed"');
});
