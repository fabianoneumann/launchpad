import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

// The design system page carries the tokens in a block a script reads. This is the script:
// it fails when the block of the page and the tokens of the CSS disagree, and when a colour
// of a token is written anywhere else in `src/`.

const here = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(here, '..')
const tokensCss = readFileSync(path.join(here, 'tokens.css'), 'utf-8')
const page = readFileSync(
  path.resolve(here, '../../../../design/design-system/admin/index.html'),
  'utf-8',
)

interface ColourToken {
  name: string
  dark: string | null
  light: string | null
  use: string
}

interface TokenBlock {
  color: Record<string, ColourToken>
  measure: Record<string, string>
}

const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')

/** The custom properties declared in one rule of the CSS (`:root`, `.dark`). */
function declarations(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`)
  if (start === -1) throw new Error(`no rule for ${selector} in tokens.css`)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  const found: Record<string, string> = {}
  for (const match of body
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    found[match[1]] = norm(match[2])
  }
  return found
}

function tokenBlock(html: string): TokenBlock {
  const match = html.match(
    /<script type="application\/json" id="design-tokens">([\s\S]*?)<\/script>/,
  )
  if (!match) throw new Error('the page has no token block')
  return JSON.parse(match[1]) as TokenBlock
}

const light = declarations(tokensCss, ':root')
const dark = { ...light, ...declarations(tokensCss, '.dark') }
const block = tokenBlock(page)
const colourNames = Object.keys(block.color)

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(css|ts|tsx)$/.test(entry.name) ? [full] : []
  })
}

describe('o bloco de tokens da página do design system e o CSS', () => {
  it('a página traz os quinze tokens de cor', () => {
    expect(colourNames).toHaveLength(15)
  })

  it('cada cor da página é a do CSS, nos dois temas', () => {
    for (const name of colourNames) {
      const token = block.color[name]
      expect(dark[name], `${name} no escuro`).toBe(norm(token.dark ?? ''))
      if (token.light === null) {
        // a token of the dark theme only is not declared in `:root`
        expect(light[name], `${name} no claro`).toBeUndefined()
      } else {
        expect(light[name], `${name} no claro`).toBe(norm(token.light))
      }
    }
  })

  it('cada medida da página é a do CSS', () => {
    for (const [name, value] of Object.entries(block.measure)) {
      expect(light[name], name).toBe(norm(value))
    }
  })

  it('nenhum token do CSS falta na página', () => {
    const inPage = new Set([...colourNames, ...Object.keys(block.measure)])
    expect(Object.keys(dark).filter((name) => !inPage.has(name))).toEqual([])
  })

  it('nenhum valor de cor de token está escrito em outro arquivo de src/', () => {
    const values = new Set(
      colourNames.flatMap((name) => [light[name], dark[name]]).filter((v): v is string => !!v),
    )
    const offenders: string[] = []
    for (const file of sourceFiles(srcDir)) {
      if (file === path.join(here, 'tokens.css') || file.endsWith('.test.ts')) continue
      const text = norm(readFileSync(file, 'utf-8'))
      for (const value of values) {
        if (text.includes(value)) offenders.push(`${path.relative(srcDir, file)}: ${value}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
