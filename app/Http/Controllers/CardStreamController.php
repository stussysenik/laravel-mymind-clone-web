<?php

namespace App\Http\Controllers;

use App\Models\Card;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Server-Sent Events transport for enrichment progress.
 *
 * Supersedes the Reverb websocket path (see openspec
 * stream-enrichment-progress-via-sse): an ordinary authenticated GET that holds
 * a `text/event-stream` and emits one event per card stage transition. It reads
 * the same `cards` rows the enrichment worker writes, so it needs no broker and
 * is immune to the cookie-header 413 that killed the WS handshake.
 *
 * Owner isolation is a plain `where user_id` — a user can only ever observe
 * their own cards' transitions.
 */
class CardStreamController extends Controller
{
    public function stream(Request $request): StreamedResponse
    {
        $userId = (string) $request->user()->id;

        $maxLifetime = (int) config('sse.max_lifetime', 300);
        $idleTimeout = (int) config('sse.idle_timeout', 25);
        $pollInterval = (float) config('sse.poll_interval', 1.5);
        $replayWindow = (int) config('sse.replay_window', 120);

        $response = new StreamedResponse(function () use ($userId, $maxLifetime, $idleTimeout, $pollInterval, $replayWindow) {
            @set_time_limit(0);
            ignore_user_abort(false);

            // Signature per card we've already emitted, so we only push on change.
            $seen = [];
            // Cards still in flight (emitted a non-terminal stage, awaiting terminal).
            $active = [];

            $start = time();
            $lastActivity = time();
            $first = true;

            while (true) {
                if (connection_aborted() || (time() - $start) >= $maxLifetime) {
                    break;
                }

                // First pass replays recent terminals (covers a reconnect that
                // missed a graduation); later passes only need live + tracked.
                $query = Card::query()
                    ->where('user_id', $userId)
                    ->whereNull('deleted_at');

                if ($first) {
                    $query->where(function ($q) use ($active, $replayWindow) {
                        $q->where('status', 'processing')
                            ->orWhere('updated_at', '>=', now()->subSeconds($replayWindow));
                    });
                } else {
                    $trackedIds = array_keys($active);
                    $query->where(function ($q) use ($trackedIds) {
                        $q->where('status', 'processing');
                        if (! empty($trackedIds)) {
                            $q->orWhereIn('id', $trackedIds);
                        }
                    });
                }

                $cards = $query->get(['id', 'status', 'metadata', 'updated_at']);

                foreach ($cards as $card) {
                    $stage = $this->deriveStage($card);
                    $signature = $stage.'|'.$card->status;

                    if (($seen[$card->id] ?? null) === $signature) {
                        if (! $this->isTerminal($stage)) {
                            $active[$card->id] = true;
                        }
                        continue;
                    }

                    $seen[$card->id] = $signature;
                    $lastActivity = time();

                    $this->emit($card->id.':'.$signature, 'card.progress', [
                        'cardId' => $card->id,
                        'stage' => $stage,
                        'status' => $card->status,
                        'updatedAt' => optional($card->updated_at)->toIso8601String(),
                    ]);

                    if ($this->isTerminal($stage)) {
                        unset($active[$card->id]);
                    } else {
                        $active[$card->id] = true;
                    }
                }

                // Idle close: nothing in flight and quiet long enough. The
                // browser's EventSource reconnects and re-syncs on its own.
                if (empty($active) && ! $first && (time() - $lastActivity) >= $idleTimeout) {
                    break;
                }
                $first = false;

                // Heartbeat keeps proxies from buffering/closing the stream.
                echo ": ping\n\n";
                $this->flush();

                if (connection_aborted()) {
                    break;
                }

                usleep((int) ($pollInterval * 1_000_000));
            }
        });

        $response->headers->set('Content-Type', 'text/event-stream');
        $response->headers->set('Cache-Control', 'no-cache, no-transform');
        $response->headers->set('Connection', 'keep-alive');
        // Disable nginx proxy buffering so events flush in real time.
        $response->headers->set('X-Accel-Buffering', 'no');

        return $response;
    }

    /**
     * Map a card's persisted state to the canonical stage vocabulary the client
     * consumes (queued → scraping → analyzing → embedding → complete | incomplete
     * | failed). `failed` is an `incomplete` card carrying an enrichment_error.
     */
    private function deriveStage(Card $card): string
    {
        $meta = $card->metadata ?? [];

        if ($card->status === 'complete') {
            return 'complete';
        }

        if ($card->status === 'incomplete') {
            return ! empty($meta['enrichment_error']) ? 'failed' : 'incomplete';
        }

        // processing
        return $meta['enrichment_stage'] ?? 'queued';
    }

    private function isTerminal(string $stage): bool
    {
        return in_array($stage, ['complete', 'incomplete', 'failed'], true);
    }

    /**
     * @param  array<string,mixed>  $data
     */
    private function emit(string $id, string $event, array $data): void
    {
        echo 'id: '.$id."\n";
        echo 'event: '.$event."\n";
        echo 'data: '.json_encode($data)."\n\n";
        $this->flush();
    }

    private function flush(): void
    {
        // The test harness captures streamed output via its own output buffer;
        // flushing it would tear that capture down and lose the events. Real
        // requests flush so the browser receives each event immediately.
        if (app()->runningUnitTests()) {
            return;
        }

        if (ob_get_level() > 0) {
            @ob_flush();
        }
        @flush();
    }
}
