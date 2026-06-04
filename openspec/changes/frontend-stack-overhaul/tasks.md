## 1. Monorepo & Angular Scaffold

- [ ] 1.1 Scaffold the `apps/web-angular` workspace using Angular CLI or Nx
- [ ] 1.2 Configure the dual-frontend build scripts in the root `package.json` to switch between `web` (React) and `web-angular`
- [ ] 1.3 Ensure the Angular app can successfully connect to the existing Redwood API/backend

## 2. UnoCSS & Styling Foundation

- [ ] 2.1 Install UnoCSS, Tachyons preset, and `cva` dependencies
- [ ] 2.2 Create `unocss.config.ts` with the Tachyons preset and theme tokens
- [ ] 2.3 Refactor the primary React Button component to use CVA and UnoCSS classes
- [ ] 2.4 Verify the UnoCSS extraction pipeline works for the React build
- [ ] 2.5 Define the 12pt baseline rhythm grid: set UnoCSS theme spacing tokens to the `12/24/36/48/60` scale and align line-height tokens to 12px multiples (replaces the current 4px-step `pa*` shortcuts in `uno.config.ts`).
- [ ] 2.6 Migrate existing vertical margins/paddings/gaps and line-heights to the 12pt tokens; remove ad-hoc vertical px values.
- [ ] 2.7 Add a dev-only baseline-grid overlay toggle for visual auditing; confirm it never renders for end users.
- [ ] 2.8 **Verify:** body text (16/24) and captions (12/12) sit on the 12px baseline; a fluid type size still resolves to a 12px-multiple line-height (DevTools computed styles).

## 3. XState Integration

- [ ] 3.1 Install `xstate` and `@xstate/react`
- [ ] 3.2 Extract the `settings_modal` state logic into a standalone XState machine in `web/src/machines/`
- [ ] 3.3 Connect the new XState machine to the React SettingsModal component

## 4. Effect.ts Pipeline

- [ ] 4.1 Install `effect` package
- [ ] 4.2 Rewrite the `supabaseClient.ts` or user fetching logic into an Effect.ts pipeline with a retry policy
- [ ] 4.3 Replace the raw Promise call in the UI layer with the Effect runtime execution

## 5. Dual Engine Polish

- [ ] 5.1 Implement a baseline Angular component that consumes the shared XState machine
- [ ] 5.2 Implement an Angular component that uses the same CVA UnoCSS classes as the React Button
- [ ] 5.3 Write documentation on how to toggle the `FRONTEND_ENGINE` for local development
