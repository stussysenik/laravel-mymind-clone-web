## Context

The system is transitioning from a monolithic React application to a dual-frontend architecture supporting both React and Angular, managed within a single monorepo. This transition necessitates framework-agnostic styling (UnoCSS + Tachyons + CVA), robust functional side-effect management (Effect.ts), and highly decoupled UI state management (XState).

## Goals / Non-Goals

**Goals:**
- Completely isolate UI component styling from framework-specific constructs using UnoCSS and CVA.
- Isolate all complex UI transitions and workflows into XState machines.
- Decouple backend communication, retries, and data fetching into Effect.ts pipelines.
- Establish an Angular workspace that runs parallel to the React workspace, using the same backend.

**Non-Goals:**
- Porting 100% of the React application to Angular immediately (this is a gradual dual-frontend setup).
- Changing the backend schema or database layer.

## Decisions

### 1. UnoCSS over Tailwind or Vanilla Extract
*Rationale:* UnoCSS provides a highly customizable engine that supports the Tachyons preset natively while offering lightning-fast build times. Combined with CVA, this ensures styles can be statically extracted or generated easily for both React and Angular environments.

### 2. XState for UI State
*Rationale:* UI states (like focus modes, multi-select, and modal flows) are too complex for `useState`/`useReducer`. XState provides visualizable statecharts. By writing the machines in plain TypeScript, both React (via `@xstate/react`) and Angular (via `@xstate/angular`) can consume the exact same state logic.

### 3. Effect.ts for Server Syncing
*Rationale:* API fetching needs robust retry logic, error channels, and observability. Effect.ts provides a standard library for typed errors and dependency injection, which is superior to Redux Thunks, React Query, or RxJS for complex orchestration, and it is framework-agnostic.

### 4. Dual-Frontend Architecture
*Rationale:* To support the "theme switch" requirement (React vs Angular UI implementations), we will set up the workspace as an Nx/Turbo monorepo where both `apps/web-react` and `apps/web-angular` exist and can be served simultaneously or built based on environment variables.

## Risks / Trade-offs

- **Risk:** High learning curve for Effect.ts and XState.
  - *Mitigation:* Start with a single atomic slice (e.g., the Authentication flow or a specific Sidebar component) and document the pattern thoroughly in `openspec/specs/`.
- **Risk:** Bundle size bloat if both frameworks are loaded simultaneously.
  - *Mitigation:* The "theme switch" will be a hard navigation (routing at the reverse proxy/Nginx layer) or a build-time flag, rather than loading both frameworks in the same DOM.
