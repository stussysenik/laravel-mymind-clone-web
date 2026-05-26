## Capability: inertia-auth

Owns the auth migration from Supabase JWT to Laravel Breeze session auth. Every frontend page and API call must authenticate through Laravel's session guard, not Redwood's Supabase auth context.

## ADDED Requirements

### Requirement: Replace Supabase JWT auth with Laravel Breeze session auth for all frontend pages.

Login, registration, and session management SHALL be handled entirely by Laravel Breeze. The React frontend SHALL read the authenticated user from Inertia's shared props instead of Redwood's useAuth hook. Unauthenticated requests to protected routes SHALL redirect to the Breeze login page.

#### Scenario: Login via Laravel Breeze

Given a user with valid credentials,
When they POST to /login with email + password,
Then the server creates a PHP session, sets a session cookie, and redirects to /feed,
And the React frontend accesses the user via usePage().props.auth.user.

#### Scenario: Unauthenticated redirect

Given a user without a valid session,
When they navigate to any protected route (/feed, /graph, /settings),
Then Laravel's auth middleware redirects to /login.

#### Scenario: Authenticated API call

Given an authenticated user with a valid session,
When they make a POST request to /api/cards,
Then Laravel Sanctum authenticates the request via session cookie,
And auth()->id() returns the correct user ID.

### Requirement: Replace all useAuth() calls with usePage().props.auth.user.

Every component that currently accesses the current user via Redwood's useAuth hook MUST be rewritten to read from Inertia's shared props. The UserMenu component MUST POST to route('logout') instead of calling supabase.auth.signOut().

#### Scenario: UserMenu port

Given the UserMenu component is ported to resources/js/Components/,
When it renders,
Then it reads the current user from Inertia shared props instead of Redwood's useAuth hook,
And the sign-out button POSTs to route('logout') instead of supabase.auth.signOut().
