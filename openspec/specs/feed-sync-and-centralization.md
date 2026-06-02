# OpenSpec: Feed Synchronization & Logic Centralization

## Context
The application is a Laravel + Inertia + React monorepo. The frontend uses XState (`feedMachine`) to manage the lifecycle of the card feed. Currently, there is a disconnect between the data provided by Laravel (Inertia props) and the state of the `feedMachine`, resulting in an empty UI ("Your mind is quiet") even when the database contains 3000+ cards.

## Problem Statement
1. **Hydration Failure:** The `feedMachine` starts in an `idle` state and does not automatically transition to `success` when `initialCards` are provided via props.
2. **Logic Duplication:** Data fetching and state transitions are partially handled by React `useEffect` hooks and partially by XState actions/actors, leading to race conditions and "dead" or redundant code.
3. **Data Scaling:** The user expects to serve 3000+ posts, but the current synchronization logic fails to render even the first page of results.

## Proposed Solution
### 1. Machine State Alignment
Modify the `feedMachine` (in `packages/decision-tree/src/feedMachine.ts`) to include an immediate transition from `idle` to `success` or `empty` based on the provided context.

### 2. Unified Hydration
Refactor `useFeedMachine.ts` to ensure that `initialCards` and `initialPagination` are correctly mapped to the machine's context and that the machine is "started" in the correct state.

### 3. Logic Centralization
- Move all search, pagination, and filter logic into the `feedMachine`.
- The `FeedIndex.tsx` component should be a "dumb" renderer that only sends events and maps machine state to UI.
- Remove redundant `useEffect` hooks in `FeedIndex.tsx` that attempt to manually sync state.

## Implementation Plan
1. **Research:** Confirm current machine state transitions and where the "quiet mind" check fails. (Done)
2. **Spec:** This document.
3. **Execution:**
    - Update `feedMachine.ts` with `always` transitions for hydration.
    - Update `useFeedMachine.ts` to improve the `useMachine` configuration.
    - Refactor `FeedIndex.tsx` to remove redundant logic and use machine state for rendering.
4. **Validation:**
    - Verify that the 3000 seeded cards appear immediately on login.
    - Verify that search and pagination update the machine state correctly.

## Success Criteria
- The feed displays 24 cards (first page) immediately upon navigation to `/feed`.
- The "Your mind is quiet" state only appears if the database is actually empty for that user.
- No redundant `useEffect` hooks for data management remain in `FeedIndex.tsx`.
