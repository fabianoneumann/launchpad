import { test, expect } from '@playwright/test'
import { loginAsAdmin, API_BASE, API_ADMIN_EMAIL, API_ADMIN_PASSWORD } from './helpers/auth'

test.describe('Users page', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/users')
    await expect(page).toHaveURL(/\/users/)
  })

  test('filtro "Deletados" exibe deleted@test.com', async ({ page }) => {
    await page.getByRole('combobox').filter({ hasText: 'Ativos' }).click()
    await page.getByRole('option', { name: 'Deletados' }).click()
    await expect(page.getByText('deleted@test.com')).toBeVisible()
  })

  test('excluir usuário: confirmar remove da lista', async ({ page, request }) => {
    const loginRes = await request.post(`${API_BASE}/auth/admin/login`, {
      data: { email: API_ADMIN_EMAIL, password: API_ADMIN_PASSWORD },
    })
    const { token } = await loginRes.json()

    const createRes = await request.post(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        name: 'Delete Test',
        email: `delete-test-${Date.now()}@test.com`,
        role: 'USER',
        locale: 'pt-BR',
      },
    })
    const { user } = await createRes.json()

    await page.goto('/users')
    await expect(page).toHaveURL(/\/users/)
    await page
      .getByRole('row', { name: new RegExp(user.email) })
      .getByRole('button', { name: 'Excluir' })
      .click()
    await page.getByRole('button', { name: /^excluir$/i }).click()

    await expect(page.getByText('Usuário excluído com sucesso')).toBeVisible()
    await expect(page.getByText(user.email)).not.toBeVisible()
  })

  test('criar usuário: modal abre, submit exibe toast e usuário aparece na lista', async ({
    page,
    request,
  }) => {
    const email = `new-user-${Date.now()}@test.com`

    await page.getByRole('button', { name: 'Novo Usuário' }).click()
    await page.getByLabel('Nome').fill('New User Test')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('button', { name: /criar/i }).click()

    await expect(
      page.getByText('Usuário criado. Um convite foi enviado para o e-mail cadastrado.'),
    ).toBeVisible()
    await expect(page.getByText(email)).toBeVisible()

    // Limpeza via API
    const loginRes = await request.post(`${API_BASE}/auth/admin/login`, {
      data: { email: API_ADMIN_EMAIL, password: API_ADMIN_PASSWORD },
    })
    const { token } = await loginRes.json()
    const listRes = await request.get(`${API_BASE}/users?search=${encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const { users } = await listRes.json()
    if (users?.[0]?.id) {
      await request.delete(`${API_BASE}/users/${users[0].id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    }
  })
})

// The states of the region, which only the screen shows: a reading that fails keeps the
// table up, with the sentence and the action in a row of their own.
test.describe('Users list — a leitura que falha', () => {
  test('a 1280 px, o erro de leitura é uma linha da tabela, com "Tentar de novo"', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    let failing = true
    let reads = 0
    let held: Promise<void> = Promise.resolve()
    await page.route(
      (url) => url.origin === API_BASE && url.pathname === '/users',
      async (route) => {
        if (route.request().method() !== 'GET' || !failing) return route.fallback()
        reads += 1
        await held
        await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
      },
    )
    await page.goto('/users')

    const alert = page.getByRole('alert')
    await expect(alert).toHaveText('Não foi possível carregar os dados.')
    // the header stays, the footer and the empty sentence do not show
    await expect(page.getByRole('columnheader')).toHaveCount(8)
    await expect(page.getByRole('row').filter({ has: alert })).toHaveCount(1)
    await expect(page.getByText('Nenhum usuário encontrado')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Próxima página' })).toHaveCount(0)

    // by the keyboard, with the new reading held: the region waits, the button is gone and
    // the focus is on the title; the new failure gives the focus back to the button
    const retry = page.getByRole('button', { name: 'Tentar de novo' })
    const title = page.getByRole('heading', { level: 1, name: 'Usuários' })
    const address = page.url()
    const before = reads
    let release = () => {}
    held = new Promise<void>((resolve) => {
      release = resolve
    })
    await retry.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('table')).toHaveAttribute('aria-busy', 'true')
    await expect(title).toBeFocused()
    await expect(retry).toHaveCount(0)
    release()
    await expect(retry).toBeFocused()
    expect(reads).toBeGreaterThan(before)
    expect(page.url()).toBe(address)

    // the reading answers: the list, with the focus on the title
    failing = false
    await page.keyboard.press('Enter')
    await expect(page.getByRole('row', { name: /member@test\.com/ })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'Usuários' })).toBeFocused()
    await expect(alert).toHaveCount(0)
  })
})
