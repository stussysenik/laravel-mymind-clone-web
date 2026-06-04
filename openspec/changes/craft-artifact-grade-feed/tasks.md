# Tasks — craft-artifact-grade-feed

## 0. Prerequisites (landed + verified this session — confirm only)
- [x] 0.1 `.env` `DB_PORT` corrected to 5432; app reaches the dev DB.
- [x] 0.2 Pending `add_status_to_cards` migration run; `status` column present and backfilled.
- [x] 0.3 `CaptureScreenshotJob` re-runs `determineStatus` after setting `image_url` (status graduation bug fixed).
- [x] 0.4 Undefined `--border` token corrected to `--border-default` in Twitter/Instagram/YouTube cards.

## 1. Design tokens & layout-mode framework
- [ ] 1.1 Define the shared token system in CSS/config: fluid spacing scale, constrained type scale, hairline rule tokens (`--border-subtle`), caption styles. Ground every value in Refactoring UI (no ad-hoc px).
- [ ] 1.2 Add `feedLayoutMode` to `user_preferences` (`gallery | masonry | editorial`, default `gallery`); expose read/write via the preferences API.
- [ ] 1.3 Add the layout-mode selector to the Settings page.
- [ ] 1.4 Create a `LayoutMode` registry: mode → grid container + item-span strategy. Feed reads the active mode and renders accordingly.
- [ ] 1.5 **Verify:** switching modes in Settings re-arranges the same cards; choice persists across reload (Chrome DevTools).

## 2. Artifact fidelity (de-crop + zero CLS)
- [ ] 2.1 Persist intrinsic image dimensions to `card.metadata.image_dimensions` during enrichment/screenshot; expose via `CardResource`.
- [ ] 2.2 Backfill intrinsic dimensions for the existing corpus (artisan command, chunked).
- [ ] 2.3 Render images at intrinsic ratio; reserve space with CSS `aspect-ratio`; `onLoad` correction for unknown dims. Remove all `aspect-[4/3]` / `aspect-square` / `aspect-video` forced crops.
- [ ] 2.4 **Verify:** portrait images uncropped; Lighthouse/DevTools shows no layout shift on load.

## 3. Chrome removal & progressive disclosure
- [ ] 3.1 Remove heavy borders/shadows/`rounded` and brand side-stripes from card resting state across `Card.tsx` and `cards/*`.
- [ ] 3.2 At rest: artifact + single muted caption (title · source). On hover/focus: reveal source host, tags, actions; keyboard-operable; honor `prefers-reduced-motion`.
- [ ] 3.3 **Verify:** at distance the feed reads as artifacts, not boxes (screenshot comparison vs are.na/Pentagram references).

## 4. Preview acquisition (real artifacts per platform)
- [ ] 4.1 Implement `scrapeTiktok`, `scrapeSpotify`, `scrapePinterest`, `scrapeYoutube` via oEmbed (`thumbnail_url` + title/author).
- [ ] 4.2 Implement `scrapeAmazon` (highest-res `media-amazon` image) and `scrapeImdb` (JSON-LD `image`, `Accept-Language`).
- [ ] 4.3 Each strategy degrades to the generic scrape on failure; one failure never aborts acquisition. Unit-test each strategy's parsing against a captured fixture.
- [ ] 4.4 Document Reddit (OAuth-gated `.json`) and Twitter/Instagram (auth) as best-effort/out-of-scope; route to incomplete group.
- [ ] 4.5 **Verify:** re-run the per-source probe; each supported platform yields a real (non-wall) image.

## 5. Blocker-shell guard
- [ ] 5.1 Classify a screenshot capture against blocker signals (login/signup/consent/JS-shell/interstitial) before storing.
- [ ] 5.2 If a blocker shell, do not write `image_url`; leave card incomplete.
- [ ] 5.3 **Verify (red/green):** a known login-walled URL no longer stores a wall PNG and is routed to the incomplete group.

## 6. Incomplete grouping & optimistic UI
- [ ] 6.1 Render the feed as artifact wall (`complete`) + labeled incomplete group (`processing`/`incomplete`) separated by one hairline rule, in the active layout mode.
- [ ] 6.2 Reframe "Complete only" to toggle group visibility; default grouped-and-visible.
- [ ] 6.3 Optimistic add into the correct region; extend the `card-saved` poll to migrate group → wall on graduation, with a "ready" toast.
- [ ] 6.4 **Verify:** adding a slow-to-enrich link appears instantly in the group and migrates to the wall on completion.

## 7. Cleanup & sign-off
- [ ] 7.1 Remove this session's throwaway QA artifacts (`storage/app/test_batches.php`, `storage/app/probe_sources.php`, test cards) before sign-off.
- [ ] 7.2 Validate against all four references in Chrome DevTools at desktop and mobile widths; capture before/after screenshots.
- [ ] 7.3 Run `npm run typecheck`, `npm run lint`, and the relevant PHPUnit/Playwright suites; all green.
