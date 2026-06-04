<?php

return [
    /*
    | Hard ceiling on how long a single SSE connection is held open before the
    | server closes it and the browser's EventSource auto-reconnects. Bounds the
    | php-fpm/served-worker occupancy noted in the design.
    */
    'max_lifetime' => (int) env('SSE_MAX_LIFETIME', 300),

    /*
    | Close the stream after this many seconds with nothing in flight (no card
    | processing, none tracked). EventSource reconnects cheaply and re-syncs the
    | current authoritative state, so an idle tab doesn't pin a worker.
    */
    'idle_timeout' => (int) env('SSE_IDLE_TIMEOUT', 25),

    /*
    | Seconds between DB polls inside the held connection. Fractional allowed.
    */
    'poll_interval' => (float) env('SSE_POLL_INTERVAL', 1.5),

    /*
    | On (re)connect, replay terminal transitions that landed within this window
    | so a client that dropped mid-enrichment still receives the graduation it
    | missed (honors Last-Event-ID intent without per-event storage).
    */
    'replay_window' => (int) env('SSE_REPLAY_WINDOW', 120),
];
