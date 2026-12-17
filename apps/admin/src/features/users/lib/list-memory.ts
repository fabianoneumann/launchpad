import { useSyncExternalStore } from 'react'
import type { User } from '../types'

/** The state of the users list: in `/users` it lives in the address. */
export interface UsersListState {
  page: number
  perPage: number
  role?: User['role']
  search?: string
  status: 'active' | 'deleted' | 'all'
}

/**
 * Where the sheet goes back to when nobody came from the list (opened by URL, reloaded).
 * It is also what the list shows under the sheet in that case.
 */
export const NO_ORIGIN_STATE: UsersListState = { page: 1, perPage: 10, status: 'active' }

// Runtime memory only: a reload empties it. Nothing goes to localStorage or sessionStorage.
let memory: UsersListState | null = null
const listeners = new Set<() => void>()

function clean(state: UsersListState): UsersListState {
  const next: UsersListState = { page: state.page, perPage: state.perPage, status: state.status }
  if (state.role) next.role = state.role
  if (state.search) next.search = state.search
  return next
}

function same(a: UsersListState | null, b: UsersListState | null) {
  if (a === null || b === null) return a === b
  return (
    a.page === b.page &&
    a.perPage === b.perPage &&
    a.status === b.status &&
    a.role === b.role &&
    a.search === b.search
  )
}

function emit() {
  listeners.forEach((listener) => listener())
}

export const listMemory = {
  get: () => memory,
  set(state: UsersListState) {
    const next = clean(state)
    if (same(memory, next)) return
    memory = next
    emit()
  },
  clear() {
    if (memory === null) return
    memory = null
    emit()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export function useListMemory() {
  return useSyncExternalStore(listMemory.subscribe, listMemory.get)
}

/** The list state "Voltar", Esc and the return after a delete go to. */
export function returnDestination(state: UsersListState | null = memory): UsersListState {
  return clean(state ?? NO_ORIGIN_STATE)
}

/** Who gets the focus when the list is shown again after the sheet closes. */
export type ReturnFocus = { kind: 'row'; userId: string } | { kind: 'title' }

let returnFocus: ReturnFocus | null = null

export function setReturnFocus(target: ReturnFocus) {
  returnFocus = target
}

export function takeReturnFocus(): ReturnFocus | null {
  const target = returnFocus
  returnFocus = null
  return target
}

/**
 * A deletion the list has not answered yet (issue #76). It lives from the success of the
 * delete to the first reading of the list made after it that answers: that reading goes
 * to the last page when the page shown no longer exists. Runtime memory, like the focus
 * target: it crosses the navigation from the sheet to `/users` and a reload empties it.
 * It also ends by itself after `DELETION_MARK_MS`: when no list was there to read it (the
 * person left the screen before the answer), it must not settle the page of a later visit.
 */
export interface PendingDeletion {
  userId: string
  at: number
}

/** How long a deletion waits for the reading that answers it. */
export const DELETION_MARK_MS = 30_000

let pendingDeletion: PendingDeletion | null = null

export function markDeletion(userId: string) {
  pendingDeletion = { userId, at: Date.now() }
}

export function peekDeletion(): PendingDeletion | null {
  if (pendingDeletion && Date.now() - pendingDeletion.at > DELETION_MARK_MS) pendingDeletion = null
  return pendingDeletion
}

export function takeDeletion(): PendingDeletion | null {
  const pending = peekDeletion()
  pendingDeletion = null
  return pending
}
