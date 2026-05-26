## Capability: frontend-porting

Owns the physical move of all framework-agnostic frontend code from web/src/ to resources/js/, and the backfill of stub Inertia pages with real Redwood page content. Code with no Redwood dependency SHALL be copied without behavioral changes.

## ADDED Requirements

### Requirement: Copy framework-agnostic frontend code from web/src/ to resources/js/ unchanged.

Zustand stores, XState machines, Jotai atoms, the theme engine, utility functions (cn.ts, variants.ts, haptics.ts, graph.ts), hooks (useMediaQuery, useDebounce, useSwipe), and the GraphKernel MUST all be copied directly. They have no Redwood or GraphQL dependency and SHALL work identically under the Inertia build pipeline.

#### Scenario: Zustand stores compile

Given the files web/src/lib/stores/appStore.ts, graphStore.ts, uiStore.ts,
When they are copied to resources/js/lib/stores/,
Then every import compiles correctly under the Inertia Vite config,
And all existing store behavior is preserved.

#### Scenario: Theme engine applies CSS variables

Given web/src/lib/themes/ with 8 theme packs, skins, and CSS variable generation,
When copied to resources/js/lib/themes/ and wired in app.tsx,
Then CSS custom properties are applied to the document at app boot,
And the theme toggle persists the user's preference.

### Requirement: Backfill stub Inertia pages with real Redwood page content.

The 6 stub pages (Archive, Trash, Serendipity, Settings, Graph, Similar) currently show placeholder text. Each MUST be replaced with the actual React component from web/src/pages/, adapted to receive data from Inertia props and perform mutations via Axios instead of GraphQL.

#### Scenario: Archive page renders archived cards

Given resources/js/Pages/Archive.tsx currently shows placeholder text,
When the page is backfilled with CardGridClient,
Then it renders archived cards from CardController@archive data,
And the unarchive button calls apiClient.post to /api/cards/{id}/unarchive.

#### Scenario: Settings page has full UI

Given resources/js/Pages/Settings.tsx currently shows placeholder text,
When the page is backfilled with settings components,
Then it renders the full settings UI with theme picker, API tokens, and export builder,
And preference changes call apiClient.patch to /api/preferences.

### Requirement: Create an API client module wrapping Axios with CSRF and Sanctum auth.

A shared apiClient module MUST exist at resources/js/lib/apiClient.ts that all components use for mutations. It MUST read the CSRF token from the meta tag as already set up in bootstrap.ts and include it in every request. It MUST send the session cookie for Sanctum authentication.

#### Scenario: CSRF protection works

Given a fresh page load via Inertia,
When the first mutation request is sent,
Then the CSRF token from the meta tag is included in the X-CSRF-TOKEN header,
And Laravel accepts the request without throwing TokenMismatchException.
