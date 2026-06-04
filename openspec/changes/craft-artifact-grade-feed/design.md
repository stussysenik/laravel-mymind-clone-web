# Design — craft-artifact-grade-feed

## Design references (and the principle each contributes)

| Reference | Principle to extract |
|-----------|----------------------|
| **Are.na** | The artifact is sacred: natural aspect ratio, large, near-zero chrome, tiny gray caption *below*. Generous whitespace. Group by action/channel. |
| **Pinterest** | True masonry: variable heights packed tight, image-first, affordances on hover only. Density without crop. |
| **NYT** | Hairline **rules** + typographic hierarchy carry data richness without clutter. |
| **Pentagram** | Asymmetric editorial grid: mixed column spans (a hero cell beside small cells), sans-serif caption (title + one-line description) under each, confident whitespace. |
| **Refactoring UI** | Hierarchy from **spacing, weight, color — not borders**. Limit the type scale. Use a spacing scale. Whitespace is a feature. Don't separate with lines when space will do; when a line is needed, make it a hairline. |

The synthesis: **one design-token system, several layout modes.** Print/typographic form (rules, gaps, fluid spacing) is the constant; the grid arrangement is the variable.

## Decision 1 — Layout modes behind a settings feature flag

**Problem.** The references pull in different directions (dense vs spacious, symmetric vs asymmetric). Committing to one now is premature and unfalsifiable; the user explicitly wants to *study every layout*.

**Decision.** Introduce a `feedLayoutMode` preference (`gallery | masonry | editorial`), selected in Settings and persisted to `user_preferences`. The feed reads the mode and renders the corresponding arrangement. A single `LayoutMode` registry maps mode → grid container + item-span strategy, so adding a mode is additive and isolated.

- **Default:** `gallery` (are.na) — the stated north star.
- **`masonry`:** CSS columns, intrinsic-ratio items (today's mechanism, decropped).
- **`editorial`:** CSS grid with span hints (e.g. every Nth artifact spans 2 columns / 2 rows by a deterministic rhythm or by intrinsic orientation), Pentagram-style caption block beneath.

**Trade-off.** A mode framework is more surface than a single grid, but it is the cheapest way to converge on the right composition empirically and it doubles as a real user feature. The flag is a *preference*, not a build flag, so no redeploy is needed to compare.

**Alternative rejected.** Hard-code one are.na grid now. Rejected: the user has shown four references in one session and asked to keep exploring; a single grid would be re-litigated immediately.

## Decision 2 — Intrinsic aspect ratio, zero layout shift

**Problem.** Natural-ratio images cause cumulative layout shift as they load, which reads as jank "from a distance."

**Decision.** Persist intrinsic `width`/`height` (or aspect ratio) in `card.metadata.image_dimensions` during enrichment/screenshot. The card reserves space with CSS `aspect-ratio` before the pixels arrive. When dimensions are unknown (legacy rows), fall back to a neutral ratio and correct on `onLoad`.

**Trade-off.** Requires a small enrichment write and a backfill for the existing corpus; worth it — CLS is the difference between "gallery" and "chaos."

## Decision 3 — Chrome removal, hierarchy by space

Per Refactoring UI: remove per-card `border`, `shadow`, `rounded` heavy treatments and the brand side-stripes (`border-l-black` / `border-l-pink-500`). Platform identity is conveyed by the artifact and a small caption glyph, not a colored bar. Separation between the incomplete group and the main wall uses **one hairline rule** + a section label, not boxes. This also resolves the reported "extra black divider line" at the root (the undefined `--border` token fix already landed; this removes the remaining decorative borders by design).

## Decision 4 — Preview acquisition via the existing dispatch seam

`ScraperService::scrape()` already computes `scrape{Platform}()` and falls back to `scrapeGeneric()`; no platform methods exist yet. Implement them as thin, independently-failing strategies:

| Platform | Strategy (validated 2026-06-04) |
|----------|---------------------------------|
| TikTok | oEmbed `https://www.tiktok.com/oembed?url=` → `thumbnail_url`, `title`, `author_name` |
| Spotify | oEmbed `https://open.spotify.com/oembed?url=` → `thumbnail_url`, `title` |
| Pinterest | oEmbed `https://www.pinterest.com/oembed.json?url=` → `thumbnail_url` (confirmed real image) |
| YouTube | oEmbed (more robust than og); keep og fallback |
| Amazon | regex highest-res `https://m.media-amazon.com/images/I/…` from product HTML |
| IMDb | JSON-LD `<script type="application/ld+json">` `image` (send `Accept-Language`) |
| Reddit | OUT OF SCOPE — `.json` now returns an HTML interstitial without OAuth; document, route to incomplete group |
| Twitter / Instagram | best-effort only (Twitter syndication for individual posts); otherwise incomplete group, never a wall screenshot |

Each strategy returns the same shape as `scrapeGeneric` and is wrapped so a failure degrades to the generic path. No new hard dependency.

## Decision 5 — Blocker-shell guard (don't store walls)

`ScreenshotService` / `CaptureScreenshotJob` must classify a capture before storing it as the artifact. Reuse the blocker signals named in `source-acquisition-reliability` (login-wall, signup-wall, consent-wall, JS-shell, interstitial). If the capture is a blocker shell, do **not** set `image_url`; leave the card incomplete so grouping handles it. This is the single rule that keeps login-wall PNGs out of the gallery.

## Decision 6 — Grouping + optimistic UI

The feed renders two regions in the active layout mode: the **artifact wall** (`complete`) and, beneath a labeled hairline, the **incomplete group** (`processing` + `incomplete`). "Complete only" toggles the group's visibility (default: visible). On add, the card is inserted optimistically into the correct region; the existing `card-saved` poll already swaps in the enriched version — extend it to move the card from group → wall on graduation.

## Rollout

1. Land design tokens + `gallery` mode behind the preference (default gallery), keeping `masonry` available as a mode.
2. Preview acquisition strategies + blocker guard (independent of layout; improves artifact quality immediately).
3. Incomplete grouping + optimistic migration.
4. Backfill intrinsic dimensions for the corpus; verify CLS and distance-legibility in Chrome DevTools against the four references.
