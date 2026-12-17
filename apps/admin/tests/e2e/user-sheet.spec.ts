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

  test('a 1920 px, em /users, o e-mail comum não quebra a linha', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 })
    await loginAsAdmin(page)
    await page.goto('/users')
    await expect(seedRows(page).first()).toBeVisible()

    const heights = await rowHeights(page)
    expect(heights.length).toBeGreaterThan(3)
    expect(Math.max(...heights)).toBeLessThanOrEqual(33)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  // issue #98, decision 9: from 1024 to 1151 px the columns narrow until the table fits, and
  // an address that does not fit wraps, on two lines at most
  test('a 1024 px, em /users, a tabela cabe sem rolar de lado, e o e-mail comum cabe em duas linhas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 })
    await loginAsAdmin(page)
    await page.goto('/users')
    await expect(seedRows(page).first()).toBeVisible()

    const heights = await rowHeights(page)
    expect(heights.length).toBeGreaterThan(3)
    expect(Math.max(...heights)).toBeLessThanOrEqual(55)
    expect(
      await page
        .locator('table')
        .evaluate((table) => table.parentElement!.scrollWidth <= table.parentElement!.clientWidth),
    ).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test('a 390 px, o registro se reagrupa na própria linha, sem rolagem lateral', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await loginAsAdmin(page)
    await page.goto('/users')
    await expect(seedRows(page).first()).toBeVisible()

    // nothing scrolls sideways: neither the page nor the container of the table
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(
      await page
        .locator('table')
        .evaluate((table) => table.parentElement!.scrollWidth <= table.parentElement!.clientWidth),
    ).toBe(true)

    // the tree is the same: one row per record, found by its e-mail, with its two controls
    const row = page.getByRole('row', { name: /member@test\.com/ })
    await expect(row).toHaveCount(1)
    await expect(row.getByRole('link', { name: 'Ver detalhes' })).toBeVisible()
    await expect(row.getByRole('button', { name: 'Excluir' })).toBeVisible()
    await expect(page.getByRole('columnheader')).toHaveCount(8)
    // the label drawn before a value is not part of the name of the cell
    await expect(row.getByRole('cell', { name: 'Member', exact: true })).toHaveCount(1)
    await expect(row.getByRole('cell', { name: 'member@test.com', exact: true })).toHaveCount(1)
    // and it is drawn: each of the four pairs shows the name of its column
    const labels = await row.evaluate((tr) =>
      [3, 4, 5, 6].map((i) => getComputedStyle(tr.children[i], '::before').content),
    )
    expect(labels.map((label) => label.match(/^"([^"]*)"/)?.[1])).toEqual([
      'Perfil',
      'Validado',
      'Status',
      'Criado em',
    ])

    // an ordinary e-mail stays on one line, under the name and over the role
    const boxes = await seedRows(page).evaluateAll((rows) =>
      rows.map((tr) => {
        const top = (i: number) => tr.children[i].getBoundingClientRect()
        return { email: top(2).height, name: top(1).bottom, emailTop: top(2).top, role: top(3).top }
      }),
    )
    expect(boxes.length).toBeGreaterThan(3)
    for (const box of boxes) {
      expect(box.email).toBeLessThanOrEqual(23)
      expect(box.emailTop).toBeGreaterThanOrEqual(box.name - 6)
      expect(box.role).toBeGreaterThanOrEqual(box.emailTop + box.email - 0.5)
    }
  })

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

