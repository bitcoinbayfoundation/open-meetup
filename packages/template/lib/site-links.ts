/** Every page of the Get Involved portal. */
export const PORTAL_PATHS = [
  '/get-involved',
  '/bounties',
  '/claims',
  '/contributors',
  '/ledger',
  '/money',
  '/volunteer',
]

export function isUnder(pathname: string, paths: string[]): boolean {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/** Whether a link to `pathname` shows, given the paths whose feature is off. */
export function isShown(pathname: string, hiddenPaths: string[]): boolean {
  return !isUnder(pathname, hiddenPaths)
}
