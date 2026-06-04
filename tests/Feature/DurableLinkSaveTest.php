<?php

use App\Actions\SaveCardAction;
use App\Events\CardGraduated;
use App\Jobs\EnrichCardJob;
use App\Models\Card;
use App\Models\User;
use App\Services\ScraperService;
use App\Support\UrlNormalizer;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;

beforeEach(function () {
    $this->user = User::factory()->create();
});

it('acknowledges a save without scraping in the request', function () {
    Queue::fake();
    // The store path must perform no blocking network I/O: scraping moved to the job.
    $this->mock(ScraperService::class, fn ($m) => $m->shouldNotReceive('scrape'));

    $card = app(SaveCardAction::class)->execute($this->user->id, 'https://example.com/article');

    expect($card->status)->toBe('processing');
    Queue::assertPushed(EnrichCardJob::class);
});

it('converges repeat saves of the same url to one card', function () {
    Queue::fake();

    $first = app(SaveCardAction::class)->execute($this->user->id, 'https://example.com/post');
    // Trailing slash + tracking param must normalize to the same key.
    $again = app(SaveCardAction::class)->execute($this->user->id, 'https://example.com/post/?utm_source=twitter');

    expect($again->id)->toBe($first->id);
    expect(Card::where('user_id', $this->user->id)->count())->toBe(1);
});

it('keeps genuinely distinct urls as distinct cards', function () {
    Queue::fake();

    app(SaveCardAction::class)->execute($this->user->id, 'https://example.com/a');
    app(SaveCardAction::class)->execute($this->user->id, 'https://example.com/b');

    expect(Card::where('user_id', $this->user->id)->count())->toBe(2);
});

it('scopes idempotency per user', function () {
    Queue::fake();
    $other = User::factory()->create();

    app(SaveCardAction::class)->execute($this->user->id, 'https://example.com/shared');
    app(SaveCardAction::class)->execute($other->id, 'https://example.com/shared');

    // Same URL, different users → two cards.
    expect(Card::count())->toBe(2);
});

it('broadcasts a graduation when a card leaves processing', function () {
    $captured = [];
    Event::listen(CardGraduated::class, function (CardGraduated $e) use (&$captured) {
        $captured[] = $e->card->id;
    });

    $card = Card::factory()->for($this->user)->create([
        'type' => 'website',
        'status' => 'processing',
    ]);

    $card->update(['status' => 'complete']);

    expect($captured)->toContain($card->id);
});

it('does not broadcast on a non-graduating update', function () {
    $fired = 0;
    Event::listen(CardGraduated::class, function () use (&$fired) {
        $fired++;
    });

    $card = Card::factory()->for($this->user)->create([
        'type' => 'website',
        'status' => 'processing',
    ]);

    // Metadata change while still processing must not graduate.
    $card->update(['title' => 'A better title']);

    expect($fired)->toBe(0);
});

it('settles a permanently-failed card out of processing', function () {
    // A job that exhausts its retries must never leave a card wedged in
    // 'processing' — failed() settles it at its true completeness so the
    // feed and the autocomplete sweep can reason about it again.
    $card = Card::factory()->for($this->user)->create([
        'type' => 'website',
        'title' => null,
        'image_url' => null,
        'status' => 'processing',
    ]);

    (new EnrichCardJob($card->id))->failed(new RuntimeException('scrape gave up'));

    $card->refresh();
    expect($card->status)->toBe('incomplete');
    expect($card->metadata['processing'] ?? null)->toBeFalse();
    expect($card->metadata['enrichment_error'] ?? null)->toBe('scrape gave up');
});

it('normalizes urls to a stable canonical key', function () {
    $a = UrlNormalizer::normalize('https://www.Example.com/Path/?utm_medium=x&b=2&a=1#frag');
    $b = UrlNormalizer::normalize('https://example.com/Path?a=1&b=2');

    expect($a)->toBe($b);
});