// What was decided with the piece in view (2026-12-16), which only the screen shows.
test.describe('The sheet as decided at the stop', () => {
  const luminance = (rgb: string) => {
    const [r, g, b] = rgb
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((v) => {
        const c = Number(v) / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  async function openMemberByAddress(page: Page, theme: 'dark' | 'light') {
    await page.addInitScript((t) => localStorage.setItem('admin-theme', t), theme)
    await page.setViewportSize({ width: 1440, height: 900 })
    await loginAsAdmin(page)
    await page.goto('/users')
    const href = await page
      .getByRole('row', { name: /member@test\.com/ })
      .getByRole('link', { name: 'Ver detalhes' })
      .getAttribute('href')
    // a full load of the address: the memory of the list is empty
    await page.goto(href!)
    const sheet = page.getByRole('region', { name: 'Ficha do usuário' })
    await expect(sheet.getByRole('heading', { level: 1, name: 'Member User' })).toBeFocused()
    return sheet
  }

  test('aberta pelo endereço, a lista vem por baixo, a 32 px e em Alegreya Sans', async ({
    page,
  }) => {
    await openMemberByAddress(page, 'dark')
    await expect(page).toHaveURL(/\/users\/[0-9a-f-]+$/)

    const row = page.getByRole('row', { name: /member@test\.com/ })
    await expect(row).toHaveClass(/users-row-open/)
    expect((await row.boundingBox())!.height).toBe(32)
    const font = await row.evaluate((el) => getComputedStyle(el).fontFamily)
    expect(font).toMatch(/^"?Alegreya Sans/)
    expect(await page.evaluate(() => document.fonts.check('16px "Alegreya Sans"'))).toBe(true)
  })

  test('no escuro, a ficha coberta tem uma linha clara na borda esquerda; no claro, não', async ({
    page,
  }) => {
    const sheet = await openMemberByAddress(page, 'dark')
    const read = () =>
      sheet.evaluate((el) => ({
        shadow: getComputedStyle(el).boxShadow,
        list: getComputedStyle(el.closest('.users-stage')!).backgroundColor,
        openRow: getComputedStyle(document.querySelector('.users-row-open')!).backgroundColor,
      }))

    const dark = await read()
    const line = dark.shadow.match(/(rgba?\([^)]+\)) 1px 0px 0px 0px inset/)
    expect(line, dark.shadow).not.toBeNull()
    // non-text contrast against what is under the sheet: the list and the open row
    expect(contrast(line![1], dark.list)).toBeGreaterThanOrEqual(3.5)
    expect(contrast(line![1], dark.openRow)).toBeGreaterThanOrEqual(3.5)

    await page.evaluate(() => localStorage.setItem('admin-theme', 'light'))
    await page.addInitScript(() => localStorage.setItem('admin-theme', 'light'))
    await page.reload()
    await expect(sheet.getByRole('heading', { level: 1 })).toBeFocused()
    expect((await read()).shadow).not.toContain('inset')
  })

  test('o título recebe o foco sem anel; os controles seguem com o anel', async ({ page }) => {
    const sheet = await openMemberByAddress(page, 'dark')
    const title = sheet.getByRole('heading', { level: 1 })
    expect(await title.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')

    await page.keyboard.press('Tab')
    const back = sheet.getByRole('link', { name: 'Voltar' })
    await expect(back).toBeFocused()
    expect(await back.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
    expect(await back.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('2px')
  })

  test('com a edição mudada, o olho de outra pessoa pergunta antes de descartar', async ({
    page,
  }) => {
    const sheet = await openMemberByAddress(page, 'dark')
    const address = page.url()
    await sheet.getByRole('button', { name: 'Editar' }).click()
    await sheet.getByLabel('Nome').fill('Member User mudado')

    const otherEye = page
      .getByRole('row', { name: /user@test\.com/ })
      .getByRole('link', { name: 'Ver detalhes' })
    await otherEye.click()
    const ask = page.getByRole('alertdialog', { name: 'Descartar as alterações?' })
    await ask.getByRole('button', { name: 'Continuar editando' }).click()
    await expect(ask).toHaveCount(0)
    expect(page.url()).toBe(address)
    await expect(sheet.getByLabel('Nome')).toHaveValue('Member User mudado')

    await otherEye.click()
    await ask.getByRole('button', { name: 'Descartar' }).click()
    await expect(sheet.getByRole('heading', { level: 1, name: 'Regular User' })).toBeFocused()
    await expect(sheet.getByLabel('Nome')).toHaveCount(0)
  })
})
