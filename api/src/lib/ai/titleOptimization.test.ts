import {
  buildHeuristicSourceTitle,
  compactTitleText,
  isWeakTitle,
  needsTitleRegeneration,
  pickBestTitleCandidate,
} from './titleOptimization'

describe('titleOptimization', () => {
  it('prefers strong DSPy titles over untitled placeholders', () => {
    const selection = pickBestTitleCandidate([
      { title: 'Untitled', source: 'existing' },
      { title: 'Untitled note', source: 'local-ai' },
      {
        title: 'Designing Faster Review Loops for Product Teams',
        source: 'dspy',
        confidence: 0.92,
      },
      { title: 'Saved item', source: 'heuristic' },
    ])

    expect(selection.selected).toMatchObject({
      title: 'Designing Faster Review Loops',
      source: 'dspy',
    })
  })

  it('builds a source-aware heuristic title before falling back to a URL slug', () => {
    expect(
      buildHeuristicSourceTitle({
        content:
          '@ada Building a visual research system that keeps titles memorable',
        summary: null,
        url: 'https://example.com/posts/better-saved-titles',
        author: '@ada',
      })
    ).toBe('Building a visual research system')
  })

  it('falls back to a readable hostname title for bare-root URLs', () => {
    expect(
      buildHeuristicSourceTitle({
        content: null,
        summary: null,
        url: 'https://phaser.io/',
        author: null,
      })
    ).toBe('Phaser')
  })

  it('uses a non-generic path segment before falling back to the hostname', () => {
    expect(
      buildHeuristicSourceTitle({
        content: null,
        summary: null,
        url: 'https://x.com/poetengineer__/status/2019134307194085727?s=46',
        author: null,
      })
    ).toBe('Poetengineer')
  })

  it('treats generic placeholders as weak titles', () => {
    expect(isWeakTitle('Untitled')).toBe(true)
    expect(isWeakTitle('https://example.com')).toBe(true)
    expect(isWeakTitle('Instagram Post Instagram Post Instagram Post')).toBe(true)
    expect(isWeakTitle('Instagram')).toBe(true)
    expect(isWeakTitle('1888274625978761558')).toBe(true)
    expect(
      isWeakTitle('Building a visual research system that keeps titles memorable')
    ).toBe(true)
    expect(isWeakTitle('Meaningful saved reference')).toBe(false)
  })

  it('compacts verbose titles into concise 3-5 word labels', () => {
    expect(
      compactTitleText('Designing Faster Review Loops for Product Teams')
    ).toBe('Designing Faster Review Loops')
    expect(
      compactTitleText('Burberry Circus campaign visuals from the runway')
    ).toBe('Burberry Circus campaign visuals')
  })

  it('flags verbose titles for regeneration', () => {
    expect(
      needsTitleRegeneration(
        'Building a visual research system that keeps titles memorable'
      )
    ).toBe(true)
    expect(needsTitleRegeneration('Burberry Circus Visuals')).toBe(false)
  })
})
