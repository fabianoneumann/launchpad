import { describe, it, expect } from 'vitest'
import { cn } from './utils'

describe('cn: as classes novas do tema', () => {
  it('um raio passado pela tela troca o raio do tema', () => {
    expect(cn('rounded-control', 'rounded-lg')).toBe('rounded-lg')
    expect(cn('rounded-surface', 'rounded-mark')).toBe('rounded-mark')
  })

  it('o tamanho text-section convive com uma cor de texto e cede a outro tamanho', () => {
    expect(cn('text-section', 'text-muted-foreground')).toBe('text-section text-muted-foreground')
    expect(cn('text-section', 'text-sm')).toBe('text-sm')
  })

  it('a cor de quem chama vence a do componente', () => {
    expect(cn('text-foreground', 'text-muted-foreground')).toBe('text-muted-foreground')
  })
})
