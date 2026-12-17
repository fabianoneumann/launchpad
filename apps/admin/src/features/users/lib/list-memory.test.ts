import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  DELETION_MARK_MS,
  listMemory,
  markDeletion,
  NO_ORIGIN_STATE,
  peekDeletion,
  returnDestination,
  setReturnFocus,
  takeDeletion,
  takeReturnFocus,
} from './list-memory'

beforeEach(() => {
  listMemory.clear()
  takeReturnFocus()
})

describe('listMemory', () => {
  it('começa vazia, e o destino sem origem é o de hoje', () => {
    expect(listMemory.get()).toBeNull()
    expect(NO_ORIGIN_STATE).toEqual({ page: 1, perPage: 10, status: 'active' })
    expect(returnDestination()).toEqual({ page: 1, perPage: 10, status: 'active' })
  })

  it('guarda o último estado da lista e devolve página, itens, busca, perfil e status', () => {
    listMemory.set({ page: 2, perPage: 20, role: 'MEMBER', search: 'ali', status: 'all' })
    expect(returnDestination()).toEqual({
      page: 2,
      perPage: 20,
      role: 'MEMBER',
      search: 'ali',
      status: 'all',
    })
  })

  it('não leva chave vazia ao destino (busca e perfil ausentes somem)', () => {
    listMemory.set({ page: 3, perPage: 50, role: undefined, search: undefined, status: 'active' })
    expect(Object.keys(returnDestination()).sort()).toEqual(['page', 'perPage', 'status'])
  })

  it('avisa quem assina só quando o estado muda', () => {
    const listener = vi.fn()
    const unsubscribe = listMemory.subscribe(listener)
    listMemory.set({ page: 1, perPage: 20, status: 'active' })
    listMemory.set({ page: 1, perPage: 20, status: 'active' })
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('vive só na memória de execução: nada em localStorage nem em sessionStorage', () => {
    localStorage.clear()
    sessionStorage.clear()
    listMemory.set({ page: 2, perPage: 20, status: 'deleted' })
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('esvazia na recarga: o módulo carregado de novo não lembra de nada', async () => {
    listMemory.set({ page: 2, perPage: 20, status: 'deleted' })
    vi.resetModules()
    const reloaded = await import('./list-memory')
    expect(reloaded.listMemory.get()).toBeNull()
    expect(reloaded.returnDestination()).toEqual({ page: 1, perPage: 10, status: 'active' })
  })
})

describe('o foco na volta', () => {
  it('entrega o alvo uma vez só', () => {
    setReturnFocus({ kind: 'row', userId: 'user-1' })
    expect(takeReturnFocus()).toEqual({ kind: 'row', userId: 'user-1' })
    expect(takeReturnFocus()).toBeNull()
  })
})

describe('a marca de exclusão', () => {
  it('vale por pouco tempo: a que ninguém leu não corrige uma visita de depois', () => {
    vi.useFakeTimers()
    try {
      markDeletion('user-1')
      expect(peekDeletion()?.userId).toBe('user-1')
      vi.advanceTimersByTime(DELETION_MARK_MS + 1)
      expect(peekDeletion()).toBeNull()
      expect(takeDeletion()).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('lida uma vez, acaba', () => {
    markDeletion('user-2')
    expect(takeDeletion()?.userId).toBe('user-2')
    expect(peekDeletion()).toBeNull()
  })
})
