import { test, expect } from '@playwright/test'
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
