## Capability: graphql-replacement

Owns the replacement of every GraphQL operation with either Inertia server-side props for page-load data or Axios calls to Laravel API routes for mutations. No GraphQL query or mutation SHALL exist in the frontend after this capability is implemented.

## ADDED Requirements

### Requirement: Use Inertia server-side props instead of GraphQL queries for page-level data.

Every useQuery call for CARDS_QUERY, GRAPH_DATA, SPACES_QUERY, and similar page-load GraphQL calls MUST be replaced by data passed from Laravel controllers via Inertia::render(). The React pages MUST receive data as standard props.

#### Scenario: Feed page data

Given a user navigates to /feed,
When the CardController@index method runs,
Then it queries cards via Eloquent and passes them to Inertia::render with cards data,
And the React page receives cards as a prop, not via useQuery.

#### Scenario: Graph page data

Given a user navigates to /graph,
When the GraphController@index method runs,
Then it computes graph nodes and links and passes them to Inertia::render,
And the GraphClient component receives data as props instead of useQuery.

### Requirement: Use Axios calls to Laravel API routes instead of GraphQL mutations.

Every useMutation call for archive, save, delete, and similar actions MUST be replaced by Axios HTTP calls to the existing /api/* routes. Mutations MUST include CSRF and Sanctum authentication via the shared apiClient module.

#### Scenario: Archive a card

Given an authenticated user viewing a card,
When they click the archive button,
Then the component calls apiClient.post to /api/cards/{id}/archive,
And the response updates the local state optimistically,
And no GraphQL useMutation is involved.

#### Scenario: Create a card

Given an authenticated user on any page,
When they submit the add-card form,
Then the component calls apiClient.post to /api/cards with formData,
And the new card appears in the feed after the response.
