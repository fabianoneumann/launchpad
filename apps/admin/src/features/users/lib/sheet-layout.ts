import { useSyncExternalStore } from 'react'

/**
 * The three drawings of the user sheet, by window width:
 * - `page`: under 1024 px the sheet is the page, and the list is not drawn;
 * - `covered`: from 1024 to 1919 px the sheet is fixed on the right, over the list;
 * - `docked`: from 1920 px up the sheet stands beside the list, which works whole.
 */
export type SheetLayout = 'page' | 'covered' | 'docked'

export const COVERED_MIN_WIDTH = 1024
export const DOCKED_MIN_WIDTH = 1920

export function sheetLayoutForWidth(width: number): SheetLayout {
  if (width < COVERED_MIN_WIDTH) return 'page'
  if (width < DOCKED_MIN_WIDTH) return 'covered'
  return 'docked'
}

/** Columns of the users table that leave the accessibility tree under a covered sheet. */
export const COVERED_HIDDEN_COLUMNS: readonly string[] = [
  'validated',
  'status',
  'created_at',
  'actions',
]

export interface ListAccess {
  /** Whether the list is drawn at all. */
  drawn: boolean
  /** "Novo Usuário", the search, the two selects and the pagination footer. */
  controlsHidden: boolean
  hiddenColumns: readonly string[]
}

/** What the list keeps in the accessibility tree and in the Tab order, by drawing. */
export function listAccessFor(layout: SheetLayout): ListAccess {
  if (layout === 'page') return { drawn: false, controlsHidden: false, hiddenColumns: [] }
  if (layout === 'covered') {
    return { drawn: true, controlsHidden: true, hiddenColumns: COVERED_HIDDEN_COLUMNS }
  }
  return { drawn: true, controlsHidden: false, hiddenColumns: [] }
}

/** Out of the tree means both: `inert` alone is not honoured by role queries. */
export const OUT_OF_TREE = { 'aria-hidden': true, inert: true } as const

function subscribe(listener: () => void) {
  window.addEventListener('resize', listener)
  return () => window.removeEventListener('resize', listener)
}

/** Follows the window width live: resizing swaps the drawing without remounting the sheet. */
export function useSheetLayout(): SheetLayout {
  return useSyncExternalStore(subscribe, () => sheetLayoutForWidth(window.innerWidth))
}
