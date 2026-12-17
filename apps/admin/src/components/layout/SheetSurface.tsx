import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * The edges of a sheet: `block` (the four corners round), `right` (against the right edge
 * of the window: only the two left corners round), `docked` (no radius, a line on the
 * left) and `flush` (the sheet is the whole content area: no radius and no line).
 */
export type SheetEdge = 'block' | 'right' | 'docked' | 'flush'

/** The edges a sheet can change to at a cut of the window. */
type SheetEdgeFrom = Exclude<SheetEdge, 'flush'>

interface SheetSurfaceProps extends HTMLAttributes<HTMLElement> {
  /** A named `section` is a region; a `div` has no role. */
  as?: 'section' | 'div'
  /** The edge in every window, unless one of the two below says otherwise. */
  edge?: SheetEdge
  /** The edge from 1024 px of window up. */
  edgeFrom1024?: SheetEdgeFrom
  /** The edge from 1280 px of window up (the dashboard, issue #98). */
  edgeFrom1280?: SheetEdgeFrom
  /** The edge from 1920 px of window up. */
  edgeFrom1920?: SheetEdgeFrom
}

/**
 * The surface of a sheet inside the shell: the plane of the sheet, the colour of the text,
 * 24 px of room, no shadow, no outline and no transition. The radius and the line of each
 * edge are drawn in `styles/sheet.css`. It has no place and no width of its own: those are
 * layout, given by the screen through `className`.
 */
export function SheetSurface({
  as: Tag = 'div',
  edge = 'block',
  edgeFrom1024,
  edgeFrom1280,
  edgeFrom1920,
  className,
  ...props
}: SheetSurfaceProps) {
  return (
    <Tag
      data-edge={edge}
      data-edge-1024={edgeFrom1024}
      data-edge-1280={edgeFrom1280}
      data-edge-1920={edgeFrom1920}
      className={cn('sheet-surface', className)}
      {...props}
    />
  )
}
