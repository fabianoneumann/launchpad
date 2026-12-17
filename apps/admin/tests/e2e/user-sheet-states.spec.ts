import { test, expect, type APIRequestContext, type Page, type Route } from '@playwright/test'
import {
  loginAs,
  loginAsAdmin,
  API_BASE,
  API_ADMIN_EMAIL,
  API_ADMIN_PASSWORD,
} from './helpers/auth'

// The states of the user sheet (issue #91): waiting, reading error, no permission and
// "not available". Only the accounts of `apps/api/prisma/seed.ts` are used. Where the page
// may say the same sentence twice (the list under the sheet and the sheet), the test looks
// inside the region of the sheet.

const SHEET = 'Ficha do usuário'
const UNAVAILABLE = 'Este usuário não está disponível.'
const FORBIDDEN = 'Você não tem permissão para acessar esta página'
const READ_ERROR = 'Não foi possível carregar os dados.'

const sheet = (page: Page) => page.getByRole('region', { name: SHEET })

async function apiToken(request: APIRequestContext) {
  const res = await request.post(`${API_BASE}/auth/admin/login`, {
    data: { email: API_ADMIN_EMAIL, password: API_ADMIN_PASSWORD },
  })
  return (await res.json()).token as string
}

async function userIdByEmail(request: APIRequestContext, email: string) {
  const token = await apiToken(request)
  const res = await request.get(`${API_BASE}/users`, {
    headers: { Authorization: `Bearer ${token}` },
    params: { search: email, showDeleted: 'true' },
  })
  const { users } = await res.json()
  return users[0].id as string
}

/** Only the reading of the sheet: a GET of the API whose path is `/users/<id>` (the page has the same path). */
function isSheetReading(route: Route) {
  const request = route.request()
  return (
    request.method() === 'GET' &&
    request.url().startsWith(API_BASE) &&
    /^\/users\/[^/]+$/.test(new URL(request.url()).pathname)
  )
}

async function expectNoRecord(page: Page) {
  await expect(sheet(page).locator('dl')).toHaveCount(0)
  await expect(
    sheet(page).getByRole('button', { name: /^(Editar|Alterar Perfil|Excluir)$/ }),
  ).toHaveCount(0)
  await expect(sheet(page)).not.toContainText('—')
  await expect(sheet(page)).not.toContainText('...')
}

test.describe('a ficha sem registro para mostrar', () => {
  test('pelo olho da pessoa excluída: "Este usuário não está disponível.", com a trilha e "Voltar"', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    await page.goto('/users?page=1&perPage=20&status=deleted')
    await page
      .getByRole('row', { name: /deleted@test\.com/ })
      .getByRole('link', { name: 'Ver detalhes' })
      .click()

    await expect(sheet(page).getByText(UNAVAILABLE)).toBeVisible()
    await expect(sheet(page).getByRole('heading', { level: 1 })).toHaveText('Usuário')
    await expect(sheet(page).getByRole('link', { name: 'Usuários' })).toBeVisible()
    await expect(sheet(page).getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
    await expectNoRecord(page)

    // "Voltar" gives the list back as the person left it
    await sheet(page).getByRole('link', { name: 'Voltar' }).click()
    await expect(page).toHaveURL(/\/users\?page=1&perPage=20&status=deleted$/)
  })

  for (const [name, id] of [
    ['o ID que não existe', '00000000-0000-4000-8000-000000000000'],
    ['o ID que não é UUID', 'abc'],
  ]) {
    test(`${name}: "Este usuário não está disponível.", sem "Tentar de novo"`, async ({ page }) => {
      await loginAsAdmin(page)
      await page.goto(`/users/${id}`)

      await expect(sheet(page).getByText(UNAVAILABLE)).toBeVisible()
      await expect(sheet(page).getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
      await expect(sheet(page).getByRole('link', { name: 'Voltar' })).toBeVisible()
      await expectNoRecord(page)
    })
  }

  test('403, com a conta MEMBER: a frase de permissão, sem botão', async ({ page, request }) => {
    const id = await userIdByEmail(request, 'user@test.com')
    await loginAs(page, 'member@test.com', '123456')
    await page.goto(`/users/${id}`)

    await expect(sheet(page).getByText(FORBIDDEN)).toBeVisible()
    await expect(sheet(page).getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
    await expect(sheet(page).getByRole('alert')).toHaveCount(0)
    await expectNoRecord(page)
  })

  test('500: a frase de erro com "Tentar de novo", que leva à ficha sem mudar o endereço', async ({
    page,
    request,
  }) => {
    const id = await userIdByEmail(request, 'user@test.com')
    let failing = true
    await page.route('**/users/*', (route) =>
      failing && isSheetReading(route)
        ? route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: '{"message":"erro"}',
          })
        : route.fallback(),
    )
    await loginAsAdmin(page)
    await page.goto(`/users/${id}`)

    const alert = sheet(page).getByRole('alert')
    await expect(alert).toHaveText(READ_ERROR)
    await expect(sheet(page).getByText('Informações')).toBeVisible()
    await expect(sheet(page).getByText('Datas')).toBeVisible()
    await expectNoRecord(page)
    const retry = sheet(page).getByRole('button', { name: 'Tentar de novo' })
    expect((await retry.boundingBox())?.height).toBe(32)

    failing = false
    await retry.click()

    await expect(sheet(page).getByText('user@test.com')).toBeVisible()
    await expect(sheet(page).getByRole('heading', { level: 1 })).toHaveText('Regular User')
    await expect(page).toHaveURL(new RegExp(`/users/${id}$`))
  })

  test('espera: com a resposta atrasada, a região diz aria-busy e mostra uma barra por valor', async ({
    page,
    request,
  }) => {
    const id = await userIdByEmail(request, 'user@test.com')
    await page.route('**/users/*', async (route) => {
      if (!isSheetReading(route)) return route.fallback()
      await new Promise((resolve) => setTimeout(resolve, 1500))
      return route.fallback()
    })
    await loginAsAdmin(page)
    await page.goto(`/users/${id}`)

    await expect(sheet(page)).toHaveAttribute('aria-busy', 'true')
    await expect(sheet(page).locator('dd .user-sheet-wait')).toHaveCount(9)
    await expect(sheet(page)).not.toContainText('—')
    await expect(sheet(page).getByRole('button')).toHaveCount(0)

    await expect(sheet(page).getByText('user@test.com')).toBeVisible()
    await expect(sheet(page)).not.toHaveAttribute('aria-busy', 'true')
    await expect(sheet(page).locator('.user-sheet-wait')).toHaveCount(0)
  })
})

