# Spec: Portfolio Polish & Stabilization

## Objective
Restore missing visual fidelity (Orange Highlight/Note style), port platform-specific card renderers from `main`, and align the architecture with XState, CVA, and UnoCSS (Tachyons) to make the app portfolio-ready. Stabilize localhost for seamless Hetzner/Coolify co-existence.

## Tech Stack
- **Backend:** Laravel 13.x (already in place)
- **Frontend:** React 18 + Inertia.js + Vite
- **State Management:** XState v5 (via `@byoa/decision-tree`), Zustand
- **Styling:** UnoCSS (Tachyons preset) + Tailwind + CVA
- **Deployment:** Docker Compose (Hetzner/Coolify optimization)

## Commands
- **Dev:** `npm run dev` (starts Laravel + Vite)
- **Build:** `npm run build`
- **Test:** `php artisan test` (PHPUnit), `npx playwright test` (E2E)
- **Lint:** `npm run lint`

## Project Structure
- `resources/js/Components/Card.tsx` -> Rebuilt to handle platform-specific renderers and Highlight style.
- `resources/js/Pages/Feed/Index.tsx` -> Wired with XState `feedMachine` for robust orchestration.
- `uno.config.ts` -> Added to root with Tachyons preset.
- `docker-compose.yml` -> Optimized for external DB/Coolify.

## Code Style
```tsx
// Example CVA + UnoCSS + Tachyons
const cardVariants = cva('ba br3 overflow-hidden transition-all', {
  variants: {
    type: {
      note: 'bg-orange-highlight border-orange-200',
      article: 'bg-white border-gray-200',
      // ...
    },
    selected: {
      true: 'ring-2 ring-orange-500 shadow-lg',
      false: 'shadow-sm hover:shadow-md'
    }
  }
})
```

## Testing Strategy
- **Reproduction:** Verify missing "orange" style by comparing with `main`.
- **Unit:** Test CVA variant application.
- **E2E:** Playwright tests for Search, Feed, and Graph (ensuring highlights work).

## Success Criteria
- [ ] Note cards render with orange gradient and specific typography from `main`.
- [ ] Twitter, Instagram, YouTube, etc. have dedicated visual renderers in the feed.
- [ ] Search results highlight matches (or at least selected cards have orange accent).
- [ ] `uno.config.ts` is active and used for Tachyons-style utilities.
- [ ] `README.md` is updated and reflects the current state accurately.
- [ ] Docker environment runs stably on localhost without conflicting with Hetzner's expectations.

## Boundaries
- **Always:** Use CVA for component variants.
- **Ask first:** If a platform renderer requires heavy new dependencies (e.g. `react-tweet`).
- **Never:** Use hardcoded hex colors in components; use CSS variables from the theme engine.

## Open Questions
- Should we use the `packages/ui` components directly in the Laravel pages, or port them to `resources/js/Components`?
- Is the "orange highlight" also expected for search term matching in titles?
