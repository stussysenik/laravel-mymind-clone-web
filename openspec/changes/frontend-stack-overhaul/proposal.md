## Why

The current monolithic React frontend structure relies on disjointed state management and CSS styling approaches, leading to unpredictable UI states and difficult cross-framework portability. We are overhauling the frontend stack to establish a robust, framework-agnostic styling foundation, deterministic state machines, and functional side-effect management. Furthermore, this change introduces a Dual-Frontend Architecture to support an Angular-based implementation alongside the React version, enabling runtime or build-time "theme" switching between framework paradigms.

## What Changes

- **Styling Unification**: Transition to UnoCSS (with Tachyons preset) combined with Class Variance Authority (CVA) for building composable, utility-driven components, governed by an invisible **12pt baseline rhythm grid** so all vertical spacing and line-heights snap to a 12px multiple (a consistency discipline, not a visual change).
- **State Determinism**: Adopt `XState` strictly for UI component state machines, eliminating implicit react state bugs.
- **Functional Side-Effects**: Adopt `Effect.ts` for all server-syncing, data-fetching, and asynchronous domain logic to ensure strict error handling and composability.
- **Dual-Frontend Setup**: Scaffold a parallel Angular application environment that consumes the same design tokens and backend, allowing the platform to seamlessly switch between React and Angular UI paradigms.

## Capabilities

### New Capabilities
- `unocss-design-system`: Establish the foundational UnoCSS configuration, Tachyons preset, and CVA component patterns.
- `xstate-ui-controllers`: Implement robust, statechart-driven UI behaviors decoupled from framework-specific lifecycle hooks.
- `effect-server-sync`: Define the `Effect.ts` pipelines for robust API communication and real-time syncing.
- `angular-react-dual-engine`: Scaffold the Angular workspace and configure the routing/theming mechanism to toggle between the React and Angular frontends.

### Modified Capabilities
*(None)*

## Impact

- **Web Workspace**: Rewrite of UI components to use CVA + UnoCSS.
- **State Layer**: Migration of local React state and existing UI stores into XState machines.
- **API Layer**: Migration of raw Promises/Fetch calls to Effect.ts pipelines.
- **Monorepo Structure**: Introduction of a new Angular workspace/application (`apps/angular` or similar) within the repository.
