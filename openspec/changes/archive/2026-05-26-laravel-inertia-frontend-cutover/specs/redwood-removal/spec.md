## Capability: redwood-removal

Owns the final decommissioning of all RedwoodJS code after the cutover is verified. Every file referencing Redwood, Supabase, or GraphQL MUST be removed. The project MUST build and serve entirely from Laravel and Inertia.

## ADDED Requirements

### Requirement: Remove the api/ directory after frontend functionality is confirmed working through Laravel.

The entire Redwood API backend (GraphQL SDLs, resolvers, services, Prisma schema, auth decoder, GraphQL handler) MUST be removed. No request SHALL reach Redwood's runtime. All data SHALL flow through Laravel controllers and Eloquent.

#### Scenario: No Redwood routes serve content

Given the cutover is complete,
When GET /feed is requested,
Then it is served by Laravel's CardController@index, not Redwood's GraphQL handler,
And no request reaches the Redwood api/ runtime.

### Requirement: Remove Supabase client code from the frontend.

All Supabase dependencies, client instances, auth hooks, and realtime subscriptions MUST be removed. The frontend MUST NOT import from @supabase/supabase-js or reference any Supabase storage, auth, or realtime functionality.

#### Scenario: No Supabase auth calls exist

Given the frontend after cutover,
When any component accesses the current user,
Then it reads from usePage().props.auth.user via the Laravel session,
And no supabase.auth.getUser or supabase.auth.signOut call exists.

### Requirement: Remove all GraphQL dependencies from the project.

The gql tagged template, useQuery, useMutation, Apollo client, Redwood web package, and all related GraphQL infrastructure MUST be removed. The frontend MUST have zero GraphQL operations.

#### Scenario: Zero gql templates in source

Given the full codebase after cutover,
When searching for gql backtick patterns in frontend source files,
Then zero matches are returned.
