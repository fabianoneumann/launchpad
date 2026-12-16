import { describe, it, expect } from 'vitest'
import { COVERED_HIDDEN_COLUMNS, listAccessFor, sheetLayoutForWidth } from './sheet-layout'

describe('sheetLayoutForWidth — os três desenhos nas larguras de borda', () => {
  it.each([
    [390, 'page'],
    [1023, 'page'],
    [1024, 'covered'],
    [1280, 'covered'],
    [1919, 'covered'],
    [1920, 'docked'],
    [2560, 'docked'],
  ] as const)('%i px desenha "%s"', (width, layout) => {
    expect(sheetLayoutForWidth(width)).toBe(layout)
  })
})

describe('listAccessFor — o que sai da árvore em cada desenho', () => {
  it('página inteira: a lista não se desenha', () => {
    expect(listAccessFor('page')).toEqual({
      drawn: false,
      controlsHidden: false,
      hiddenColumns: [],
    })
  })

  it('coberta: saem os controles e as colunas da direita', () => {
    const access = listAccessFor('covered')
    expect(access.drawn).toBe(true)
    expect(access.controlsHidden).toBe(true)
    expect(access.hiddenColumns).toEqual(['validated', 'status', 'created_at', 'actions'])
    expect(access.hiddenColumns).toBe(COVERED_HIDDEN_COLUMNS)
  })

  it('ancorada: a lista fica viva, nada sai', () => {
    expect(listAccessFor('docked')).toEqual({
      drawn: true,
      controlsHidden: false,
      hiddenColumns: [],
    })
  })
})
