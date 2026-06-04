// BYOA service worker — durable, offline-tolerant link saves.
//
// Only one job: when a `POST /api/cards` fails because the device is offline,
// stash the request in IndexedDB and replay it once connectivity returns. The
// server derives a deterministic idempotency key from the URL, so replaying the
// same save any number of times converges to exactly one card. Everything else
// passes straight through — this SW does not cache assets.

const DB_NAME = 'byoa-offline';
const STORE = 'pending-saves';
const SYNC_TAG = 'byoa-sync-saves';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// --- IndexedDB helpers (vanilla; the SW has no module bundler) -------------

function openDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE)) {
                req.result.createObjectStore(STORE, { keyPath: 'id' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function tx(db, mode) {
    return db.transaction(STORE, mode).objectStore(STORE);
}

async function queueSave(record) {
    const db = await openDb();
    await new Promise((resolve, reject) => {
        const req = tx(db, 'readwrite').add(record);
        req.onsuccess = resolve;
        req.onerror = () => reject(req.error);
    });
    db.close();
}

async function allSaves() {
    const db = await openDb();
    const records = await new Promise((resolve, reject) => {
        const req = tx(db, 'readonly').getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    db.close();
    return records;
}

async function removeSave(id) {
    const db = await openDb();
    await new Promise((resolve, reject) => {
        const req = tx(db, 'readwrite').delete(id);
        req.onsuccess = resolve;
        req.onerror = () => reject(req.error);
    });
    db.close();
}

// --- Intercept only the card-save POST -------------------------------------

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'POST') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin || url.pathname !== '/api/cards') return;

    event.respondWith(networkThenQueue(request));
});

async function networkThenQueue(request) {
    // Buffer the body up front: a request body can only be read once, and we
    // need it both for the live attempt and for the offline fallback.
    const clone = request.clone();
    try {
        return await fetch(request);
    } catch (_networkError) {
        const body = await clone.text();
        const headers = {};
        clone.headers.forEach((value, key) => {
            headers[key] = value;
        });

        await queueSave({
            id: `${Date.now()}-${Math.round(performance.now())}`,
            url: request.url,
            method: 'POST',
            headers,
            body,
        });

        // Best-effort Background Sync (Chrome/Android). iOS lacks SyncManager,
        // so the page also pokes us via postMessage on `online`/`visibilitychange`.
        if (self.registration.sync) {
            try { await self.registration.sync.register(SYNC_TAG); } catch (_) { /* ignore */ }
        }

        return new Response(JSON.stringify({ queued: true }), {
            status: 202,
            headers: { 'Content-Type': 'application/json' },
        });
    }
}

// --- Replay -----------------------------------------------------------------

async function replayQueue() {
    const records = await allSaves();
    for (const record of records) {
        try {
            const res = await fetch(record.url, {
                method: record.method,
                headers: record.headers,
                body: record.body,
                credentials: 'include',
            });
            if (!res.ok) continue; // leave it queued; retry on the next trigger

            // Card created (or returned via idempotency). Drop it from the queue
            // BEFORE notifying — if delete fails the server still dedupes on replay.
            await removeSave(record.id);
            const data = await res.json().catch(() => null);
            const card = data?.data ?? data;
            if (card) await notifyClients(card);
        } catch (_) {
            // Still offline / transient — keep the record for the next attempt.
        }
    }
}

async function notifyClients(card) {
    const clients = await self.clients.matchAll({ includeUncontrolled: true });
    for (const client of clients) {
        client.postMessage({ type: 'card-synced', card });
    }
}

self.addEventListener('sync', (event) => {
    if (event.tag === SYNC_TAG) event.waitUntil(replayQueue());
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'flush-saves') event.waitUntil(replayQueue());
});
