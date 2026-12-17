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

// What part 2 of the redesign put on the page: the sections, and the sentences of the
// states of a region, which are written once in the app.
describe('a página do design system e a tabela, a paginação e os estados de região', () => {
  it('a página tem as seções da tabela, das palavras, do campo de 32 px, da paginação, dos estados, das fichas, do gráfico e do perfil', () => {
    for (const title of [
      'Campo de 32 px e busca',
      'Tabela',
      'Perfil, validado e status por palavra',
      'Paginação',
      'Estados de região',
      'Ficha do usuário',
      'Ficha de entrada',
      'Ficha de resumo',
      'Gráfico',
      'Perfil',
    ]) {
      expect(page, title).toContain(`<h2>${title}</h2>`)
    }
  })

  it('cada frase de estado de região da página é a do app', async () => {
    const { REGION_TEXTS } = await import('@/lib/region-texts')
    for (const key of [
      'readError',
      'retry',
      'forbidden',
      'outOfRange',
      'noUsers',
      'noUsersHint',
      'userUnavailable',
    ] as const) {
      expect(page, key).toContain(`>${REGION_TEXTS[key]}<`)
    }
  })

  it('"Dados de exemplo" da página é a frase do app, e a ficha do retrato é desenhada pelo CSS do app', async () => {
    const { DASHBOARD_TEXTS } = await import('@/features/dashboard/texts')
    expect(page).toContain(`<span class="section-note">${DASHBOARD_TEXTS.sampleData}</span>`)
    expect(page).toContain('href="../../../apps/admin/src/styles/sheet.css"')
    const portrait = readFileSync(
      path.resolve(here, '../../../../design/design-system/admin/components.css'),
      'utf-8',
    )
    // no skin of its own for what the app draws: only the room of each portrait
    const own =
      /([^{}]*\.(?:sheet-surface|section-title|section-note|sheet-rule)\b[^{}]*)\{([^}]*)\}/g
    for (const [, selector, body] of portrait.matchAll(own)) {
      expect(body, selector.trim()).not.toMatch(/background|color|border|padding|font|radius/)
    }
  })

  it('o retrato da tabela usa a altura de linha do token, e a página não escreve cor fora dos tokens', () => {
    const portrait = readFileSync(
      path.resolve(here, '../../../../design/design-system/admin/components.css'),
      'utf-8',
    )
    expect(portrait).toMatch(/\[data-slot='table-cell'\] \{\s*height: var\(--u-row-h\)/)
    const start = portrait.indexOf('/* ---------- field of 32 px and the search ---------- */')
    const end = portrait.indexOf('/* ---------- icons of the base components')
    expect(start).toBeGreaterThan(-1)
    expect(portrait.slice(start, end)).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|oklch\(|hsl\(/i)
  })
})

// What part 5 of the redesign put on the page: the entry sheet, drawn by the app's own CSS,
// and the sentences of a submission that failed, which are written once in the app.
describe('a página do design system e a ficha de entrada', () => {
  it('a ficha do retrato é desenhada pelo CSS do app, e não por uma cópia', () => {
    expect(page).toContain('href="../../../apps/admin/src/styles/entry.css"')
    const portrait = readFileSync(
      path.resolve(here, '../../../../design/design-system/admin/components.css'),
      'utf-8',
    )
    expect(portrait).not.toMatch(/\.entry-(sheet|stage|title|description|link)\b/)
  })

  it('cada classe da ficha que a página usa existe no CSS do app', () => {
    const entryCss = readFileSync(path.join(here, 'entry.css'), 'utf-8')
    const used = new Set([...page.matchAll(/(?<![\w-])entry-[a-z-]+/g)].map((match) => match[0]))
    expect(used.size).toBeGreaterThan(5)
    for (const name of used) expect(entryCss, name).toMatch(new RegExp(`\\.${name}(?![\\w-])`))
  })

  it('cada frase de erro de envio da página é a do app', async () => {
    const { ENTRY_SUBMIT_ERRORS } = await import('@/features/auth/submit-error-texts')
    for (const sentence of Object.values(ENTRY_SUBMIT_ERRORS)) {
      expect(page, sentence).toContain(`>${sentence}<`)
    }
    // issue #98: the panel's forms say their failure the same way
    const { REGION_TEXTS } = await import('@/lib/region-texts')
    for (const key of [
      'updateUserError',
      'changeRoleError',
      'deleteUserError',
      'updateProfileError',
      'changePasswordError',
    ] as const) {
      expect(page, key).toContain(`>${REGION_TEXTS[key]}<`)
    }
  })
})

// What issue #98 put on the page, and the rules of it that are measured from the tokens.
describe('a página do design system e as respostas da entrega (issue #98)', () => {
  const indexCss = readFileSync(path.resolve(here, '../index.css'), 'utf-8')
  const portrait = readFileSync(
    path.resolve(here, '../../../../design/design-system/admin/components.css'),
    'utf-8',
  )

  /** [r, g, b, alpha] of a token value: `#rrggbb` or `rgb(r g b / a%)`. */
  function rgba(value: string): [number, number, number, number] {
    const hex = value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/)
    if (hex) return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16), 1]
    const fn = value.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/)
    if (!fn) throw new Error(`not a colour: ${value}`)
    return [+fn[1], +fn[2], +fn[3], fn[4] === undefined ? 1 : +fn[4] / 100]
  }
  const luminance = ([r, g, b]: number[]) => {
    const [R, G, B] = [r, g, b].map((c) => {
      const s = c / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * R + 0.7152 * G + 0.0722 * B
  }
  const contrast = (a: number[], b: number[]) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
    return (x + 0.05) / (y + 0.05)
  }
  /** a colour with alpha laid over an opaque ground */
  const over = (top: number[], ground: number[]) =>
    [0, 1, 2].map((i) => top[i] * top[3] + ground[i] * (1 - top[3]))
  const themes = { light, dark }

  it('a página diz a linha da releitura que falha com a frase do app, e a espera com os tempos do app', async () => {
    const { REGION_TEXTS } = await import('@/lib/region-texts')
    expect(page).toContain(`>${REGION_TEXTS.refreshError}<`)
    const { WAIT_DELAY_MS, WAIT_MIN_MS } = await import('@/lib/wait-timing')
    expect(page).toContain(`nos primeiros ${WAIT_DELAY_MS} ms`)
    expect(page).toContain(`no mínimo ${WAIT_MIN_MS} ms`)
  })

  it('o bloco de espera: no claro, o contorno de campo, que se vê contra os três planos; no escuro, o fio', () => {
    expect(indexCss).toMatch(/:root\s*\{[^}]*--wait:\s*var\(--u-field\)/)
    expect(indexCss).toMatch(/\.dark\s*\{[^}]*--wait:\s*var\(--u-rule\)/)
    expect(portrait).toMatch(/\[data-slot='skeleton'\] \{[^}]*background: var\(--u-field\)/)
    expect(portrait).toMatch(/\.dark \[data-slot='skeleton'\] \{[^}]*background: var\(--u-rule\)/)
    for (const plane of ['--u-drawer', '--u-list', '--u-sheet']) {
      expect(contrast(rgba(light['--u-field']), rgba(light[plane])), plane).toBeGreaterThanOrEqual(
        3,
      )
    }
  })

  it('o véu do claro separa o diálogo da ficha velada: o plano e o fio da borda, 3:1 ou mais', () => {
    const sheet = rgba(light['--u-sheet'])
    const veiled = over(rgba(light['--u-veil']), sheet)
    expect(contrast(sheet, veiled)).toBeGreaterThanOrEqual(3)
    // the 1 px line of the edge of the dialog, a variable of the theme
    expect(indexCss).toMatch(/:root\s*\{[^}]*--dialog-edge:\s*var\(--u-text\)/)
    expect(contrast(rgba(light['--u-text']), veiled)).toBeGreaterThanOrEqual(3)
  })

  it('os desligados: o contorno de campo contra a ficha e a lixeira em texto apagado contra a lista, 3:1 ou mais nos dois temas', () => {
    for (const [name, t] of Object.entries(themes)) {
      expect(contrast(rgba(t['--u-field']), rgba(t['--u-sheet'])), name).toBeGreaterThanOrEqual(3)
      expect(contrast(rgba(t['--u-muted']), rgba(t['--u-list'])), name).toBeGreaterThanOrEqual(3)
    }
    // the portrait does not put the rule back on the disabled outline, nor the danger on the label
    expect(portrait).not.toMatch(/outline[^{}]*:disabled[^{}]*\{[^}]*border-color: var\(--u-rule\)/)
    expect(portrait).not.toMatch(/\[data-slot='form-label'\]\[data-error='true'\]/)
  })

  it('o gráfico: as barras perto do texto no claro; no escuro, a faixa sob o ponteiro com linha que se vê contra a ficha', () => {
    expect(indexCss).toMatch(/:root\s*\{[^}]*--bar-line:\s*var\(--u-text\)/)
    expect(indexCss).toMatch(/\.dark\s*\{[^}]*--bar-line:\s*var\(--u-muted\)/)
    expect(indexCss).toMatch(/\.dark\s*\{[^}]*--bar-cursor-line:\s*var\(--u-field\)/)
    expect(contrast(rgba(dark['--u-field']), rgba(dark['--u-sheet']))).toBeGreaterThanOrEqual(3)
  })

  it('a ficha de entrada no escuro: a linha da borda se vê contra a gaveta e contra a própria ficha', () => {
    const edge = rgba(dark['--u-sheet-edge'])
    expect(contrast(edge, rgba(dark['--u-drawer']))).toBeGreaterThanOrEqual(3)
    expect(contrast(edge, rgba(dark['--u-sheet']))).toBeGreaterThanOrEqual(3)
  })

  // Decision 16 in the portrait (review of issue #98): only "Informações pessoais" reads, so
  // only it shows the wait; "Alterar senha" stands, usable, in the wait and in the error.
  it('o retrato do perfil: a espera só em "Informações pessoais", e "Alterar senha" usável', () => {
    const profile = page.match(
      /<div class="sheet-surface ds-profile">([\s\S]*?)\n {6}<\/div>\n/,
    )![1]
    const sections = profile.split(/(?=<div[^>]*>\s*<p class="section-title">)/).slice(1)
    const of = (title: string) => sections.find((html) => html.includes(`>${title}</p>`))!
    const personal = of('Informações pessoais')
    const password = of('Alterar senha')
    expect(personal).toMatch(/aria-busy="true"/)
    expect(personal).toMatch(/data-slot="skeleton"/)
    expect(password).not.toMatch(/aria-busy|data-slot="skeleton"/)
    expect(password.match(/<input[^>]*type="password"/g) ?? []).toHaveLength(3)
    expect(password).toMatch(/<button[^>]*>Alterar senha<\/button>/)
  })
})
