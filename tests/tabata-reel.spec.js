import { test, expect } from '@playwright/test'

const REEL_URL = 'https://www.instagram.com/p/DfWjGYkR-fu/'

// Instagram is not reachable from the test machine, so answer its requests with a stand-in page.
test.beforeEach(async ({ context }) => {
  await context.route('https://www.instagram.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>instagram stand-in</p>' }))
})

const reelSection = (page) => page.getByRole('region', { name: 'Вижте ни в действие' })

test.describe('Instagram reel on the Табата page', () => {
  test('shows the "Вижте ни в действие" title above the reel', async ({ page }) => {
    await page.goto('/#/tabata')
    const section = reelSection(page)
    await expect(section).toBeVisible()
    const title = section.getByRole('heading', { name: 'Вижте ни в действие' })
    await expect(title).toBeVisible()
    const titleBox = await title.boundingBox()
    const reelBox = await section.locator('.reel-card').boundingBox()
    expect(reelBox.y).toBeGreaterThan(titleBox.y + titleBox.height - 1)
  })

  test('has a solid orange play button in the centre of the reel', async ({ page }) => {
    await page.goto('/#/tabata')
    const card = reelSection(page).locator('.reel-card')
    const play = card.getByRole('link', { name: /Пусни видеото/ })
    await play.scrollIntoViewIfNeeded()
    await expect(play).toBeVisible()

    const cardBox = await card.boundingBox()
    const icon = card.locator('.reel-play')
    const playIcon = await icon.boundingBox()
    const centre = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })
    expect(Math.abs(centre(playIcon).x - centre(cardBox).x)).toBeLessThan(3)
    expect(Math.abs(centre(playIcon).y - centre(cardBox).y)).toBeLessThan(3)

    // A bit smaller than before (74px), still easy to tap.
    expect(playIcon.width).toBeGreaterThanOrEqual(48)
    expect(playIcon.width).toBeLessThanOrEqual(60)
    // Only the solid orange circle: no light orange ring or shadow around it.
    await expect(icon).toHaveCSS('background-color', 'rgb(255, 138, 36)')
    await expect(icon).toHaveCSS('box-shadow', 'none')

    // Portrait, like a reel on a phone.
    expect(cardBox.height).toBeGreaterThan(cardBox.width * 1.5)
  })

  test('the cover is a frame from the reel, and it loads', async ({ page }) => {
    await page.goto('/#/tabata')
    const cover = reelSection(page).locator('.reel-cover')
    await expect(cover).toHaveCSS('background-image', /\/assets\/reels\/tabata-reel-cover\.jpg/)
    const response = await page.request.get('/assets/reels/tabata-reel-cover.jpg')
    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toContain('image/jpeg')
  })

  test('loads nothing from Instagram until the visitor taps play', async ({ page }) => {
    const instagramRequests = []
    page.on('request', (r) => { if (r.url().includes('instagram.com')) instagramRequests.push(r.url()) })
    await page.goto('/#/tabata')
    await reelSection(page).scrollIntoViewIfNeeded()
    await page.waitForLoadState('networkidle')
    expect(instagramRequests).toEqual([])
    await expect(reelSection(page).locator('iframe')).toHaveCount(0)
  })

  test('tapping the orange button opens the reel in Instagram in a new tab', async ({ page, context }) => {
    await page.goto('/#/tabata')
    const play = reelSection(page).getByRole('link', { name: /Пусни видеото/ })
    await expect(play).toHaveAttribute('href', REEL_URL)
    await expect(play).toHaveAttribute('target', '_blank')
    await expect(play).toHaveAttribute('rel', /noreferrer/)

    const [instagramTab] = await Promise.all([context.waitForEvent('page'), play.click()])
    await instagramTab.waitForLoadState()
    expect(instagramTab.url()).toBe(REEL_URL)

    // The site itself stays on the Табата page and never loads Instagram's player.
    await expect(page.locator('main h1')).toHaveText('Табата')
    await expect(reelSection(page).locator('iframe')).toHaveCount(0)
  })

  test('has a link to watch the reel on Instagram', async ({ page }) => {
    await page.goto('/#/tabata')
    const link = reelSection(page).getByRole('link', { name: /Гледай в Instagram/ })
    await expect(link).toHaveAttribute('href', REEL_URL)
    await expect(link).toHaveAttribute('target', '_blank')
  })

  test('no sideways scrolling on the Табата page', async ({ page }) => {
    await page.goto('/#/tabata')
    await reelSection(page).scrollIntoViewIfNeeded()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test('other workout pages have no reel yet', async ({ page }) => {
    for (const slug of ['fitball', 'yoga', 'pilates', 'callanetics', 'folk-dance']) {
      await page.goto(`/#/${slug}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(reelSection(page)).toHaveCount(0)
    }
  })
})
