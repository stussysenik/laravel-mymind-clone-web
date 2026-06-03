# BYOA Architecture Overhaul + Data Correctness + Recovery

> Originally scoped as Instagram backfill; expanded into the full long-term architecture
> (data correctness, decoupled frontend, single-source-of-truth, portfolio-grade discipline,
> PWA + native, polish). Directory name kept for git continuity.

## Status: Proposal (12 phases, dependency-ordered)

## What this change accomplishes

Establish BYOA as a portfolio-grade, MTS-interview-defensible system that:

1. **Recovers all 3,111 cards** lost to the Supabase pause (now restored).
2. **Mathematically guarantees** no card without `{title, url, image|carousel}` can ever exist (three independent layers, types-as-proofs).
3. **Decouples the frontend** from Laravel — pure JSON API + Vite SPA + shared Zod contract, consumed by web, PWA, and native Expo (one API, three clients).
4. **Locks the long-term stack** with a coherent rationale for every choice (one ADR per decision).
5. **Restores polish work** lost to migrations (vanish, optimistic UI, similar cards, lightbox, prefetch, graph-cache, shake, focus-panel).
6. **Builds the missing polish** that makes it feel SvelteKit-fast (skeletons, `useOptimistic`, empty/error states, prefetch-on-hover).
7. **Ships native iOS share** (Expo share extension → Instagram → BYOA).

## Engineering principles (read these first)

This spec follows the discipline of teams that ship at quality:

| Principle | Source | How we apply it |
|---|---|---|
| **Code is proof** | Curry–Howard | Branded types, exhaustive matching, no `any`, Effect.ts `Result<T,E>`, runtime invariants where types can't reach. |
| **Mutations + invalidation** | Linear | TanStack Query mutations with optimistic updates + targeted invalidation. No global re-fetches. |
| **Perf budgets as ship gates** | Vercel | <100 KB initial JS for `/feed`, FCP < 1s on cable, CLS < 0.1. Enforced in CI. |
| **Measure, don't guess** | MIT 6.172 | Hot paths profiled (graph render, search filter, image decode). No optimization without a number. |
| **No spinners** | Linear / Raycast | Every loading state is a skeleton or optimistic placeholder. Linter enforces. |
| **One source of truth** | DRY taken seriously | One schema (PHP `spatie/laravel-data` → Zod TS auto-export), one variant system (CVA), one write path (`SaveCardAction`), one DB (Hetzner `byoa`). |

## How this spec gets executed (in a new session)

1. Read this README, `spec.md`, `tasks.md` in order.
2. Confirm ground truth via the verification commands in `spec.md` § "Background reproduction."
3. Work phase-by-phase. Each phase has:
   - **TDD steps** (red test first, always)
   - **ast-grep evidence** (rule + fixture)
   - **Chrome DevTools MCP verification** (specific commands + expected output)
   - **Acceptance criteria** (the gate)
   - **README + ADR delta** (docs ship in the same PR as the code)
3. Do not start a phase until its predecessor's acceptance criteria all pass.
4. Commit at the end of each phase. One phase = one PR (or one logical commit group).

## The 12 phases at a glance

| # | Phase | Hours | Risk | Notes |
|---|---|---|---|---|
| 0 | swap-postgres-to-timescale-ha | 2 | Med | Image swap, dump/restore. Do first, before data grows. |
| 0.5 | decouple-frontend-from-backend | 16–24 | Med-High | Inertia → Vite SPA + Sanctum tokens + shared contract. Foundational. |
| 1 | single-source-of-truth | 3 | Low | `db:verify`, strip dead env, lock pgsql-only. |
| 2 | enforce-card-invariant | 6 | Med | DB CHECK + Eloquent `saving` + ast-grep rule. Pre-flight existing rows. |
| 3 | repair-seeder-schema-parity | 4 | Low | Unblock `spaces.description`; idempotent seeder. |
| 3.5 | restore-feed-views | 6 | Low | Land already-built list view + build table view with thumbnails. |
| 4 | import-3111-cards-from-supabase | 8 | Med | REST API → SaveCardAction. Dry-run gate. |
| 5 | restore-detail-modal | 8 | Med | Reconcile uncommitted diff; carousel + a11y. |
| 6 | fix-search-debounce-and-views | 4 | Low | Trailing debounce + `useDeferredValue` + abort. |
| 7 | surrealdb-shadow-deploy | 6 | Low | Optional. Coolify service + shadow writes. |
| 8 | dry-schema-stack-consolidation | 20–30 | High | spatie/laravel-data + Zod + Effect.ts + CVA + Radix wrappers + Gemini-only + React Compiler + TanStack Query. The big one. |
| 9 | ml-sophistication-and-portfolio-docs | 12 | Med | Embedding versioning + critic-gated enrichment + eval pipeline + README/ADRs. |
| 10 | self-host-observability | — | — | **DEFERRED to follow-up change** (GlitchTip + Plausible). |
| 11 | ship-pwa-and-expo-native-share | 16 | Med | Manifest + service worker + Expo Share Extension. |
| 12 | render-trust-and-feedback-polish | 12 | Low | Skeletons + optimistic UI + restoration of lost UX. |

**Critical path** (sequential dependencies): 0 → 0.5 → 1 → 2 → 3 → 3.5 → 4 → 5 → 6 → 8 → 9 → 11 → 12.
**Parallel-eligible** (after Phase 4): 7 (independent), 11 (after 4), 12 (after 8).

**Total estimated effort**: 120–155 hours. ~3–4 weeks of focused work, or 8–10 weeks part-time.

## Hard out-of-scope

- Migrating off Hetzner / Coolify.
- Microservices or sidecars (we just collapsed those).
- ReScript (TS strict + branded types suffice — see ADR-003).
- React Server Components (BYOA is a tool, not content — see ADR-003).
- Self-host Sentry/PostHog (deferred; use GlitchTip + Plausible in follow-up).
- Recovering the lost Supabase auth users beyond those still resolvable.

## Files in this change directory

- **`README.md`** (this file) — overview, principles, execution model.
- **`spec.md`** — full 12-phase plan with TDD, ast-grep evidence, chrome-devtools verification, complexity, dependencies, doc deltas per phase.
- **`tasks.md`** — concrete execution checklist; phase-by-phase, ordered, definition-of-done per task.

ADRs (`docs/adr/0001` through `0012`) get written during execution as a deliverable of Phase 9, not upfront. The rationale for each decision lives in `spec.md` until then.

## A note on the Curry–Howard angle

The "code is proof" framing isn't a slogan. It's the architecture:

- **DB CHECK constraint** = the proposition "no incomplete card exists in storage" has a machine-checkable proof at the DB level.
- **Eloquent `saving` guard** = the proposition is also checked at the app boundary.
- **ast-grep rule** = the proposition is checked at the code structure level (no path bypasses `SaveCardAction`).
- **TypeScript discriminated unions + exhaustive switches** = card-type handling is total; missing a case is a type error.
- **`Effect<R, E, A>`** = every async outcome is in the type system; unhandled errors are type errors, not runtime crashes.

Three runtime layers + two compile-time layers = five independent proofs. To violate the invariant, all five would have to fail simultaneously. That's the n+1 mathematical guarantee from primal P3, made real.
