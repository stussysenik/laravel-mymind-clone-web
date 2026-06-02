export {
  ENRICHMENT_PROGRESS_STAGES as ENRICHMENT_STAGES,
  estimateEnrichmentTime,
  getStageIndex,
  getEnrichmentProgress,
  formatRemainingTime,
  createEnrichmentTiming,
  updateEnrichmentTiming,
  STUCK_TIMEOUT_MS,
  SLOW_TIMEOUT_MS,
  isEnrichmentStuck,
  getProcessingState,
} from '@/lib/semantic'

export type {
  EnrichmentTiming,
  ProcessingState,
} from '@/lib/semantic'
