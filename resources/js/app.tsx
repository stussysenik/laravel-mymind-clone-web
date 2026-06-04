import '../css/app.css';
import './bootstrap';
// import 'virtual:uno.css'; // TODO: Fix resolution issue

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { registerOfflineSave } from '@/lib/offline-save';

// Enrichment progress arrives over Server-Sent Events (see Feed/Index), which
// superseded the Reverb websocket transport — no client broadcaster to wire.

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.tsx`,
            import.meta.glob('./Pages/**/*.tsx'),
        ),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(<App {...props} />);
    },
    progress: {
        color: '#4B5563',
    },
});

// Offline-tolerant saves: queue POST /api/cards while offline, replay on reconnect.
registerOfflineSave();
