## 1. Monorepo & Angular Scaffold

- [ ] 1.1 Scaffold the `apps/web-angular` workspace using Angular CLI or Nx
- [ ] 1.2 Configure the dual-frontend build scripts in the root `package.json` to switch between `web` (React) and `web-angular`
- [ ] 1.3 Ensure the Angular app can successfully connect to the existing Redwood API/backend

## 2. UnoCSS & Styling Foundation

- [ ] 2.1 Install UnoCSS, Tachyons preset, and `cva` dependencies
- [ ] 2.2 Create `unocss.config.ts` with the Tachyons preset and theme tokens
- [ ] 2.3 Refactor the primary React Button component to use CVA and UnoCSS classes
- [ ] 2.4 Verify the UnoCSS extraction pipeline works for the React build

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
