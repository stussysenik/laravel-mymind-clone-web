import { useMemo } from 'react'

import type { GraphDataQuery, GraphDataQueryVariables } from 'types/graphql'
import type { CellSuccessProps, CellFailureProps } from '@redwoodjs/web'

import { GraphClient } from 'src/components/GraphClient/GraphClient'
import { GraphLoadingStage } from 'src/components/GraphLoadingStage/GraphLoadingStage'
import type { RendererBackend, GraphDimension } from 'src/lib/graph-renderer-types'
import { decodeHtmlEntities } from 'src/lib/textUtils'

export const QUERY = gql`
  query GraphDataQuery($spaceId: String, $tag: String, $minWeight: Int) {
    graphData(spaceId: $spaceId, tag: $tag, minWeight: $minWeight) {
      nodes {
        id
        title
        imageUrl
        type
        tags
        colors
        connections
      }
      links {
        source
        target
        sharedTags
        weight
      }
    }
    userPreferences {
      userId
      graphRenderer
      graphDimension
    }
  }
`

const GRAPH_HEIGHT: React.CSSProperties = {
  height: 'calc(100dvh - var(--header-height))',
  backgroundColor: 'var(--background)',
}

/** Shown while the GraphQL query is in-flight — machine phase: awaitingData */
export const Loading = () => (
  <div className="relative overflow-hidden" style={GRAPH_HEIGHT}>
    <GraphLoadingStage phase="awaitingData" />
  </div>
)

export const Empty = () => (
  <div className="flex items-center justify-center" style={GRAPH_HEIGHT}>
    <p className="text-sm" style={{ color: 'var(--foreground-muted)' }}>
      Not enough connected cards to display a graph
    </p>
  </div>
)

export const Failure = ({ error }: CellFailureProps) => (
  <div className="relative overflow-hidden" style={GRAPH_HEIGHT}>
    <GraphLoadingStage phase="error" />
    <div
      className="absolute bottom-8 left-1/2 -translate-x-1/2 rounded-xl px-4 py-3 text-xs text-center max-w-xs"
      style={{
        backgroundColor: 'var(--surface-floating)',
        border: '1px solid var(--border-subtle)',
        color: 'var(--foreground-muted)',
      }}
    >
      {error?.message ?? 'Failed to load graph data'}
    </div>
  </div>
)

export const Success = ({
  graphData,
  userPreferences,
}: CellSuccessProps<GraphDataQuery, GraphDataQueryVariables>) => {
  const { nodes, links } = graphData
  const rendererBackend =
    (userPreferences?.graphRenderer as RendererBackend | undefined) ?? 'canvas'
  const graphDimension =
    (userPreferences?.graphDimension as GraphDimension | undefined) ?? '2d'

  const decodedNodes = useMemo(
    () =>
      nodes.map((n) => ({
        ...n,
        title: n.title ? decodeHtmlEntities(n.title) : n.title,
      })),
    [nodes]
  )

  if (decodedNodes.length === 0) return <Empty />

  return (
    <div className="overflow-hidden relative" style={GRAPH_HEIGHT}>
      <GraphClient
        nodes={decodedNodes}
        links={links}
        rendererBackend={rendererBackend}
        graphDimension={graphDimension}
      />
    </div>
  )
}