test.describe('a espera guarda o lugar do registro', () => {
  for (const [name, width, height] of [
    ['a 1440 px', 1440, 900],
    ['a 390 px', 390, 844],
  ] as const) {
    test(`${name}, com a letra de raiz a 200%, o primeiro rótulo não muda de lugar quando o dado chega`, async ({
      page,
      request,
    }) => {
      const id = await userIdByEmail(request, 'user@test.com')
      await page.setViewportSize({ width, height })
      // the root letter of the browser at 200%: what is measured in rem doubles
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.fontSize = '200%'
        })
      })
      let release = () => {}
      const held = new Promise<void>((resolve) => {
        release = resolve
      })
      await page.route('**/users/*', async (route) => {
        if (!isSheetReading(route)) return route.fallback()
        await held
        return route.fallback()
      })
      await loginAsAdmin(page)
      await page.goto(`/users/${id}`)

      const firstLabel = sheet(page).locator('dt').first()
      await expect(sheet(page)).toHaveAttribute('aria-busy', 'true')
      const waiting = (await firstLabel.boundingBox())!.y

      release()
      await expect(sheet(page).getByText('user@test.com')).toBeVisible()
      await expect(sheet(page).getByRole('button', { name: 'Excluir' })).toBeVisible()
      const withRecord = (await firstLabel.boundingBox())!.y

      expect(Math.abs(withRecord - waiting)).toBeLessThanOrEqual(1)
    })
  }
})

test.describe('a ficha com o registro', () => {
  test('na edição, os dois campos e os dois botões medem 40 px', async ({ page, request }) => {
    const id = await userIdByEmail(request, 'user@test.com')
    await loginAsAdmin(page)
    await page.goto(`/users/${id}`)
    await sheet(page).getByRole('button', { name: 'Editar' }).click()

    for (const control of [
      page.getByLabel('Nome'),
      page.getByLabel('Email'),
      page.getByRole('button', { name: 'Salvar' }),
      page.getByRole('button', { name: 'Cancelar' }),
    ]) {
      expect((await control.boundingBox())?.height).toBe(40)
    }
  })

  // This one does not fail before the change: part 2 of the redesign already took the
  // green away from "Ativo" (issue #82, item 1). It holds the measure in place.
  test('"Ativo" na linha aberta, a 1920 px no escuro, tem a cor do texto da linha', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await loginAsAdmin(page)
    // by the eye of a searched list, so the row of the person is on the page for sure
    await page.goto('/users?search=user@test.com')
    await page
      .getByRole('row')
      .filter({ hasText: 'user@test.com' })
      .getByRole('link', { name: 'Ver detalhes' })
      .click()
    await expect(sheet(page).getByText('user@test.com')).toBeVisible()

    const row = page.locator('tr.users-row-open')
    await expect(row).toHaveCount(1)
    const colours = await row.evaluate((tr) => ({
      dark: document.documentElement.classList.contains('dark'),
      row: getComputedStyle(tr).color,
      word: getComputedStyle(
        [...tr.querySelectorAll('span')].find((span) => span.textContent === 'Ativo')!,
      ).color,
    }))
    expect(colours.dark).toBe(true)
    expect(colours.word).toBe(colours.row)
  })
})
