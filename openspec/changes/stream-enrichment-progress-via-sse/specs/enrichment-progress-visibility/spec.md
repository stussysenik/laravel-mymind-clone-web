## ADDED Requirements

### Requirement: Stage display updates live from the progress stream

The detail modal and preview cards SHALL advance their displayed enrichment stage in real time as progress-stream events arrive, rather than only reflecting the `metadata.enrichmentStage` value present when the card was last loaded. The live updates MUST use the same canonical stage labels (`ENRICHMENT_PROGRESS_STAGES`) already defined for static display, so streamed and loaded state cannot disagree.

#### Scenario: An open detail modal re-labels as the stage advances

- **GIVEN** an open detail view of a processing card showing "Fetching content"
- **WHEN** a progress event moves the card to the `analyzing` stage
- **THEN** the modal's stage indicator MUST update to "Analyzing with AI" without a reload

#### Scenario: A visible preview card re-labels as the stage advances

- **GIVEN** a processing preview card on the feed showing its current stage
- **WHEN** a progress event advances the card's stage
- **THEN** the preview's stage badge MUST update to the new canonical label

#### Scenario: Graduation clears the indicator live

- **WHEN** a progress event reports the card reached `complete`
- **THEN** the stage indicator MUST be removed and the enriched content rendered, without a reload
