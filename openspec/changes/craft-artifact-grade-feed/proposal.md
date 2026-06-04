## Why

BYOA is a **visual research platform** for an asset-first audience (designers, artifact curators), benchmarked against are.na, Pinterest, NYT, and Pentagram. The current feed renders like a **bookmark manager**, not an artifact canvas, and a live QA pass on 2026-06-04 confirmed three compounding failures:

**1. The grid destroys artifact fidelity.** Every image is force-cropped to a fixed ratio (`aspect-[4/3]` generic, `aspect-square` Instagram, `aspect-video` Twitter) inside bordered, shadowed, footered cards. This directly violates the project's own standing principle — *"preserve original aspect ratios; visual research platform, not bookmarks."* At a distance the feed reads as uniform gray rectangles with chrome, not as a wall of artifacts. There is exactly one layout and no way to explore alternatives.

**2. Previews are often not artifacts.** Bot-walled sources (x.com, Instagram, Reddit, TikTok, Amazon, IMDb, Spotify, Pinterest) yield no `og:image`, so the pipeline screenshots them — and captures a **login / "please wait for verification" wall**. A login-wall PNG technically satisfies "has image" and graduates the card to `complete`, so the feed fills with garbage previews. Meanwhile the existing `source-acquisition-reliability` spec already says blocker shells MUST be surfaced explicitly, not collapsed into a successful scrape — the screenshot path quietly breaks that contract.

**3. Incomplete links are hidden, not handled.** Today a card is binary `complete` / `incomplete`, and incomplete cards vanish behind a "Complete only" toggle. The user's mental model is different: links with unfull metadata should be **auto-paired and grouped together** as a visible holding area (the way are.na/Pinterest never lose a save), with optimistic placement on add — not silently dropped from view.

Three bug-level fixes that block all of the above were already landed and verified this session (DB port, the pending `add_status_to_cards` migration, and the `CaptureScreenshotJob` status-graduation bug). This proposal covers the **product** work that remains.

## What Changes

### New — `artifact-feed-layout`

A **layout-mode framework**: the feed is no longer one hard-coded grid but a set of named modes the user selects in Settings (persisted in user preferences), so we can study and ship are.na / Pinterest / NYT / Pentagram compositions without committing to one prematurely.

- **Modes (initial):** `gallery` (are.na — natural ratios, large, generous gaps, caption below), `masonry` (Pinterest — dense column packing, variable heights), `editorial` (Pentagram/NYT — asymmetric grid with mixed column spans, hairline rules, typographic captions). All driven by one shared design-token system.
- **Artifact fidelity:** images render at their **intrinsic aspect ratio** (no forced crop). Intrinsic dimensions are persisted during enrichment to reserve space and eliminate layout shift (CLS).
- **Print/typographic discipline (Refactoring UI):** hierarchy comes from **space, weight, and color — not boxes**. Heavy per-card borders/shadows and brand side-stripes are removed; separation comes from a consistent gap rhythm and hairline (`--border-subtle`) rules. A constrained type scale and a fluid spacing scale replace ad-hoc values.
- **Progressive disclosure:** at rest, artifact + a single muted caption (title · source); source host, tags, and actions reveal on hover/focus. Distance-legible, dense without clutter.

### Modified — `source-acquisition-reliability`

Acquire a **real preview artifact** per platform instead of screenshotting a wall.

- Platform-specific acquisition via public, no-auth endpoints validated 2026-06-04: **oEmbed** for TikTok / Spotify / Pinterest / YouTube (`thumbnail_url`), **structured HTML** for Amazon (`media-amazon` product image) and IMDb (JSON-LD `image`). This uses the already-present-but-unimplemented `scrape{Platform}()` dispatch seam in `ScraperService`.
- **Blocker-shell guard:** a screenshot detected to be a login/consent/verification wall MUST NOT be stored as the card's artifact image. The card stays incomplete (and is grouped, below) rather than displaying a wall — honoring the existing "surface blocker shells explicitly" requirement.
- Sources with no obtainable artifact (Twitter/Instagram individual posts behind auth) are documented as best-effort and routed to the incomplete group, never faked.

### New — `incomplete-card-grouping`

Reframe completeness from *hide* to *group*.

- Cards with unfull metadata are **auto-grouped** into a distinct, labeled section of the feed (a holding area), not removed. The "Complete only" control toggles whether that group is shown, defaulting to grouped-and-visible rather than hidden.
- **Optimistic UI:** a just-added link appears instantly (optimistically) in the appropriate group and migrates to the main artifact wall the moment enrichment graduates it to `complete`.
- Grouping respects the active layout mode and the same design tokens.

## Impact

- **Affected specs:** `artifact-feed-layout` (new), `source-acquisition-reliability` (modified), `incomplete-card-grouping` (new). Cross-references `enrichment-progress-visibility` and `card-detail-media-viewer`.
- **Affected code (apply stage):** `resources/js/Pages/Feed/Index.tsx`, `resources/js/Components/Card.tsx` and `Components/cards/*`, `resources/css/app.css` (masonry → mode tokens), a new layout-mode + design-token module, Settings page + `user_preferences`, `app/Services/ScraperService.php` (+ platform methods), `app/Services/ScreenshotService.php` / `CaptureScreenshotJob` (blocker guard), `CardResource`/enrichment for intrinsic image dimensions.
- **Non-goals:** authenticated scraping of Twitter/Instagram private content; redesigning the graph view; the detail-modal carousel (already restored).
