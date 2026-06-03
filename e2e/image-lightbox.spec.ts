import type { TestUser } from './support/fixtures'

import { createCard, expect, login, test } from './support/fixtures'

/** Seed a multi-image carousel card (3 distinct frames). */
async function seedCarouselCard(testUser: TestUser, suffix: string) {
  const frames = [
    `https://picsum.photos/seed/${suffix}-a/1200/800`,
    `https://picsum.photos/seed/${suffix}-b/1200/800`,
    `https://picsum.photos/seed/${suffix}-c/1200/800`,
  ]
  return createCard(testUser, {
    title: `Carousel ${suffix}`,
    url: `https://example.com/carousel/${suffix}`,
    imageUrl: frames[0],
    metadata: {
      images: frames,
    },
    tags: ['visual-test'],
  })
}

test.describe('Image Lightbox', () => {
  test.beforeEach(async ({ page, testUser }) => {
    await login(page, testUser)
    await page.waitForLoadState('networkidle')
  })

  test('opens at the clicked slide, browses with wraparound, and Escape closes it', async ({
    page,
    testUser,
  }) => {
    const card = await seedCarouselCard(testUser, `browse-${Date.now()}`)
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const cardImage = page.locator(`img[alt="${card.title}"]`).first()
    await expect(cardImage).toBeVisible({ timeout: 5000 })
    await cardImage.click()

    // Card detail modal opens with the carousel.
    const slide = page.locator('img.cursor-zoom-in').first()
    await expect(slide).toBeVisible({ timeout: 3000 })

    // Click the active slide → full-screen lightbox.
    await slide.click()
    const lightbox = page.getByRole('dialog', { name: 'Image viewer' })
    await expect(lightbox).toBeVisible({ timeout: 2000 })

    const lightboxImg = lightbox.locator('img')
    const firstSrc = await lightboxImg.getAttribute('src')

    // Next advances to a different image.
    await lightbox.getByRole('button', { name: 'Next image' }).click()
    await expect
      .poll(async () => lightboxImg.getAttribute('src'))
      .not.toBe(firstSrc)

    // Wrap back around: 3 frames → Next twice more returns to the first.
    await lightbox.getByRole('button', { name: 'Next image' }).click()
    await lightbox.getByRole('button', { name: 'Next image' }).click()
    await expect.poll(async () => lightboxImg.getAttribute('src')).toBe(firstSrc)

    // Escape closes the lightbox but leaves the detail modal open.
    await page.keyboard.press('Escape')
    await expect(lightbox).not.toBeVisible({ timeout: 1000 })
    await expect(page.locator('img.cursor-zoom-in').first()).toBeVisible()
  })

  test('arrow keys browse the lightbox', async ({ page, testUser }) => {
    const card = await seedCarouselCard(testUser, `arrows-${Date.now()}`)
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const cardImage = page.locator(`img[alt="${card.title}"]`).first()
    await expect(cardImage).toBeVisible({ timeout: 5000 })
    await cardImage.click()

    const slide = page.locator('img.cursor-zoom-in').first()
    await expect(slide).toBeVisible({ timeout: 3000 })
    await slide.click()

    const lightbox = page.getByRole('dialog', { name: 'Image viewer' })
    await expect(lightbox).toBeVisible({ timeout: 2000 })

    const lightboxImg = lightbox.locator('img')
    const firstSrc = await lightboxImg.getAttribute('src')

    await page.keyboard.press('ArrowRight')
    await expect
      .poll(async () => lightboxImg.getAttribute('src'))
      .not.toBe(firstSrc)

    await page.keyboard.press('ArrowLeft')
    await expect.poll(async () => lightboxImg.getAttribute('src')).toBe(firstSrc)
  })
})
