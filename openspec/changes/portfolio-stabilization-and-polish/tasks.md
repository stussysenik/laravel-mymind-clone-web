# Tasks: Portfolio Polish & Stabilization

## Phase 1: Infrastructure & Styling
- [ ] Task: Add `uno.config.ts` to root with Tachyons and Tailwind presets.
  - Acceptance: `unocss` is integrated with Vite and Tachyons utilities are available.
  - Verify: `npm run dev` starts without errors, test a `pa3` class on a component.
  - Files: `uno.config.ts`, `vite.config.ts`, `resources/css/app.css`
- [ ] Task: Optimize `docker-compose.yml` for Coolify co-existence.
  - Acceptance: DB and Redis can be configured as external services via ENV.
  - Verify: `docker-compose up` works with external DB settings.
  - Files: `docker-compose.yml`, `.env.example`

## Phase 2: Card Component Overhaul
- [ ] Task: Restore Orange Highlight (Note) style in `Card.tsx`.
  - Acceptance: `type === 'note'` cards show the amber-orange gradient and typography from `main`.
  - Verify: Visual check against `main` branch screenshots or code.
  - Files: `resources/js/Components/Card.tsx`
- [ ] Task: Port platform detection and specialized renderers.
  - Acceptance: URLs from Twitter, Instagram, YouTube, etc., show specialized card layouts.
  - Verify: Seed database with various URLs and check feed.
  - Files: `resources/js/lib/platforms.ts`, `resources/js/Components/Card.tsx`, porting components from `main:web/src/components/cards/*`.

## Phase 3: Architectural Alignment
- [ ] Task: Refactor `Feed/Index.tsx` to use XState `feedMachine`.
  - Acceptance: Feed state (loading, pagination, search) is managed by the shared state machine.
  - Verify: Search and pagination work smoothly with the machine's transitions.
  - Files: `resources/js/Pages/Feed/Index.tsx`, `resources/js/hooks/useFeedMachine.ts`
- [ ] Task: Apply CVA to core components.
  - Acceptance: `Card.tsx`, `Button.tsx` (if any), and `Badge.tsx` use `class-variance-authority`.
  - Verify: Lint pass and visual consistency.
  - Files: `resources/js/Components/Card.tsx`, etc.

## Phase 4: Final Polish & Documentation
- [ ] Task: Restore Search Result / Selection Highlight.
  - Acceptance: Selected cards or search matches are visually highlighted with the orange accent.
  - Verify: Click a card, check for orange border/glow.
  - Files: `resources/js/Components/Card.tsx`, `resources/js/Pages/Feed/Index.tsx`
- [ ] Task: Update `README.md` and `PROGRESS.md`.
  - Acceptance: Documentation accurately reflects the Laravel + Inertia stack and current feature set.
  - Verify: Manual read through.
  - Files: `README.md`, `PROGRESS.md`
