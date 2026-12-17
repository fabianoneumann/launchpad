import { test, expect, type Page } from '@playwright/test'
import { loginAsAdmin } from './helpers/auth'

// The answers of the person who asked for the screens to the delivery of the redesign
// (issue #98): what only a browser measures (the place of a text, a computed colour, a
// width). Only the accounts of `apps/api/prisma/seed.ts` are used, and no test here writes
// to the API.

const THEMES = ['dark', 'light'] as const

async function useTheme(page: Page, theme: (typeof THEMES)[number]) {
  await page.addInitScript((value) => localStorage.setItem('admin-theme', value), theme)
}

/** The value of a token of `styles/tokens.css` on the page, as the browser computes a colour. */
async function tokenColour(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('i')
    probe.style.color = `var(${name})`
    document.body.appendChild(probe)
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  }, token)
}

for (const theme of THEMES) {
  test.describe(`os formulários, no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
    })

    test('no campo com erro, o nome do campo fica na cor de sempre; o contorno e a mensagem vão para o perigo', async ({
      page,
    }) => {
      await page.goto('/login')
      await page.getByRole('button', { name: /entrar/i }).click()
      const message = page.getByText('E-mail inválido')
      await expect(message).toBeVisible()
      const muted = await tokenColour(page, '--u-muted')
      const danger = await tokenColour(page, '--u-danger')
      const label = page.locator('label', { hasText: 'E-mail' })
      await expect(label).toHaveCSS('color', muted)
      await expect(page.getByLabel('E-mail')).toHaveCSS('border-top-color', danger)
      await expect(message).toHaveCSS('color', danger)
    })
  })

  test.describe(`a moldura, no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
      await loginAsAdmin(page)
    })

    test('"Em breve" fica na linha de baixo do nome, e o menu segue com 200 px', async ({
      page,
    }) => {
      for (const width of [1440, 1024]) {
        await page.setViewportSize({ width, height: 900 })
        const menu = page.locator('aside .app-menu')
        await expect(menu).toBeVisible()
        expect((await menu.boundingBox())!.width).toBe(200)
        for (const name of ['Relatórios', 'Pagamentos']) {
          const item = menu.locator('.menu-item[data-soon]', { hasText: name })
          const label = (await item.getByText(name, { exact: true }).boundingBox())!
          const soon = (await item.getByText('Em breve').boundingBox())!
          expect(soon.y, `${name} a ${width}`).toBeGreaterThanOrEqual(label.y + label.height - 1)
          expect(soon.x, `${name} a ${width}`).toBe(label.x)
        }
      }
    })
  })
}
