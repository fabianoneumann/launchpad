import { test, expect, type Page } from '@playwright/test'
import { loginAs, loginAsAdmin, API_BASE } from './helpers/auth'

// The states of the dashboard and of the profile (issue #93): waiting, reading error with
// "Tentar de novo" and no permission, the chart out of the Tab, the widths of the two
// sheets. Only the accounts of `apps/api/prisma/seed.ts` are used, no test here writes to
// the API, and where the page says the same sentence twice the test looks inside the region.

const FORBIDDEN = 'Você não tem permissão para acessar esta página'
const READ_ERROR = 'Não foi possível carregar os dados.'
const EMPTY = 'Nenhum resultado encontrado.'

const summary = (page: Page) => page.getByRole('region', { name: 'Resumo' })
const recent = (page: Page) => page.getByRole('region', { name: 'Usuários Recentes' })
const chart = (page: Page) => page.getByRole('region', { name: 'Novos usuários por mês' })
const retryIn = (region: ReturnType<typeof summary>) =>
  region.getByRole('button', { name: 'Tentar de novo' })

type Reading = 'stats' | 'recent' | 'profile'

function isReading(url: URL, reading: Reading) {
  if (url.origin !== API_BASE) return false
  if (reading === 'stats') return url.pathname === '/users/stats'
  if (reading === 'profile') return url.pathname === '/auth/me'
  return url.pathname === '/users' && url.searchParams.get('perPage') === '5'
}

/** Fails a reading with 500 until the returned switch is turned off. */
async function failReading(page: Page, reading: Reading) {
  const state = { failing: true, reads: 0 }
  await page.route(
    (url) => isReading(url, reading),
    async (route) => {
      if (route.request().method() !== 'GET' || !state.failing) return route.fallback()
      state.reads += 1
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
    },
  )
  return state
}

/** Holds a reading until the returned function is called. */
async function holdReading(page: Page, reading: Reading) {
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    (url) => isReading(url, reading),
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback()
      await held
      await route.fallback()
    },
  )
  return release
}

test.describe('Dashboard: os recentes e as palavras de perfil', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('os usuários recentes do seed estão numa linha da tabela', async ({ page }) => {
    const row = recent(page).getByRole('row').filter({ hasText: 'api-admin@test.com' })
    await expect(row).toHaveCount(1)
    await expect(row.getByRole('cell', { name: 'API Admin', exact: true })).toBeVisible()
    await expect(row.getByRole('cell', { name: 'api-admin@test.com' })).toBeVisible()
  })

  // Issue #82, item 2: this one does not fail before part 4 (part 2 had already traded the
  // badge for a word). It holds the measure.
  test('as palavras de perfil não têm fundo próprio, e a cor é a do texto ou a do texto apagado', async ({
    page,
  }) => {
    const table = recent(page).getByRole('table')
    await expect(table.getByText('Admin', { exact: true }).first()).toBeVisible()
    const read = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement)
      const probe = document.createElement('span')
      document.body.appendChild(probe)
      const colour = (token: string) => {
        probe.style.color = root.getPropertyValue(token)
        return getComputedStyle(probe).color
      }
      const allowed = [colour('--u-text'), colour('--u-muted')]
      probe.remove()
      const words = [...document.querySelectorAll('table td *')].filter(
        (el) =>
          el.children.length === 0 && ['Admin', 'Member', 'User'].includes(el.textContent ?? ''),
      )
      return {
        allowed,
        words: words.map((el) => ({
          text: el.textContent,
          colour: getComputedStyle(el).color,
          background: getComputedStyle(el).backgroundColor,
        })),
      }
    })
    expect(read.words.length).toBeGreaterThan(0)
    for (const word of read.words) {
      expect(word.background, word.text ?? '').toBe('rgba(0, 0, 0, 0)')
      expect(read.allowed, word.text ?? '').toContain(word.colour)
    }
  })

  test('o Tab não para no gráfico, e nada dentro dele é parada', async ({ page }) => {
    const section = chart(page)
    await expect(section.locator('svg')).toBeVisible()
    expect(await section.locator('[tabindex]:not([tabindex^="-"])').count()).toBe(0)

    // from the title to the end of the page, the focus never lands inside the chart
    await page.getByRole('heading', { level: 1, name: 'Dashboard' }).evaluate((title) => {
      title.setAttribute('tabindex', '-1')
      ;(title as HTMLElement).focus()
    })
    for (let stop = 0; stop < 12; stop += 1) {
      await page.keyboard.press('Tab')
      const where = await page.evaluate((name) => {
        const active = document.activeElement
        if (!active || active === document.body) return 'out'
        const region = [...document.querySelectorAll('section')].find(
          (el) =>
            document.getElementById(el.getAttribute('aria-labelledby') ?? '')?.textContent === name,
        )
        return region?.contains(active) ? 'chart' : 'page'
      }, 'Novos usuários por mês')
      expect(where).not.toBe('chart')
      if (where === 'out') break
    }

    // the drawing is out of the accessibility tree; the six pairs are read as text
    // (read from the DOM, hidden nodes included: a role query would skip what is hidden)
    await expect(section.locator('[role="application"]')).toHaveCount(0)
    const drawingHidden = await section
      .locator('svg.recharts-surface')
      .evaluate((svg) => svg.closest('[aria-hidden="true"]') !== null)
    expect(drawingHidden).toBe(true)
    expect(
      await section
        .locator('.recharts-tooltip-wrapper')
        .evaluate((tip) => tip.closest('[aria-hidden="true"]') !== null),
    ).toBe(true)
    await expect(section.getByRole('listitem')).toHaveText([
      'Nov: 12',
      'Dez: 19',
      'Jan: 8',
      'Fev: 24',
      'Mar: 17',
      'Abr: 31',
    ])
    await expect(section.getByText('Dados de exemplo')).toBeVisible()
  })

  test('a 1280 × 720, a ficha de resumo ocupa a metade da área de conteúdo, encostada à direita', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    const box = await summary(page).boundingBox()
    expect(box).not.toBeNull()
    expect(Math.abs(box!.width - 540)).toBeLessThanOrEqual(1)
    expect(Math.abs(box!.x + box!.width - 1280)).toBeLessThanOrEqual(1)
    expect(Math.abs(box!.y - 48)).toBeLessThanOrEqual(1)
    expect(Math.abs(box!.y + box!.height - 720)).toBeLessThanOrEqual(1)
    // the recent users take what is left, 24 px from the sheet, and nothing scrolls sideways
    const list = await recent(page).boundingBox()
    expect(Math.abs(list!.x - 224)).toBeLessThanOrEqual(1)
    expect(Math.abs(box!.x - (list!.x + list!.width) - 24)).toBeLessThanOrEqual(1)
    const page_ = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
    expect(page_.scroll).toBe(page_.client)
  })
})

