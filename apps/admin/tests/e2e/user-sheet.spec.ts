import { test, expect, type Page } from '@playwright/test'
import { loginAsAdmin } from './helpers/auth'

// The user sheet over the list, at the default window of this suite (1280 px: covered).
test.describe('User sheet over the list', () => {
  test('abre pela lista, troca de pessoa pelo olho e volta com os filtros', async ({ page }) => {
    expect(page.viewportSize()?.width).toBe(1280)

    await loginAsAdmin(page)
    await page.goto('/users')

    // filtra por perfil: o estado da lista mora no endereço de /users
    await page.getByRole('combobox').filter({ hasText: 'Todos' }).click()
    await page.getByRole('option', { name: 'Admin' }).click()
    await expect(page).toHaveURL(/role=ADMIN/)
    await expect(page.getByRole('row', { name: /logout@test\.com/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /member@test\.com/ })).toHaveCount(0)

    // abre pela lista: a ficha é uma região, e o endereço do detalhe não ganha parâmetro
    await page
      .getByRole('row', { name: /logout@test\.com/ })
      .getByRole('link', { name: 'Ver detalhes' })
      .click()
    await expect(page).toHaveURL(/\/users\/[0-9a-f-]+$/)
    const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
    await expect(sheet.getByRole('heading', { level: 1, name: 'Logout Test' })).toBeFocused()
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Excluir' })).toHaveCount(1)

    // a lista segue por baixo, com o filtro, e a linha de origem marcada
    await expect(page.getByRole('row', { name: /logout@test\.com/ })).toHaveClass(/users-row-open/)
    await expect(page.getByRole('row', { name: /member@test\.com/ })).toHaveCount(0)

    // troca de pessoa pelo olho de outra linha, sem passar pela lista
    await page
      .getByRole('row', { name: /password-change@test\.com/ })
      .getByRole('link', { name: 'Ver detalhes' })
      .click()
    await expect(sheet.getByRole('heading', { level: 1, name: 'Password Change' })).toBeFocused()
    await expect(page).toHaveURL(/\/users\/[0-9a-f-]+$/)

    // "Voltar" devolve os filtros, e o foco volta ao olho da linha da pessoa
    await sheet.getByRole('link', { name: 'Voltar' }).click()
    await expect(page).toHaveURL(/\/users\?.*role=ADMIN/)
    await expect(page).toHaveURL(/status=active/)
    await expect(
      page
        .getByRole('row', { name: /password-change@test\.com/ })
        .getByRole('link', { name: 'Ver detalhes' }),
    ).toBeFocused()
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeVisible()
  })
})

// The columns of the list, which only the screen shows: an ordinary e-mail stays on one
// line, and at 1440 px the covered sheet leaves the eye, "Nome", "Email" and "Perfil" in view.
test.describe('Columns of the users list', () => {
  // Only the fixed accounts of the seed: the other specs create accounts with longer
  // addresses while this one runs.
  const SEED_EMAILS = [
    'admin-login@test.com',
    'member@test.com',
    'user@test.com',
    'password-change@test.com',
    'logout@test.com',
    'api-admin@test.com',
  ]
  const seedRows = (page: Page) =>
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: new RegExp(`^(${SEED_EMAILS.join('|')})$`) }),
    })

  async function rowHeights(page: Page) {
    return seedRows(page).evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height))
  }

  for (const width of [390, 1024, 1920]) {
    test(`a ${width} px, em /users, o e-mail comum não quebra a linha`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await loginAsAdmin(page)
      await page.goto('/users')
      await expect(seedRows(page).first()).toBeVisible()

      const heights = await rowHeights(page)
      expect(heights.length).toBeGreaterThan(3)
      expect(Math.max(...heights)).toBeLessThanOrEqual(33)
      // the table scrolls in its own container: the page never scrolls sideways
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      )
    })
  }

  test('a 1440 px, sob a ficha coberta, "Perfil" e os e-mails ficam à vista', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await loginAsAdmin(page)
    await page.goto('/users')
    await page
      .getByRole('row', { name: /member@test\.com/ })
      .getByRole('link', { name: 'Ver detalhes' })
      .click()
    const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
    await expect(sheet.getByRole('heading', { level: 1, name: 'Member User' })).toBeFocused()

    const sheetLeft = (await sheet.boundingBox())!.x
    const rightEdges = await page.evaluate((seedEmails) => {
      const edge = (el: Element) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect().right
      }
      const rows = [...document.querySelectorAll('tbody tr')].filter((r) =>
        seedEmails.includes(r.children[2]?.textContent ?? ''),
      )
      return {
        head: edge([...document.querySelectorAll('thead th')][3]),
        emails: rows.map((r) => edge(r.children[2])),
        roles: rows.map((r) => r.children[3].firstElementChild!.getBoundingClientRect().right),
      }
    }, SEED_EMAILS)
    expect(rightEdges.emails.length).toBeGreaterThan(3)
    expect(rightEdges.head).toBeLessThanOrEqual(sheetLeft)
    expect(Math.max(...rightEdges.emails)).toBeLessThanOrEqual(sheetLeft)
    expect(Math.max(...rightEdges.roles)).toBeLessThanOrEqual(sheetLeft)
    expect(Math.max(...(await rowHeights(page)))).toBeLessThanOrEqual(33)
  })
})
