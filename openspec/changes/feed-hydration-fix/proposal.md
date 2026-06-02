# Proposal: Centralized Feed State & Sync Fix

## Objective
Fix the empty feed issue by properly hydrating the `feedMachine` from Inertia props and removing redundant client-side logic.

## Proposed Changes

### 1. `packages/decision-tree/src/feedMachine.ts`
- Add an `always` transition to the `idle` state to immediately move to `checking` if `cards` are already present in the context.
- This ensures hydration from `initialCards` happens instantly without a `FETCH_CARDS` event.

```typescript
// packages/decision-tree/src/feedMachine.ts

    idle: {
      always: [
        { guard: 'hasCards', target: 'checking' }
      ],
      on: {
        FETCH_CARDS: {
          target: 'loading',
          actions: 'setLoading',
        },
        // ...
      },
    },
```

### 2. `resources/js/hooks/useFeedMachine.ts`
- Ensure `useMachine` correctly receives the `initialCards` and `initialPagination`.
- Add a `useEffect` to sync the machine context if `initialCards` changes (e.g., after an Inertia navigation).

### 3. `resources/js/Pages/Feed/Index.tsx`
- Remove the redundant `setSearchQuery` and the `router.get` debounce logic if we want to move search entirely into the machine.
- **Alternative:** If we keep Inertia for search, we must ensure the machine is reset/updated when props change.
- **Decision:** Given the "centralized in a decision tree" goal, we will move the search debounce and execution into the machine's `SEARCH` event and `fetchCards` actor.

### 4. `app/Http/Controllers/CardController.php`
- Keep as is for initial hydration, but ensure it returns the correct structure for the machine.

## Dead Code Removal
- Remove any manual `useState` for cards or search queries in `FeedIndex.tsx` that are now covered by `state.context`.

## Data Safety
- No deletions of models, migrations, or service logic. Only UI-side state management refactoring.
