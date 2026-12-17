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

/** The contrast ratio of two colours as the browser computes them (`rgb(...)`), WCAG 2. */
function contrast(a: string, b: string) {
  const luminance = (colour: string) => {
    const [r, g, b] = colour
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((value) => {
        const c = Number(value) / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The reading of the users list answers late, by `ms`. */
async function slowList(page: Page, ms: number) {
  await page.route(
    (url) => url.port === '3333' && url.pathname === '/users',
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      await route.continue()
    },
  )
}

/**
 * Opens the list from the menu and samples every frame for 2.5 s: when a wait block was
 * first and last visible, and when the first row of data came, in ms from the click.
 */
async function openListWatchingTheWait(page: Page) {
  await page.evaluate(() => {
    const w = { t0: performance.now(), first: -1, last: -1, data: -1 }
    ;(window as unknown as { __wait: typeof w }).__wait = w
    const tick = () => {
      const now = performance.now() - w.t0
      const shown = [...document.querySelectorAll('[data-slot="skeleton"]')].some(
        (el) =>
          getComputedStyle(el).visibility === 'visible' && el.getBoundingClientRect().width > 0,
      )
      if (shown) {
        if (w.first < 0) w.first = now
        w.last = now
      }
      if (w.data < 0 && document.querySelector('[data-user-eye]')) w.data = now
      if (now < 2500) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
  await page.waitForTimeout(2600)
  return page.evaluate(
    () => (window as unknown as { __wait: { first: number; last: number; data: number } }).__wait,
  )
}

/**
 * The first reading on the API that `matches` answers 500, and so does the one the client
 * repeats by itself (`retry: 1`); the next ones go through.
 */
async function failsOnce(page: Page, matches: (url: URL) => boolean) {
  let calls = 0
  await page.route(
    (url) => url.port === '3333' && matches(url),
    async (route) => {
      calls += 1
      if (calls <= 2) await route.fulfill({ status: 500, json: { message: 'erro' } })
      else await route.continue()
    },
  )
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

  test.describe(`a espera, no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
      await loginAsAdmin(page)
      await page.setViewportSize({ width: 1440, height: 900 })
    })

    test('a resposta que chega em 200 ms não desenha espera nenhuma', async ({ page }) => {
      await slowList(page, 200)
      const wait = await openListWatchingTheWait(page)
      expect(wait.data).toBeGreaterThan(0)
      expect(wait.first, 'a espera apareceu').toBe(-1)
    })

    test('a resposta que chega em 650 ms: a espera aparece depois do atraso e fica o tempo mínimo', async ({
      page,
    }) => {
      await slowList(page, 650)
      const wait = await openListWatchingTheWait(page)
      expect(wait.first, 'a espera não apareceu').toBeGreaterThan(0)
      expect(wait.first).toBeGreaterThanOrEqual(350)
      // on screen at least the minimum time (500 ms), with a frame of margin
      expect(wait.last - wait.first).toBeGreaterThanOrEqual(470)
      expect(wait.data).toBeGreaterThan(wait.last)
    })

    test('o bloco de espera se vê contra o fundo da lista: 3:1 ou mais', async ({ page }) => {
      // the decision is of the light theme; the dark one stays as it is
      test.skip(theme === 'dark', 'só no claro')
      await slowList(page, 3000)
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      const block = page.locator('[data-slot="skeleton"]').first()
      await expect(block).toBeVisible()
      // the pulse changes the opacity: the colour is read without it
      const colour = await block.evaluate((el) => getComputedStyle(el).backgroundColor)
      const list = await tokenColour(page, '--u-list')
      expect(contrast(colour, list)).toBeGreaterThanOrEqual(3)
    })
  })

  test.describe(`o título depois de "Tentar de novo", no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
    })

    async function retryByKeyboard(page: Page) {
      const retry = page.getByRole('button', { name: 'Tentar de novo' })
      await retry.focus()
      await page.keyboard.press('Enter')
      const title = page.getByRole('heading', { level: 1 })
      await expect(title).toBeFocused()
      await expect(title).toHaveCSS('outline-style', 'none')
    }

    test('a lista: pelo teclado, o título recebe o foco sem o anel', async ({ page }) => {
      // the list, and not the five recent users of the dashboard
      await failsOnce(
        page,
        (url) => url.pathname === '/users' && url.searchParams.get('perPage') !== '5',
      )
      await loginAsAdmin(page)
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      await retryByKeyboard(page)
    })

    test('o dashboard: pelo teclado, o título recebe o foco sem o anel', async ({ page }) => {
      await failsOnce(page, (url) => url.pathname === '/users/stats')
      await loginAsAdmin(page)
      await retryByKeyboard(page)
    })

    test('o perfil: pelo teclado, o título recebe o foco sem o anel', async ({ page }) => {
      await loginAsAdmin(page)
      await failsOnce(page, (url) => url.pathname === '/auth/me')
      await page.goto('/profile')
      await retryByKeyboard(page)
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
