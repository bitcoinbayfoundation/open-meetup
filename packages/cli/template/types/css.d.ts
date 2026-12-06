/** A CSS custom property name, e.g. `--sidebar-width`. */
export type CSSVariable = `--${string}`

// Lets style objects set CSS custom properties (`'--sidebar-width': '16rem'`) without a cast.
declare module 'react' {
  interface CSSProperties {
    [property: CSSVariable]: string | number | undefined
  }
}
