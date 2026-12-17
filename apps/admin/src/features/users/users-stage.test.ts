import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const css = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'users-stage.css'),
  'utf-8',
)

// Decision 9 of issue #98: the widths of the columns of the list are in rem, so they follow
// the letter of the browser (it moves item 7 of issue 95 forward), and the table has no
// minimum wider than the content area at 1024 px.
test('as larguras das colunas da lista e o mínimo da tabela são em rem', () => {
  // the table from 1024 px up; under it each record is a block, with no columns
  const table1024 = css.split('/* ---------- under 1024 px')[0]
  const rules = [...table1024.matchAll(/([^{}]*\.users-col-[\w-]+[^{}]*)\{([^}]*)\}/g)]
  const widths = rules.flatMap(([, , body]) => [...body.matchAll(/(?:^|;|\s)width:\s*([^;]+);/g)])
  expect(widths.length).toBeGreaterThan(0)
  for (const [, value] of widths) {
    expect(value.trim(), value).toMatch(/rem$|%$|^auto$|^1px$/)
  }
  const table = css.match(/\[data-slot='table'\]\s*\{([^}]*)\}/)![1]
  const min = table.match(/min-width:\s*([^;]+);/)
  if (min) {
    expect(min[1].trim()).toMatch(/rem$/)
    expect(parseFloat(min[1])).toBeLessThanOrEqual(48.5)
  }
})