test.describe('Dashboard: a leitura que espera, falha ou é negada', () => {
  test('com a resposta atrasada, o resumo e a tabela esperam, sem "—" e sem o vazio', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    const releaseStats = await holdReading(page, 'stats')
    const releaseRecent = await holdReading(page, 'recent')
    await page.goto('/dashboard')

    await expect(summary(page)).toHaveAttribute('aria-busy', 'true')
    await expect(summary(page).getByText('Total de Usuários')).toBeVisible()
    await expect(summary(page).getByText('—')).toHaveCount(0)
    await expect(recent(page).getByRole('table')).toHaveAttribute('aria-busy', 'true')
    await expect(recent(page).getByText(EMPTY)).toHaveCount(0)

    releaseStats()
    releaseRecent()
    await expect(summary(page)).not.toHaveAttribute('aria-busy', 'true')
    await expect(summary(page).getByRole('definition')).toHaveCount(4)
    await expect(
      recent(page).getByRole('row').filter({ hasText: 'api-admin@test.com' }),
    ).toHaveCount(1)
  })

  test('o 500 do resumo: a frase na ficha, e "Tentar de novo" traz os números sem reler os recentes', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    const stats = await failReading(page, 'stats')
    let recentReads = 0
    page.on('request', (request) => {
      if (request.method() === 'GET' && isReading(new URL(request.url()), 'recent'))
        recentReads += 1
    })
    await page.goto('/dashboard')

    await expect(summary(page).getByRole('alert')).toHaveText(READ_ERROR)
    await expect(summary(page).getByText('—')).toHaveCount(0)
    await expect(recent(page).getByRole('alert')).toHaveCount(0)
    const address = page.url()
    const readsBefore = recentReads

    stats.failing = false
    await retryIn(summary(page)).click()
    await expect(summary(page).getByRole('definition')).toHaveCount(4)
    await expect(summary(page).getByRole('alert')).toHaveCount(0)
    expect(page.url()).toBe(address)
    expect(recentReads).toBe(readsBefore)
  })

  test('o 500 dos recentes: a frase numa linha da tabela, e não o vazio; "Tentar de novo" traz as linhas', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    const reads = await failReading(page, 'recent')
    await page.goto('/dashboard')

    const table = recent(page).getByRole('table')
    await expect(table.getByRole('alert')).toHaveText(READ_ERROR)
    await expect(table.getByRole('columnheader')).toHaveCount(4)
    await expect(table.getByText(EMPTY)).toHaveCount(0)
    await expect(summary(page).getByRole('alert')).toHaveCount(0)

    // by the keyboard, the focus goes to the title while the table waits
    reads.failing = false
    const release = await holdReading(page, 'recent')
    await retryIn(recent(page)).focus()
    await page.keyboard.press('Enter')
    await expect(table).toHaveAttribute('aria-busy', 'true')
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeFocused()
    release()
    await expect(table.getByRole('row').filter({ hasText: 'api-admin@test.com' })).toHaveCount(1)
  })

  // issue #98, decision 15: the same sentence does not show twice
  test('MEMBER: a frase de quem não tem permissão uma vez só, sem botão, sem os recentes e sem o gráfico', async ({
    page,
  }) => {
    await loginAs(page, 'member@test.com', '123456')

    await expect(summary(page).getByRole('status')).toHaveText(FORBIDDEN)
    await expect(page.getByText(FORBIDDEN)).toHaveCount(1)
    await expect(recent(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
    await expect(summary(page).getByText('—')).toHaveCount(0)
    await expect(page.getByText(EMPTY)).toHaveCount(0)
    await expect(chart(page)).toHaveCount(0)
  })
})

