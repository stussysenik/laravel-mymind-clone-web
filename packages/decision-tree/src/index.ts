// =============================================================================
// Decision Tree — Barrel export
// =============================================================================

export type {
  Card,
  CardMetadata,
  CardType,
} from './card'

export type {
  PreviewInfo,
  LoadingState,
  FeedMode,
  CardGroup,
  GroupedCards,
  PaginationState,
  FeedMachineContext,
  FeedMachineEvent,
  CardMode,
  FeedError,
  FeedSnapshot,
  HttpClient,
  CardService,
  SaveCardInput,
} from './types'

export {
  mkFeedError,
} from './types'

export {
  computePreviewInfo,
  hasPreview,
  partitionByPreview,
  groupByType,
} from './grouping'

export {
  feedMachine,
  getGroupedCards,
  getActiveCard,
  getPagination,
} from './feedMachine'

export type {
  FeedMachine,
} from './feedMachine'

export {
  ApiClient,
  fetchFeedCards,
  saveCardEffect,
  validateCardForSave,
  partitionCardsByPreview,
  runEffect,
  Effect,
  Schedule,
  Duration,
  Fiber,
} from './effects'

export type {
  EffectResult,
  PaginatedCards,
  ValidationResult,
} from './effects'
