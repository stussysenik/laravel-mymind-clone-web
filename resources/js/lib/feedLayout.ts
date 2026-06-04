// Layout-mode registry for the artifact feed (craft-artifact-grade-feed).
//
// One shared design-token system, several named arrangements. The feed reads
// the active mode from the `feedLayoutMode` user preference and renders the
// corresponding container + per-item classes. Adding a mode is additive and
// isolated to this file — no branching in the feed component.

export type FeedLayoutMode = 'gallery' | 'masonry' | 'editorial';

export interface LayoutModeDef {
  mode: FeedLayoutMode;
  label: string;
  description: string;
  /** Class applied to the wall container. */
  containerClass: string;
  /** Class(es) applied to each artifact wrapper; index enables deterministic
   *  rhythm (e.g. editorial hero cells). All modes keep `masonry-item` so the
   *  theme skins that style it continue to apply. */
  itemClass: (index: number) => string;
}

export const FEED_LAYOUT_MODES: Record<FeedLayoutMode, LayoutModeDef> = {
  gallery: {
    mode: 'gallery',
    label: 'Gallery',
    description: 'Are.na — natural ratios, large, generous whitespace.',
    containerClass: 'feed-gallery',
    itemClass: () => 'masonry-item',
  },
  masonry: {
    mode: 'masonry',
    label: 'Masonry',
    description: 'Pinterest — dense columns packed tight, variable heights.',
    containerClass: 'feed-masonry',
    itemClass: () => 'masonry-item',
  },
  editorial: {
    mode: 'editorial',
    label: 'Editorial',
    description: 'Pentagram — asymmetric grid with hero cells, hairline rhythm.',
    containerClass: 'feed-editorial',
    // Every 5th artifact spans two columns — a deterministic editorial rhythm.
    itemClass: (index) =>
      index % 5 === 0 ? 'masonry-item feed-editorial-hero' : 'masonry-item',
  },
};

export const DEFAULT_FEED_LAYOUT_MODE: FeedLayoutMode = 'gallery';

export const FEED_LAYOUT_MODE_LIST: LayoutModeDef[] = [
  FEED_LAYOUT_MODES.gallery,
  FEED_LAYOUT_MODES.masonry,
  FEED_LAYOUT_MODES.editorial,
];

/** Resolve a (possibly unknown/legacy) preference value to a layout mode,
 *  falling back to the gallery north-star. */
export function resolveFeedLayoutMode(value?: string | null): LayoutModeDef {
  return FEED_LAYOUT_MODES[value as FeedLayoutMode] ?? FEED_LAYOUT_MODES[DEFAULT_FEED_LAYOUT_MODE];
}
