import { db } from 'src/lib/db'
import { logger } from 'src/lib/logger'
import { enrichCardPipeline } from 'src/services/enrichment/enrichment'

type DispatchRuntime = 'phoenix-sidecar' | 'redwood-local-fallback'

type DispatchMetadata = {
  runtime: DispatchRuntime
  queuedAt: string
  reason: string
}

function pickString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function getEnrichmentServiceUrl(): string | null {
  return (
    pickString(process.env.ENRICHMENT_SERVICE_URL) ||
    pickString(process.env.DSPY_SERVICE_URL) ||
    null
  )
}

function getEnrichmentServiceToken(): string | null {
  return pickString(process.env.ENRICHMENT_API_TOKEN)
}

async function recordDispatch(cardId: string, patch: DispatchMetadata) {
  try {
    const current = await db.card.findUnique({
      where: { id: cardId },
      select: { metadata: true },
    })

    const metadata = isRecord(current?.metadata) ? current.metadata : {}

    await db.card.update({
      where: { id: cardId },
      data: {
        metadata: {
          ...metadata,
          enrichmentDispatcher: patch,
        },
      },
    })
  } catch (error) {
    logger.warn(
      { cardId, err: error },
      'Failed to persist enrichment dispatch metadata'
    )
  }
}

async function enqueueViaSidecar(cardId: string): Promise<void> {
  const baseUrl = getEnrichmentServiceUrl()
  if (!baseUrl) {
    throw new Error('ENRICHMENT_SERVICE_URL is not configured')
  }

  const controller = new AbortController()
  const timeoutMs = Math.max(
    Number.parseInt(process.env.ENRICHMENT_SERVICE_TIMEOUT_MS || '', 10) || 10000,
    1000
  )
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(
      `${baseUrl.replace(/\/$/, '')}/api/enrich/${encodeURIComponent(cardId)}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(getEnrichmentServiceToken()
            ? { 'x-enrichment-token': getEnrichmentServiceToken() as string }
            : {}),
        },
        body: JSON.stringify({}),
        signal: controller.signal,
      }
    )

    if (!response.ok) {
      const body = await response.text().catch(() => '')
      throw new Error(
        `Sidecar enqueue failed with ${response.status}${
          body ? `: ${body.slice(0, 240)}` : ''
        }`
      )
    }
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function dispatchCardEnrichment(cardId: string): Promise<DispatchRuntime> {
  const queuedAt = new Date().toISOString()
  const serviceUrl = getEnrichmentServiceUrl()

  if (serviceUrl) {
    try {
      await enqueueViaSidecar(cardId)
      await recordDispatch(cardId, {
        runtime: 'phoenix-sidecar',
        queuedAt,
        reason: 'sidecar-configured',
      })
      return 'phoenix-sidecar'
    } catch (error) {
      logger.warn(
        { cardId, err: error, serviceUrl },
        'Sidecar dispatch failed, falling back to Redwood enrichment'
      )
    }
  }

  await recordDispatch(cardId, {
    runtime: 'redwood-local-fallback',
    queuedAt,
    reason: serviceUrl ? 'sidecar-dispatch-failed' : 'sidecar-not-configured',
  })
  await enrichCardPipeline(cardId)
  return 'redwood-local-fallback'
}
