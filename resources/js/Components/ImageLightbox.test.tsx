import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ImageLightbox from '@/Components/ImageLightbox'

const IMAGES = ['https://cdn/0.jpg', 'https://cdn/1.jpg', 'https://cdn/2.jpg']

function slideSrc() {
  const dialog = screen.getByRole('dialog', { name: 'Image viewer' })
  return dialog.querySelector('img')?.getAttribute('src')
}

describe('ImageLightbox', () => {
  it('opens at the provided initialIndex', () => {
    render(<ImageLightbox images={IMAGES} initialIndex={2} onClose={() => {}} />)
    expect(slideSrc()).toBe(IMAGES[2])
  })

  it('next button changes the displayed image and wraps around', () => {
    render(<ImageLightbox images={IMAGES} initialIndex={0} onClose={() => {}} />)
    expect(slideSrc()).toBe(IMAGES[0])
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    expect(slideSrc()).toBe(IMAGES[1])
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    // from last (index 2) wraps to first
    expect(slideSrc()).toBe(IMAGES[0])
  })

  it('arrow keys browse with wraparound', () => {
    render(<ImageLightbox images={IMAGES} initialIndex={0} onClose={() => {}} />)
    fireEvent.keyDown(document, { key: 'ArrowLeft' }) // wrap to last
    expect(slideSrc()).toBe(IMAGES[2])
    fireEvent.keyDown(document, { key: 'ArrowRight' }) // wrap to first
    expect(slideSrc()).toBe(IMAGES[0])
  })

  it('Escape closes and reports the last viewed index', () => {
    const onClose = vi.fn()
    render(<ImageLightbox images={IMAGES} initialIndex={1} onClose={onClose} />)
    fireEvent.keyDown(document, { key: 'ArrowRight' }) // -> index 2
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledWith(2)
  })
})
