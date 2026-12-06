/**
 * A string that is set and not empty: what `if (s)` meant for a nullable
 * string, written so the lint can see it.
 */
export function hasText(value: string | null | undefined): value is string {
  return value != null && value !== ''
}