test.describe('Perfil: a ficha, a espera e o erro de leitura', () => {
  const sheet = (page: Page) => page.locator('main .sheet-surface')

  test('a 1280 × 720, a ficha mede 1032 px, com as duas seções lado a lado', async ({ page }) => {
    await loginAsAdmin(page)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/profile')
    await expect(page.getByLabel('Nome')).toHaveValue('Admin E2E')

    const box = await sheet(page).boundingBox()
    expect(Math.abs(box!.width - 1032)).toBeLessThanOrEqual(1)
    const title = await page.getByRole('heading', { level: 1 }).boundingBox()
    expect(Math.abs(box!.x - title!.x)).toBeLessThanOrEqual(1)
    const name = await page.getByLabel('Nome').boundingBox()
    const current = await page.getByLabel('Senha atual').boundingBox()
    expect(Math.abs(name!.width - 476)).toBeLessThanOrEqual(1)
    expect(Math.abs(current!.width - 476)).toBeLessThanOrEqual(1)
    expect(Math.abs(current!.x - (name!.x + name!.width) - 32)).toBeLessThanOrEqual(1)
    expect(Math.abs(current!.y - name!.y)).toBeLessThanOrEqual(1)
    for (const field of [name, current]) expect(field!.height).toBe(40)
  })

  // issue #98, decision 16: only "Informações pessoais" waits; the change of password stands
  test('com a resposta atrasada, só "Informações pessoais" espera; a troca de senha fica usável; depois o formulário vem', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    const release = await holdReading(page, 'profile')
    await page.goto('/profile')

    const busy = sheet(page).locator('[aria-busy="true"]')
    await expect(busy).toHaveCount(1)
    await expect(busy.getByRole('heading', { level: 2 })).toHaveText('Informações pessoais')
    await expect(busy.locator('input')).toHaveCount(0)
    await expect(page.getByLabel('Senha atual')).toBeEditable()
    await expect(page.getByRole('button', { name: 'Alterar senha' })).toBeEnabled()
    await expect(sheet(page).getByRole('heading', { level: 2 })).toHaveCount(2)

    release()
    await expect(page.getByLabel('Nome')).toHaveValue('Admin E2E')
    await expect(sheet(page).locator('[aria-busy="true"]')).toHaveCount(0)
  })

  test('o 500 da leitura: a frase com "Tentar de novo", que traz o formulário', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    const reads = await failReading(page, 'profile')
    await page.goto('/profile')

    await expect(sheet(page).getByRole('alert')).toHaveText(READ_ERROR)
    await expect(page.getByLabel('Nome')).toHaveCount(0)
    // issue #98, decision 16: the change of password stands
    await expect(page.getByLabel('Senha atual')).toBeEditable()
    await expect(sheet(page).getByRole('heading', { level: 2 })).toHaveCount(2)
    const address = page.url()

    reads.failing = false
    await retryIn(sheet(page)).click()
    await expect(page.getByLabel('Nome')).toHaveValue('Admin E2E')
    await expect(sheet(page).getByRole('alert')).toHaveCount(0)
    expect(page.url()).toBe(address)
  })
})
