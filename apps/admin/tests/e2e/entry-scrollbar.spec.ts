import { test, expect } from '@playwright/test'

// The browser of the tests hides the scrollbar, and with it hidden the sheet never moves.
// Here it is shown, as in a browser with the classic bar, which takes width from the page
// when the page starts to scroll. A file of its own: the launch option is of the worker.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test.describe('a ficha de entrada, com a barra de rolagem clássica', () => {
  for (const width of [1366, 1024]) {
    test(`a ${width} × 600, a ficha não anda de lado quando a validação faz a página rolar`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 600 })
      await page.goto('/login')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)

      const sheet = page.locator('.entry-sheet')
      const scrolls = () =>
        page.evaluate(
          () => document.documentElement.scrollHeight > document.documentElement.clientHeight,
        )
      const atRest = await sheet.boundingBox()
      expect(await scrolls(), 'at rest the page does not scroll').toBe(false)

      await page.getByRole('button', { name: 'Entrar' }).click()
      await expect(page.getByText('E-mail inválido')).toBeVisible()
      expect(await scrolls(), 'with the two field messages the page scrolls').toBe(true)
      // the bar is the classic one: it takes width from the page
      const bar = await page.evaluate(
        () => window.innerWidth - document.documentElement.clientWidth,
      )
      expect(bar).toBeGreaterThan(0)

      const withMessages = await sheet.boundingBox()
      expect(Math.abs(withMessages!.x - atRest!.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(withMessages!.y - atRest!.y)).toBeLessThanOrEqual(0.5)
    })
  }
})
