import { test, expect } from '@playwright/test'
import { loginAsAdmin } from './helpers/auth'

// Issue #78: the button that confirms a destructive dialog came out in the primary colour.
// It asks for the danger variant, whose background is the danger token and whose letter
// holds 4.5 against it, in both themes. Read at the default window of this suite (1280 px).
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

for (const theme of ['dark', 'light'] as const) {
  test(`"Excluir usuário": o botão de confirmar tem o fundo em perigo (${theme})`, async ({
    page,
  }) => {
    expect(page.viewportSize()?.width).toBe(1280)
    await page.addInitScript((t) => localStorage.setItem('admin-theme', t), theme)
    await loginAsAdmin(page)
    await page.goto('/users')

    await page
      .getByRole('row', { name: /user@test\.com/ })
      .getByRole('button', { name: 'Excluir' })
      .click()
    const dialog = page.getByRole('alertdialog', { name: 'Excluir usuário' })
    const confirm = dialog.getByRole('button', { name: 'Excluir' })
    await expect(confirm).toBeVisible()

    const read = await confirm.evaluate((el) => {
      // the danger token as the browser resolves it
      const probe = document.createElement('i')
      probe.style.color = 'var(--u-danger)'
      document.body.appendChild(probe)
      const danger = getComputedStyle(probe).color
      probe.remove()
      const style = getComputedStyle(el)
      return { danger, background: style.backgroundColor, letter: style.color }
    })
    expect(read.background).toBe(read.danger)
    expect(contrast(read.letter, read.background)).toBeGreaterThanOrEqual(4.5)

    // nothing is deleted: the other specs count on this account
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(dialog).toHaveCount(0)
  })
}
