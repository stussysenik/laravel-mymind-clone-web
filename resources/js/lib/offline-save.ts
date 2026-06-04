// Registers the offline-save service worker and bridges its replays back into
// the app. The SW owns the IndexedDB queue and the network retry; this module
// only (1) installs it, (2) nudges it to flush when the device comes back —
// the iOS/Safari fallback, since Safari has no Background Sync — and (3) turns a
// replayed save into the same `card-saved` event the live save path emits, so
// the feed inserts it with no special-casing.

interface SyncedCard {
    id: string;
    [key: string]: unknown;
}

export function registerOfflineSave(): void {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
            /* SW is an enhancement; a failure must never block the app. */
        });
    });

    // A card the SW replayed while we were away — surface it like a fresh save.
    navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type !== 'card-synced') return;
        const card = event.data.card as SyncedCard | undefined;
        if (!card?.id) return;
        window.dispatchEvent(new CustomEvent('card-saved', { detail: card }));
    });

    // Background Sync covers Chrome/Android. Everywhere else (notably iOS), poke
    // the SW to drain its queue whenever connectivity or focus returns.
    const flush = () => navigator.serviceWorker.controller?.postMessage({ type: 'flush-saves' });
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') flush();
    });
}
