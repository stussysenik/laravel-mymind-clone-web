import {
  compactCardTitleText,
  normalizeCardBodyText,
  normalizeCardTitleText,
  resolveCardTitleText,
  resolveCardTitleTooltip,
  resolveCardDescriptionText,
} from './cardText'

describe('cardText', () => {
  it('normalizes card titles for preview and modal surfaces', () => {
    expect(normalizeCardTitleText('  Hello&nbsp;&amp;\u200Bworld  ')).toBe(
      'Hello &world'
    )
  })

  it('compacts long titles into short display labels', () => {
    expect(
      compactCardTitleText('Building a visual research system that keeps titles memorable')
    ).toBe('Building a visual research system')
  })

  it('derives a visible card title without Untitled fallbacks', () => {
    expect(
      resolveCardTitleText({
        title: '',
        content: '',
        url: 'https://example.com/posts/better-saved-titles',
        type: 'article',
        metadata: {},
      })
    ).toBe('Better Saved Titles')
  })

  it('prefers the raw scraped title for native tooltips when available', () => {
    expect(
      resolveCardTitleTooltip({
        title: 'Better Saved Titles',
        metadata: {
          scrapedTitle: 'Building a visual research system that keeps titles memorable',
        },
      })
    ).toBe('Building a visual research system that keeps titles memorable')
  })

  it('normalizes card body text without flattening paragraphs', () => {
    expect(
      normalizeCardBodyText('  Line 1 \r\n\r\n\r\n Line&nbsp;2\u200B  ')
    ).toBe('Line 1\n\nLine 2')
  })

  it('prefers scraped descriptions over AI summaries for visible card text', () => {
    expect(
      resolveCardDescriptionText({
        title: 'Precision Extraction',
        content: 'Longer body paragraph',
        metadata: {
          scrapedDescription: 'Real metadata description',
          summary: 'AI summary that should stay secondary',
        },
      })
    ).toBe('Real metadata description')
  })

  it('falls back to the first body paragraph when no scraped description exists', () => {
    expect(
      resolveCardDescriptionText({
        title: 'Precision Extraction',
        content: 'First paragraph.\n\nSecond paragraph.',
        metadata: {},
      })
    ).toBe('First paragraph.')
  })
})
