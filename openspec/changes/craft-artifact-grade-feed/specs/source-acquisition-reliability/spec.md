## ADDED Requirements

### Requirement: Platform-specific preview acquisition yields a real artifact image

The scraper SHALL acquire a real preview image per platform using public, no-auth endpoints, via the existing `scrape{Platform}()` dispatch seam, so bot-walled sources produce an artifact instead of falling through to a generic scrape with no image.

#### Scenario: oEmbed platforms return a thumbnail artifact

- **WHEN** a URL is detected as TikTok, Spotify, Pinterest, or YouTube
- **THEN** the scraper MUST query that platform's oEmbed endpoint and use the returned `thumbnail_url` as the artifact image when present
- **AND** MUST also capture the oEmbed `title` and author when present

#### Scenario: Commerce and media pages extract the structured product/poster image

- **WHEN** a URL is detected as Amazon
- **THEN** the scraper MUST extract the highest-resolution `m.media-amazon.com/images/I/…` product image from the page
- **WHEN** a URL is detected as IMDb
- **THEN** the scraper MUST extract the `image` field from the page's JSON-LD (sending an `Accept-Language` header)

#### Scenario: A platform strategy that fails degrades to the generic scrape

- **WHEN** a platform-specific acquisition strategy errors or returns no image
- **THEN** the scraper MUST fall back to the generic `og:image` / Twitter-card extraction
- **AND** a single strategy failure MUST NOT abort acquisition for the card

### Requirement: Blocker-wall screenshots are never stored as the artifact image

The pipeline SHALL classify a screenshot capture against the blocker signals defined by this capability (login-wall, signup-wall, consent-wall, JavaScript-shell, app-interstitial) before using it, and SHALL NOT store a blocker-wall capture as a card's artifact image. This extends the existing "blocker shells are surfaced explicitly" behavior to the screenshot storage path.

#### Scenario: A blocker-wall screenshot is rejected

- **WHEN** a screenshot capture is classified as a blocker shell
- **THEN** the pipeline MUST NOT write that capture to `cards.image_url`
- **AND** the card MUST remain incomplete so it is routed to the incomplete group rather than displaying a wall in the feed

#### Scenario: Sources with no obtainable artifact are not faked

- **WHEN** no platform strategy, `og:image`, or non-blocker screenshot can produce a real artifact (for example a Twitter or Instagram post behind authentication)
- **THEN** the pipeline MUST leave `cards.image_url` unset rather than fabricate or store a wall image
- **AND** the card MUST be handled by the incomplete group
