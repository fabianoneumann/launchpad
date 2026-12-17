import { test, expect } from '@playwright/test'
import { loginAsAdmin, ADMIN_EMAIL, ADMIN_PASSWORD } from './helpers/auth'

test.describe('Login page', () => {
  test('login bem-sucedido redireciona para /dashboard', async ({ page }) => {
    await loginAsAdmin(page)
    await expect(page).toHaveURL('/dashboard')
  })

  // issue #98, decision 4: the 401 is the sentence above the button, not a toast
  test('credenciais inválidas: a frase acima do botão, sem aviso flutuante', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('E-mail').fill(ADMIN_EMAIL)
    await page.locator('input[name="password"]').fill('senha-errada')
    await page.getByRole('button', { name: /entrar/i }).click()
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText('Credenciais inválidas')
    const sentence = await alert.boundingBox()
    const button = await page.getByRole('button', { name: /entrar/i }).boundingBox()
    expect(sentence!.y + sentence!.height).toBeLessThanOrEqual(button!.y)
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  })

  test('usuário autenticado é redirecionado para /dashboard ao acessar /login', async ({
    page,
  }) => {
    await loginAsAdmin(page)
    await page.goto('/login')
    await expect(page).toHaveURL('/dashboard')
  })

  test('sessão expirada preserva URL e redireciona após login', async ({ page }) => {
    await page.goto('/users')
    await expect(page).toHaveURL(/\/login\?redirect=%2Fusers/)

    await page.getByLabel('E-mail').fill(ADMIN_EMAIL)
    await page.locator('input[name="password"]').fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: /entrar/i }).click()

    await page.waitForURL(/\/users/)
    await expect(page).toHaveURL(/\/users/)
  })
})
