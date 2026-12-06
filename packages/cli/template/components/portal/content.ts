import type { ReactNode } from 'react'

/** True when an optional slot was given something to show: what `{slot && …}` meant. */
export function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== ''
}
