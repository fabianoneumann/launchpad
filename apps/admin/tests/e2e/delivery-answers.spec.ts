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
 * The list says it has `total` people, whatever the database holds: every page answers with
 * the people of the first one, late by `ms`. So the paging does not depend on how many
 * people the other tests created.
 */
async function listOfTotal(page: Page, total: number, ms = 0) {
  await page.route(
    (url) =>
      url.port === '3333' && url.pathname === '/users' && url.searchParams.get('perPage') !== '5',
    async (route) => {
      const url = new URL(route.request().url())
      url.searchParams.set('page', '1')
      const response = await route.fetch({ url: url.toString() })
      const body = await response.json()
      await new Promise((resolve) => setTimeout(resolve, ms))
      await route.fulfill({ response, json: { ...body, total } })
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

/** A write to the API that `matches` answers 500 after `ms`: nothing reaches the API. */
async function failsWrite(page: Page, method: string, matches: (url: URL) => boolean, ms = 400) {
  await page.route(
    (url) => url.port === '3333' && matches(url),
    async (route) => {
      if (route.request().method() !== method) return route.continue()
      await new Promise((resolve) => setTimeout(resolve, ms))
      await route.fulfill({ status: 500, json: { message: 'erro' } })
    },
  )
}

/** Samples every frame for `ms`: how many frames had the focus on the page (the body). */
async function framesOnTheBody(page: Page, ms: number) {
  return page.evaluate(
    (span) =>
      new Promise<number>((resolve) => {
        const t0 = performance.now()
        let count = 0
        const tick = () => {
          if (!document.activeElement || document.activeElement === document.body) count += 1
          if (performance.now() - t0 < span) requestAnimationFrame(tick)
          else resolve(count)
        }
        requestAnimationFrame(tick)
      }),
    ms,
  )
}

/** Presses `name` by the keyboard and returns it. */
async function pressByKeyboard(page: Page, name: string, scope = page.locator('body')) {
  const button = scope.getByRole('button', { name, exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  return button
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
      const colour = await block.evaluate((el) => getComputedStyle(el).backgroundColor)
      const list = await tokenColour(page, '--u-list')
      expect(contrast(colour, list)).toBeGreaterThanOrEqual(3)
      // review of issue #98 (C4): through the whole pulse, not only at its peak. The block
      // over the list, at the opacity it has at each sample, for 2 s (a pulse is 2 s long)
      const opacities = await block.evaluate(async (el) => {
        const seen: number[] = []
        const end = performance.now() + 2000
        while (performance.now() < end) {
          seen.push(Number(getComputedStyle(el).opacity))
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
        return seen
      })
      const [r, g, b] = colour.match(/[\d.]+/g)!.map(Number)
      const [lr, lg, lb] = list.match(/[\d.]+/g)!.map(Number)
      const lowest = Math.min(...opacities)
      const mix = (c: number, l: number) => Math.round(c * lowest + l * (1 - lowest))
      const valley = `rgb(${mix(r, lr)}, ${mix(g, lg)}, ${mix(b, lb)})`
      expect(contrast(valley, list), `opacidade mínima ${lowest}`).toBeGreaterThanOrEqual(3)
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

    // Decisions 6 and 7 in the list (review of issue #98, C2): the rows stay under the line
    // of the reading made again that failed, and its "Tentar de novo" that works takes the
    // focus to the title, as in the sheet, the dashboard and the profile.
    test('a lista: a releitura que falha mantém as linhas, e o "Tentar de novo" que dá certo leva o foco ao título', async ({
      page,
    }) => {
      await page.clock.install()
      await loginAsAdmin(page)
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      const rows = page.locator('[data-user-eye]')
      await expect(rows.first()).toBeVisible()
      const before = await rows.count()
      const isList = (url: URL) =>
        url.port === '3333' && url.pathname === '/users' && url.searchParams.get('perPage') !== '5'
      await page.route(isList, (route) => route.fulfill({ status: 500, json: { message: 'erro' } }))
      // a reading made again in the background: the data is old, and the window comes back
      await page.clock.fastForward('06:00')
      await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await expect(page.getByText('Não foi possível atualizar os dados.')).toBeVisible()
      await expect(rows).toHaveCount(before)

      await page.unroute(isList)
      await page.getByRole('button', { name: 'Tentar de novo' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText('Não foi possível atualizar os dados.')).toHaveCount(0)
      const title = page.getByRole('heading', { level: 1 })
      await expect(title).toBeFocused()
      await expect(title).toHaveCSS('outline-style', 'none')
      await expect(rows).toHaveCount(before)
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

  test.describe(`o foco do teclado, no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
      await loginAsAdmin(page)
    })

    test('trocar de página na lista: o foco fica no controle usado, e não cai na página', async ({
      page,
    }) => {
      // three pages of 10; from the second, "Próxima página" leads to the last one, where it
      // is disabled. Each reading answers late, so the footer leaves the page meanwhile.
      await listOfTotal(page, 30)
      await page.goto('/users?perPage=10&status=all&page=2')
      await expect(page.getByText('2 / 3')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Próxima página' })).toBeEnabled()
      await page.unrouteAll({ behavior: 'wait' })
      await listOfTotal(page, 30, 800)
      await page.getByRole('button', { name: 'Próxima página' }).focus()
      const sampling = framesOnTheBody(page, 1800)
      await page.keyboard.press('Enter')
      expect(await sampling, 'quadros com o foco na página').toBe(0)
      // on the last page the arrow used is disabled: the other one has the focus
      await expect(page.getByRole('button', { name: 'Página anterior' })).toBeFocused()
    })

    // review of issue #98: the dialog cannot be left while its request runs, so a request
    // the server never answers has to end: after 30 s it fails, and the sentence is said in
    // the dialog, which can then be closed
    test('o pedido que não responde termina em erro dentro de "Alterar Perfil"', async ({
      page,
    }) => {
      test.skip(theme === 'dark', 'o tempo do pedido não depende do tema')
      test.setTimeout(90_000)
      await page.route(
        (url) => url.port === '3333' && /^\/users\/[^/]+\/role$/.test(url.pathname),
        () => new Promise<void>(() => {}),
      )
      // this block runs with the session of the admin already open
      await page.goto('/users')
      await page
        .getByRole('row', { name: /member@test\.com/ })
        .getByRole('link', { name: 'Ver detalhes' })
        .click()
      const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
      await sheet.getByRole('button', { name: 'Alterar Perfil' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('combobox').click()
      await page.getByRole('option', { name: 'Admin' }).click()
      await dialog.getByRole('button', { name: 'Confirmar' }).click()
      await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
      await expect(dialog.getByRole('alert')).toHaveText('Erro ao alterar perfil', {
        timeout: 40_000,
      })
      await dialog.getByRole('button', { name: 'Cancelar' }).click()
      await expect(dialog).toHaveCount(0)
    })

    // review of issue #98 (C3): the page asked for fails, and the footer leaves with the
    // focus on its arrow: the focus goes to the title, not to the page
    test('trocar de página e a leitura falhar: o foco vai ao título, e não cai na página', async ({
      page,
    }) => {
      await listOfTotal(page, 30)
      await page.goto('/users?perPage=10&status=all&page=1')
      await expect(page.getByText('1 / 3')).toBeVisible()
      await page.route(
        (url) =>
          url.port === '3333' && url.pathname === '/users' && url.searchParams.get('page') === '2',
        (route) => route.fulfill({ status: 500, json: { message: 'erro' } }),
      )
      await page.getByRole('button', { name: 'Próxima página' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText('Não foi possível carregar os dados.')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    })

    // extras of decision 8: the button disabled while a submission runs gave the focus to
    // the page when the submission failed
    test('extra: a edição da ficha que falha devolve o foco a "Salvar"', async ({ page }) => {
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      await page
        .getByRole('row', { name: /member@test\.com/ })
        .getByRole('link', { name: 'Ver detalhes' })
        .click()
      const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
      await pressByKeyboard(page, 'Editar', sheet)
      await expect(sheet.getByLabel('Nome')).toBeFocused()
      await failsWrite(page, 'PATCH', (url) => /^\/users\/[^/]+$/.test(url.pathname))
      const save = await pressByKeyboard(page, 'Salvar', sheet)
      await expect(sheet.getByRole('alert')).toHaveText('Erro ao atualizar usuário')
      await expect(save).toBeFocused()
    })

    test('extra: salvar o nome no perfil que falha devolve o foco ao botão', async ({ page }) => {
      await page.goto('/profile')
      await expect(page.getByLabel('Nome')).not.toHaveValue('')
      await failsWrite(page, 'PATCH', (url) => url.pathname === '/auth/me')
      const save = await pressByKeyboard(page, 'Salvar alterações')
      await expect(page.getByRole('alert')).toHaveText('Erro ao atualizar perfil')
      await expect(save).toBeFocused()
    })

    test('extra: a exclusão que falha devolve o foco a "Excluir" do diálogo', async ({ page }) => {
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      await failsWrite(page, 'DELETE', (url) => /^\/users\/[^/]+$/.test(url.pathname))
      await page
        .getByRole('row', { name: /member@test\.com/ })
        .getByRole('button', { name: 'Excluir' })
        .click()
      const dialog = page.getByRole('alertdialog')
      const confirm = await pressByKeyboard(page, 'Excluir', dialog)
      await expect(dialog.getByRole('alert')).toHaveText('Erro ao excluir usuário')
      await expect(confirm).toBeFocused()
    })
  })

  test.describe(`a lista de usuários, no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
      await loginAsAdmin(page)
    })

    test('de 1024 a 1151 px a tabela cabe, sem rolar de lado', async ({ page }) => {
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      await expect(page.locator('[data-user-eye]').first()).toBeVisible()
      for (const width of [1024, 1100, 1151, 1152, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        const box = await page
          .locator('.users-list [data-slot="table-container"]')
          .evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
        expect(box.scroll, `a ${width} px`).toBeLessThanOrEqual(box.client)
        const page_ = await page.evaluate(() => document.documentElement.scrollWidth)
        expect(page_, `a ${width} px`).toBeLessThanOrEqual(width)
      }
    })

    test('a lixeira fica na cor do texto; em perigo só com o ponteiro em cima ou no foco do teclado', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      const text = await tokenColour(page, '--u-text')
      const danger = await tokenColour(page, '--u-danger')
      const trash = page
        .getByRole('row', { name: /member@test\.com/ })
        .getByRole('button', { name: 'Excluir' })
      await expect(trash).toHaveCSS('color', text)
      await trash.hover()
      await expect(trash).toHaveCSS('color', danger)
      await page.mouse.move(0, 0)
      await expect(trash).toHaveCSS('color', text)
      // by the keyboard: Tab from the eye of the same row reaches it
      await page
        .getByRole('row', { name: /member@test\.com/ })
        .getByRole('link', { name: 'Ver detalhes' })
        .focus()
      await page.keyboard.press('Tab')
      await expect(trash).toBeFocused()
      await expect(trash).toHaveCSS('color', danger)
    })

    test('na própria conta, os desligados têm o contorno visível: 3:1 ou mais contra o fundo', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      const own = page.getByRole('row', { name: /admin-login@test\.com/ })
      const trash = own.getByRole('button', { name: 'Excluir' })
      await expect(trash).toBeDisabled()
      const list = await tokenColour(page, '--u-list')
      const ring = await trash.evaluate((el) => {
        const shadow = getComputedStyle(el).boxShadow
        return shadow.match(/rgba?\([^)]*\)/)?.[0] ?? 'none'
      })
      expect(ring, 'a lixeira desligada sem contorno').not.toBe('none')
      expect(contrast(ring, list)).toBeGreaterThanOrEqual(3)

      await own.getByRole('link', { name: 'Ver detalhes' }).click()
      const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
      const ground = await tokenColour(page, '--u-sheet')
      for (const name of ['Alterar Perfil', 'Excluir']) {
        const button = sheet.getByRole('button', { name, exact: true })
        await expect(button).toBeDisabled()
        const border = await button.evaluate((el) => getComputedStyle(el).borderTopColor)
        expect(contrast(border, ground), name).toBeGreaterThanOrEqual(3)
      }
    })
  })

  test.describe(`as cores pontuais, no tema ${theme === 'dark' ? 'escuro' : 'claro'}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme)
    })

    test('o diálogo branco se separa da ficha velada: 3:1 ou mais no claro', async ({ page }) => {
      test.skip(theme === 'dark', 'o escuro fica como está')
      await loginAsAdmin(page)
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.locator('aside .app-menu').getByRole('link', { name: 'Usuários' }).click()
      await page
        .getByRole('row', { name: /member@test\.com/ })
        .getByRole('link', { name: 'Ver detalhes' })
        .click()
      const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
      await sheet.getByRole('button', { name: 'Alterar Perfil' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      // the dialog against the sheet seen through the veil: the veil composed over the sheet
      const [dialog, under] = await page.evaluate(() => {
        const colour = (value: string) => {
          const probe = document.createElement('i')
          probe.style.color = value
          document.body.appendChild(probe)
          const rgb = getComputedStyle(probe).color
          probe.remove()
          return rgb.match(/[\d.]+/g)!.map(Number)
        }
        const [vr, vg, vb, va] = colour('var(--u-veil)')
        const [sr, sg, sb] = colour('var(--u-sheet)')
        const mix = (v: number, s: number) => Math.round(v * va + s * (1 - va))
        const dialogBg = getComputedStyle(
          document.querySelector('[role="dialog"]')!,
        ).backgroundColor
        return [dialogBg, `rgb(${mix(vr, sr)}, ${mix(vg, sg)}, ${mix(vb, sb)})`]
      })
      expect(contrast(dialog, under)).toBeGreaterThanOrEqual(3)
      // review of issue #98: the decision measures the edge, and the 1 px line of the edge
      // reads against the veiled sheet too
      const edge = await page
        .getByRole('dialog')
        .evaluate((el) => getComputedStyle(el).borderTopColor)
      expect(contrast(edge, under)).toBeGreaterThanOrEqual(3)
    })

    test('o gráfico: no claro, o contorno das barras na cor do texto; no escuro, a faixa sob o ponteiro se vê contra a ficha', async ({
      page,
    }) => {
      await loginAsAdmin(page)
      await page.setViewportSize({ width: 1440, height: 900 })
      const bar = page.locator('.recharts-bar-rectangle path').first()
      await expect(bar).toBeVisible()
      const text = await tokenColour(page, '--u-text')
      const muted = await tokenColour(page, '--u-muted')
      const stroke = await bar.evaluate((el) => getComputedStyle(el).stroke)
      expect(stroke).toBe(theme === 'light' ? text : muted)

      // the outline has no fill: the pointer goes to the middle of the bar
      const box = (await bar.boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      const cursor = page.locator('.recharts-tooltip-cursor')
      await expect(cursor).toBeVisible()
      const line = await cursor.evaluate((el) => getComputedStyle(el).stroke)
      // review of issue #98 (C5): the band is drawn on whole pixels, so its sides hold the
      // contrast of its line and are not smeared over two pixels
      await expect(cursor).toHaveAttribute('shape-rendering', 'crispEdges')
      if (theme === 'dark') {
        const sheet = await tokenColour(page, '--u-sheet')
        expect(line).not.toBe('none')
        expect(contrast(line, sheet)).toBeGreaterThanOrEqual(3)
      } else {
        expect(['none', 'rgba(0, 0, 0, 0)', 'transparent']).toContain(line)
      }
    })

    test('a ficha de entrada: a linha fina na borda só no escuro', async ({ page }) => {
      await page.goto('/login')
      const sheet = page.locator('.entry-sheet')
      await expect(sheet).toBeVisible()
      const shadow = await sheet.evaluate((el) => getComputedStyle(el).boxShadow)
      if (theme === 'dark') {
        const edge = await tokenColour(page, '--u-sheet-edge')
        expect(shadow).toContain(edge)
        expect(shadow).toContain('inset')
        expect(contrast(edge, await tokenColour(page, '--u-drawer'))).toBeGreaterThanOrEqual(3)
      } else {
        expect(shadow).toBe('none')
      }
    })

    test('"Sem permissão" e "Página não encontrada" com o cabeçalho "launchpad", no lugar de sempre', async ({
      page,
    }) => {
      for (const path of ['/403', '/nao-existe']) {
        await page.goto(path)
        const brand = page.locator('.entry-sheet .entry-brand-name')
        await expect(brand).toHaveText('launchpad')
        const title = await page.getByRole('heading', { level: 1 }).boundingBox()
        const box = await brand.boundingBox()
        expect(box!.y).toBeLessThan(title!.y)
        expect(Math.abs(box!.x - title!.x)).toBeLessThanOrEqual(1)
      }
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

// Decision 14: the dashboard stacks under 1280 px (the title, the summary, the recent users,
// in this order), side by side from 1280 px up, and the table never narrows as the window
// grows. Both themes draw the same layout: it is measured once.
test.describe('o dashboard, por largura de janela', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  async function layout(page: Page, width: number) {
    await page.setViewportSize({ width, height: 900 })
    const summary = page.getByRole('region', { name: 'Resumo' })
    const table = page.locator('.dashboard-recent-table table')
    await expect(table.locator('tbody tr').first()).toBeVisible()
    const title = (await page.getByRole('heading', { level: 1, name: 'Dashboard' }).boundingBox())!
    const s = (await summary.boundingBox())!
    const t = (await table.boundingBox())!
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    return { title, s, t, sideways }
  }

  test('abaixo de 1280 px empilha: o título, o resumo e a tabela, nessa ordem', async ({
    page,
  }) => {
    for (const width of [1024, 1100, 1279]) {
      const { title, s, t, sideways } = await layout(page, width)
      expect(s.y, `a ${width}`).toBeGreaterThan(title.y + title.height - 1)
      expect(t.y, `a ${width}`).toBeGreaterThan(s.y + s.height - 1)
      // the summary has the width of the table, in the column of the content
      expect(Math.abs(s.x - t.x), `a ${width}`).toBeLessThanOrEqual(1)
      expect(sideways, `a ${width}`).toBe(false)
    }
  })

  test('de 1280 px para cima, lado a lado, e a tabela não estreita quando a janela cresce', async ({
    page,
  }) => {
    let last = 0
    for (const width of [1280, 1300, 1431, 1432, 1439, 1440, 1600, 1823, 1824, 1919, 1920, 2560]) {
      const { s, t, sideways } = await layout(page, width)
      expect(s.x, `a ${width}`).toBeGreaterThan(t.x + t.width)
      expect(Math.round(s.x + s.width), `a ${width}`).toBe(width)
      expect(t.width, `a ${width}`).toBeGreaterThanOrEqual(last - 0.5)
      expect(sideways, `a ${width}`).toBe(false)
      last = t.width
    }
  })
})

// "Pronto quando" of issue #98: from 320 to 2560 px nothing scrolls sideways, on every screen
// of the panel and of the entry.
test('de 320 a 2560 px nada rola de lado, em nenhuma tela', async ({ page }) => {
  test.setTimeout(120_000)
  const widths = [320, 390, 768, 1023, 1024, 1100, 1151, 1152, 1279, 1280, 1439, 1440, 1920, 2560]
  const sideways = async (where: string) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      // the chart measures its box by a resize observer: the poll gives it its frame
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
          message: `${where} a ${width} px`,
          timeout: 2000,
        })
        .toBeLessThanOrEqual(0)
    }
  }
  for (const path of ['/login', '/forgot-password', '/403', '/nao-existe']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await sideways(path)
  }
  await loginAsAdmin(page)
  for (const path of ['/dashboard', '/users', '/profile']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await sideways(path)
  }
  await page.goto('/users')
  await page
    .getByRole('row', { name: /member@test\.com/ })
    .getByRole('link', { name: 'Ver detalhes' })
    .click()
  await expect(page.getByRole('region', { name: 'Ficha do usuário' })).toBeVisible()
  await sideways('a ficha')
})
