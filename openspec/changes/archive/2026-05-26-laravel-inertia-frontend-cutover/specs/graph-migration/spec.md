## Capability: graph-migration

Owns the migration of the full graph visualization stack (GraphClient, renderers, sub-components, stores, machines) from Redwood pages to Inertia. The graph is the most complex component and MUST work identically with the same interactions, renderers, and performance characteristics.

## ADDED Requirements

### Requirement: Render the full graph visualization stack through Inertia with data from the Laravel controller.

The GraphClient component MUST receive graph data (nodes, links, renderer preferences) as props from Inertia instead of fetching them via GraphQL. The same renderer selection logic (canvas/webgl/three), the same XState lifecycle machines, and the same pointer interactions MUST all work unchanged.

#### Scenario: Graph renders with Inertia props

Given a user navigates to /graph,
When the GraphController@index returns Inertia::render with nodes and links data,
Then the React GraphClient component receives nodes and links as props,
And renders the force-directed graph using the same renderer as the current Redwood version.

#### Scenario: Graph interactions preserved

Given a rendered force-graph,
When a user hovers, clicks, or long-presses a node,
Then the tooltip, detail panel, and cluster selection behave identically to the current Redwood implementation,
And no GraphQL calls are made.

### Requirement: Port all graph sub-components without behavioral changes.

GraphDetailPanel, GraphFilterPanel, GraphTooltip, GraphListView, GraphDimensionToggle, GraphLoadingStage, and GraphRendererPicker MUST all be copied from web/src/components/ to resources/js/Components/. They have no direct Redwood dependency and SHALL work identically.

#### Scenario: Detail panel opens card

Given the GraphDetailPanel component is ported to resources/js/Components/GraphDetailPanel/,
When a user clicks a connection row,
Then it calls onCardClick(id) with the connection's card ID,
And the card detail modal opens.
