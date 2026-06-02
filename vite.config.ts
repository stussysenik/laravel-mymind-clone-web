import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import UnoCSS from '@unocss/vite';
import path from 'node:path';

export default defineConfig({
    plugins: [
        UnoCSS({
            configFile: './uno.config.ts',
        }),
        laravel({
            input: 'resources/js/app.tsx',
            refresh: true,
        }),
        react(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(process.cwd(), './resources/js'),
        },
    },
});
