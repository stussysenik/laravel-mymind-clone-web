import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.tsx',
    ],

    darkMode: 'class',

    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
                serif: ['Libre Baskerville', 'Georgia', 'Charter', 'serif'],
            },
            colors: {
                background: 'var(--background)',
                foreground: 'var(--foreground)',
                muted: 'var(--foreground-muted)',
                accent: {
                    DEFAULT: 'var(--accent-primary)',
                    hover: 'var(--accent-hover)',
                    light: 'var(--accent-light)',
                },
                surface: {
                    DEFAULT: 'var(--surface-primary)',
                    card: 'var(--card-bg)',
                    hover: 'var(--surface-hover)',
                },
                border: {
                    DEFAULT: 'var(--border-default)',
                    hover: 'var(--border-hover)',
                },
            },
            spacing: {
                'header': '56px',
                'touch-min': '44px',
                'touch-comfy': '48px',
            },
            borderRadius: {
                sm: '6px',
                md: '10px',
                lg: '14px',
                xl: '18px',
            },
        },
    },

    plugins: [forms],
};
