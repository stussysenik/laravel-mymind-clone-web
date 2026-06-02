# BYOA — Build Your Own Algorithm (Laravel + Inertia)

> **🚀 PORTFOLIO READY — This project has been migrated from RedwoodJS to a stable Laravel 13 + Inertia.js stack.**

A visual knowledge engine for saving, organizing, and rediscovering everything that inspires you. Paste any URL, image, or text — BYOA auto-extracts metadata, generates AI tags, pulls dominant colors, and connects your content through a force-directed knowledge graph.

Built for creative professionals who think in images and need to rediscover things months later.

**Stack:** [Laravel 13](https://laravel.com) | [Inertia.js](https://inertiajs.com) | React 18 + Vite | PostgreSQL + pgvector | UnoCSS + Tailwind + Tachyons | XState v5 | Three.js + WebGL | Docker + Coolify

---

## Key Features

### 🏛 Modern Architecture
- **Laravel Backend:** Robust, stable, and feature-rich PHP framework handling Auth, API, and Job Queues (Horizon).
- **Inertia.js Frontend:** The "Classic Monolith" feel with a modern SPA experience using React. No GraphQL overhead.
- **XState v5 Orchestration:** Complex UI states (Feed, Graph, Modals) managed by formal state machines for zero-bug transitions.
- **UnoCSS + Tachyons:** High-performance atomic CSS with functional shortcuts for rapid, constraint-based styling.

### 🎨 Visual Fidelity
- **Orange Highlight (Note) Cards:** Iconic amber-orange gradient cards for text snippets, matching the Mymind aesthetic.
- **Platform-Specific Renderers:** Dedicated visual layouts for Twitter/X, Instagram, YouTube, and more.
- **Masonry Grid:** Fluid, aspect-ratio preserving layout for a Mood Board feel.
- **3D Knowledge Graph:** Force-directed graph with Z-stratification by card type, built with Three.js.

### 🔍 Intelligence
- **Semantic Search:** Powered by `pgvector` for finding content by meaning, not just keywords.
- **AI Classification:** Automated tagging and type detection (article, image, note, etc.).
- **Enrichment Pipeline:** Background processing of URLs to extract high-quality metadata and visuals.

---

## Development

### Prerequisites
- PHP 8.3+
- Node.js 20.x + pnpm
- Docker + Docker Compose

### Setup
```bash
# Backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed

# Frontend
pnpm install
pnpm dev
```

### Docker (Coolify/Hetzner)
The project is optimized for deployment on Hetzner via Coolify.
```bash
docker-compose up -d
```

---

## Deployment & Credentials

### Local Credentials (Seeded)
- **Email:** `test@example.com`
- **Password:** `password`

### Production (Coolify/Hetzner)
The project is optimized for Coolify. Ensure your environment variables in Coolify match the keys in `.env.example`.
- **Port:** 80 (Nginx)
- **DB:** External PostgreSQL with `pgvector`.

---

## Architecture & Code Standards

This project follows **Clean Architecture** and **Data-Oriented Programming (DOP)** principles:

### 🏛 Principles
1. **Single Responsibility (SRP):** Components only render. Business logic lives in XState machines.
2. **Immutability (FRP):** State is never mutated in place. Use `assign` in XState or Zustand setters.
3. **Constraint-Based Styling:** Use Tachyons shortcuts via UnoCSS for consistent spacing and typography.
4. **Pure Logic Segregation:** All API transformations happen in `CardResource.php` (backend) or dedicated mapper functions (frontend).

### 🛠 Linting & Enforcement
We use `oxlint` for high-performance linting.
```bash
# Run linting
npm run lint

# Auto-fix
npm run lint:fix
```
To enforce architectural boundaries, avoid importing from `resources/js/Pages` inside `resources/js/Components`.

---

## Troubleshooting UnoCSS
If you encounter `virtual:uno.css` resolution errors during build:
1. Ensure `type: module` is set in `package.json`.
2. Verify `UnoCSS()` is correctly initialized in `vite.config.ts`.
3. If issues persist, fallback to Tailwind utilities (already integrated) while investigating Vite plugin resolution.

---
*Private project. Built with precision.*
