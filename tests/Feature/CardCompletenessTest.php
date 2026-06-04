<?php

use App\Actions\SaveCardAction;
use App\Jobs\EnrichCardJob;
use App\Models\Card;
use App\Models\User;
use App\Services\ClassificationService;
use App\Services\EnrichmentService;
use App\Services\ScraperService;
use App\Services\SearchService;
use Illuminate\Support\Facades\Queue;

beforeEach(function () {
    $this->user = User::factory()->create(['id' => 'test-user-id']);
    $this->actingAs($this->user);
});

describe('completeness is a pure function of metadata', function () {
    it('marks a non-note card complete only with both title and image', function () {
        expect(Card::determineStatus(['type' => 'website', 'title' => 'A', 'image_url' => 'http://i']))->toBe('complete');
        expect(Card::determineStatus(['type' => 'website', 'title' => 'A', 'image_url' => null]))->toBe('incomplete');
        expect(Card::determineStatus(['type' => 'website', 'title' => '', 'image_url' => 'http://i']))->toBe('incomplete');
    });

    it('marks a note complete with only text', function () {
        expect(Card::determineStatus(['type' => 'note', 'content' => 'hello']))->toBe('complete');
        expect(Card::determineStatus(['type' => 'note', 'title' => '', 'content' => '']))->toBe('incomplete');
    });
});

describe('SaveCardAction never silently loses a card', function () {
    it('does not archive a card whose scrape returns no metadata (the are.na case)', function () {
        Queue::fake();
        $this->mock(ScraperService::class, fn ($m) => $m->shouldReceive('scrape')->andReturn(null));

        $card = app(SaveCardAction::class)->execute('test-user-id', 'https://www.are.na/block/123');

        expect($card->archived_at)->toBeNull()
            ->and($card->status)->toBe('processing');
        Queue::assertPushed(EnrichCardJob::class);
    });

    it('defers completeness to enrichment — the save never scrapes in-request', function () {
        Queue::fake();
        // The save path must not touch the network: scraping moved into EnrichCardJob,
        // so completeness is determined when the job runs, not at save time.
        $this->mock(ScraperService::class, fn ($m) => $m->shouldNotReceive('scrape'));

        $card = app(SaveCardAction::class)->execute('test-user-id', 'https://example.com/post');

        expect($card->status)->toBe('processing')
            ->and($card->title)->toBe('')
            ->and($card->image_url)->toBeNull()
            ->and($card->archived_at)->toBeNull();
        Queue::assertPushed(EnrichCardJob::class);
    });
});

describe('the feed is protected; incomplete cards live in the ledger', function () {
    it('excludes incomplete cards from the default feed', function () {
        Card::factory()->for($this->user)->create(['status' => 'complete', 'title' => 'Shown', 'type' => 'website']);
        Card::factory()->for($this->user)->create(['status' => 'incomplete', 'title' => 'Hidden', 'type' => 'website', 'image_url' => null]);

        $result = app(SearchService::class)->search('');

        expect($result['cards'])->toHaveCount(1)
            ->and($result['cards']->first()->title)->toBe('Shown');
    });

    it('includes incomplete cards when the ledger toggle opts in', function () {
        Card::factory()->for($this->user)->create(['status' => 'complete', 'type' => 'website']);
        Card::factory()->for($this->user)->create(['status' => 'incomplete', 'type' => 'website', 'image_url' => null]);

        $result = app(SearchService::class)->search('', null, null, 24, true);

        expect($result['cards'])->toHaveCount(2);
    });
});

describe('enrichment graduates and the sweep heals', function () {
    it('graduates an incomplete card to complete once metadata arrives', function () {
        Queue::fake();
        $this->mock(ClassificationService::class, fn ($m) => $m->shouldReceive('classify')->andReturn(null));
        $this->mock(ScraperService::class, fn ($m) => $m->shouldReceive('scrape')->andReturn([
            'title' => 'Recovered Title', 'image_url' => 'https://img/y.jpg', 'description' => 'd',
        ]));

        $card = Card::factory()->for($this->user)->create([
            'status' => 'incomplete', 'type' => 'website', 'title' => '', 'image_url' => null,
            'metadata' => ['preview_source' => 'none'],
        ]);

        app(EnrichmentService::class)->process($card);

        expect($card->fresh()->status)->toBe('complete');
    });

    it('cards:autocomplete re-dispatches only incomplete cards', function () {
        Queue::fake();
        Card::factory()->for($this->user)->create(['status' => 'incomplete', 'type' => 'website', 'url' => 'https://x.com', 'image_url' => null]);
        Card::factory()->for($this->user)->create(['status' => 'complete', 'type' => 'website']);

        $this->artisan('cards:autocomplete')->assertSuccessful();

        Queue::assertPushed(EnrichCardJob::class, 1);
    });
});
