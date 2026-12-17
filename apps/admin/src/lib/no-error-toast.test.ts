import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

// Decision 4 of issue #98: a submission that fails is a sentence next to the button
// (`components/shared/SubmitError.tsx`); the toast is only for what worked. No file of
// `src/` outside the tests calls the error toast.
const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : []
  })
}

test('nenhum aviso flutuante de erro sobra no painel', () => {
  const offenders = sourceFiles(srcDir).filter((file) =>
    /toast\.(error|warning)\s*\(/.test(readFileSync(file, 'utf-8')),
  )
  expect(offenders.map((file) => path.relative(srcDir, file))).toEqual([])
})
