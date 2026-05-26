import { useEffect, useState } from 'react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head } from '@inertiajs/react'
import { GraphClient } from '@/Components/GraphClient'
import { apiGet } from '@/lib/apiClient'
import { Loader2 } from 'lucide-react'

interface GraphNode {
  id: string
  label?: string
  title?: string
  type: string
  url?: string
  imageUrl?: string
  tags: string[]
  createdAt?: string
}

interface GraphEdge {
  source: string
  target: string
  weight: number
}

interface GraphDataResponse {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

interface GraphProps {
  graphRenderer?: string
  graphDimension?: string
}

export default function Graph({ graphRenderer = 'canvas', graphDimension = '2d' }: GraphProps) {
  const [graphData, setGraphData] = useState<GraphDataResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    apiGet<GraphDataResponse>('/api/graph/nodes', { params: { limit: 200 } })
      .then((res) => setGraphData(res.data))
      .catch((err) => setError(err.message || 'Failed to load graph data'))
      .finally(() => setLoading(false))
  }, [])

  const clientNodes = (graphData?.nodes ?? []).map((n) => ({
    id: n.id,
    title: n.title ?? n.label ?? 'Untitled',
    imageUrl: n.imageUrl ?? null,
    type: n.type,
    tags: n.tags,
    connections: 0,
    color: undefined as string | undefined,
    colors: null as string[] | readonly string[] | null,
  }))

  const clientLinks = (graphData?.edges ?? []).map((e) => ({
    source: e.source,
    target: e.target,
    sharedTags: [] as string[],
    weight: e.weight,
  }))

  return (
    <AuthenticatedLayout>
      <Head title="Graph" />

      <div className="relative w-full" style={{ height: 'calc(100vh - 56px)' }}>
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              <p className="text-sm" style={{ color: 'var(--foreground-muted)' }}>Loading knowledge graph...</p>
            </div>
          </div>
        ) : error ? (
          <div className="absolute inset-0 flex items-center justify-center" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Failed to load graph</p>
              <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <GraphClient
            nodes={clientNodes}
            links={clientLinks}
            rendererBackend={graphRenderer as 'canvas' | 'webgl' | 'three'}
            graphDimension={graphDimension as '2d' | '3d'}
          />
        )}
      </div>
    </AuthenticatedLayout>
  )
}
