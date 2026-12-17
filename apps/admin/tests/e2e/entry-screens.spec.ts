import { test, expect, type Page } from '@playwright/test'

// The five screens outside the frame of the panel: one sheet, in the same place in all of
// them. None of these tests needs a session, and none lets a recovery e-mail leave.

const SCREENS = [
  '/login',
  '/forgot-password',
  '/reset-password?token=prova',
  '/403',
  '/endereco-que-nao-existe',
]

const sheet = (page: Page) => page.locator('.entry-sheet')

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(page: Page) {
  const b = await sheet(page).boundingBox()
  if (!b) throw new Error('the entry sheet is not on the screen')
  return b
}

test.describe('a ficha de entrada', () => {
  test('a 1440 px: 440 px de largura, com o centro a 61,8% da janela, no mesmo lugar nas cinco telas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const places: { x: number; y: number }[] = []
    for (const path of SCREENS) {
      await open(page, path)
      const b = await box(page)
      expect(b.width, path).toBeCloseTo(440, 0)
      const centre = (b.x + b.width / 2) / 1440
      expect(centre, path).toBeGreaterThan(0.613)
      expect(centre, path).toBeLessThan(0.623)
      places.push({ x: b.x, y: b.y })
    }
    for (const place of places) {
      expect(Math.abs(place.x - places[0].x)).toBeLessThanOrEqual(1)
      expect(Math.abs(place.y - places[0].y)).toBeLessThanOrEqual(1)
    }
  })

  test('a 1440 × 900, o login em repouso fica no centro vertical da janela', async ({ page }) => {
    // This is the test that fails when the content of the login at rest changes height:
    // the fixed top of the sheet (`--entry-rest-height`, in `styles/entry.css`) is that height.
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, '/login')
    const b = await box(page)
    expect(Math.abs(b.y + b.height / 2 - 450)).toBeLessThanOrEqual(2)
  })

  test('a 390 px: a janela menos 32 px, centrada, sem rolagem lateral, nas cinco telas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const path of SCREENS) {
      await open(page, path)
      const b = await box(page)
      expect(b.width, path).toBeCloseTo(358, 0)
      expect(b.x, path).toBeCloseTo(16, 0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(390)
    }
  })

  test('os links de texto têm 24 px ou mais de altura de alvo', async ({ page }) => {
    await open(page, '/login')
    const forgot = await page.getByRole('link', { name: 'Esqueci minha senha' }).boundingBox()
    expect(forgot?.height).toBeGreaterThanOrEqual(24)

    await open(page, '/forgot-password')
    const back = await page.getByRole('link', { name: 'Voltar ao login' }).boundingBox()
    expect(back?.height).toBeGreaterThanOrEqual(24)
  })

  test('a conta sem acesso ao painel lê a frase da API acima do botão, e não um aviso', async ({
    page,
  }) => {
    await open(page, '/login')
    await page.getByLabel('E-mail').fill('user@test.com')
    await page.locator('input[name="password"]').fill('123456')
    await page.getByRole('button', { name: /entrar/i }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toHaveText('Acesso não autorizado para este painel.')
    const sentence = await alert.boundingBox()
    const button = await page.getByRole('button', { name: /entrar/i }).boundingBox()
    expect(sentence!.y + sentence!.height).toBeLessThanOrEqual(button!.y)
    await expect(page.getByText('Credenciais inválidas')).toHaveCount(0)
    await expect(page).toHaveURL(/\/login/)
    // the button was disabled while the form was sent: the focus comes back to it
    await expect(page.getByRole('button', { name: /entrar/i })).toBeFocused()
  })

  test('/403 e um endereço que não existe respondem com a ficha e a volta ao painel', async ({
    page,
  }) => {
    for (const [path, code, sentence] of [
      ['/403', '403', 'Você não tem permissão para acessar esta página'],
      ['/endereco-que-nao-existe', '404', 'Página não encontrada'],
    ]) {
      await open(page, path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(code)
      await expect(page.getByText(sentence)).toBeVisible()
      await expect(page.getByRole('link', { name: 'Voltar ao painel' })).toHaveAttribute(
        'href',
        '/dashboard',
      )
    }
  })
})
