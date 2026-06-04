<?php

namespace App\Events;

use App\Models\Card;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Fired when a card leaves `processing` for a terminal status (`complete` or
 * `incomplete`). It is a plain in-process domain event — the realtime transport
 * to the browser is now Server-Sent Events (see CardStreamController), which
 * superseded the Reverb `ShouldBroadcast` path whose queued broadcast never
 * shipped. Retained so server-side listeners can still react to graduation.
 */
class CardGraduated
{
    use Dispatchable, SerializesModels;

    public function __construct(public Card $card)
    {
    }
}
