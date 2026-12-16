// Proof parameters of issue #73. They exist only in the development server: the
// production build keeps the defaults and drops everything else in this file.
//
//   ?linha=32|28  ?letra=alegreya|fira  ?abertura=lista|sozinha  ?tema=escuro|claro
//   ?prova=limpar  (forgets them all)
//
// Read from the query string when the page loads, at any address, and kept in
// sessionStorage: they hold for the tab and survive navigation between list and sheet.

export interface ProofVariants {
  linha: '32' | '28'
  letra: 'alegreya' | 'fira'
  abertura: 'lista' | 'sozinha'
}

const DEFAULTS: ProofVariants = { linha: '32', letra: 'alegreya', abertura: 'lista' }

function bootProof(): ProofVariants {
  const STORAGE_KEY = 'admin-proof'
  const THEME_KEY = 'admin-theme'
  const allowed = {
    linha: ['32', '28'],
    letra: ['alegreya', 'fira'],
    abertura: ['lista', 'sozinha'],
    tema: ['escuro', 'claro'],
  } as const
  type Stored = Partial<Record<keyof typeof allowed, string>>

  const url = new URL(window.location.href)
  let stored: Stored = {}
  try {
    stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}') as Stored
  } catch {
    stored = {}
  }

  let touched = false
  if (url.searchParams.get('prova') === 'limpar') {
    if (stored.tema) localStorage.removeItem(THEME_KEY)
    stored = {}
    touched = true
  }
  url.searchParams.delete('prova')

  for (const name of Object.keys(allowed) as (keyof typeof allowed)[]) {
    const value = url.searchParams.get(name)
    if (value === null) continue
    url.searchParams.delete(name)
    touched = true
    if ((allowed[name] as readonly string[]).includes(value)) stored[name] = value
  }

  if (touched) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    // The address goes back to what it would be without the proof.
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }
  if (stored.tema) {
    localStorage.setItem(THEME_KEY, stored.tema === 'claro' ? 'light' : 'dark')
  }

  const variants = { ...DEFAULTS, ...stored } as ProofVariants
  if (variants.linha !== DEFAULTS.linha || variants.letra !== DEFAULTS.letra) {
    void import('./proof-variants.css')
  }
  if (variants.letra === 'fira') {
    void import('@fontsource/fira-sans/latin-400.css')
    void import('@fontsource/fira-sans/latin-500.css')
    void import('@fontsource/fira-sans/latin-600.css')
  }
  return variants
}

export const proof: ProofVariants = import.meta.env.DEV ? bootProof() : DEFAULTS

/** Attributes the users stage carries for the proof stylesheet; none in production. */
export function proofStageAttrs(): Record<string, string> | undefined {
  if (!import.meta.env.DEV) return undefined
  const attrs: Record<string, string> = {}
  if (proof.linha !== DEFAULTS.linha) attrs['data-proof-row'] = proof.linha
  if (proof.letra !== DEFAULTS.letra) attrs['data-proof-font'] = proof.letra
  return attrs
}

/** With the memory empty: the list under the sheet, or nothing of the list. */
export function proofOpensAlone(): boolean {
  return import.meta.env.DEV && proof.abertura === 'sozinha'
}
