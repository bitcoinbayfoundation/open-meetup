import Link from 'next/link'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentProps } from 'react'

/**
 * The site's controls, in one place. No hooks, so server and client
 * components both import it.
 *
 * If it does something, it looks like a button:
 * - primary: the one move a screen or panel is for. At most one in view.
 * - secondary: every other action. Outlined, never bare text.
 * - danger: can't be undone. Kept apart from the rest, and asks before it acts.
 * Only links that go somewhere in the text of a page look like text.
 */

export type ButtonVariant = 'primary' | 'secondary' | 'danger'
export type ButtonSize = 'md' | 'sm'

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap border-[1.5px] font-mono font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-t-accent bg-t-accent text-t-dark hover:brightness-110',
  secondary: 'border-t-surface/40 text-t-surface hover:border-t-surface hover:bg-t-surface/5',
  // t-accent-alt is too dark to read as text on navy, so its text is the same red lifted toward white
  danger:
    'border-t-accent-alt text-[color-mix(in_oklab,var(--color-t-accent-alt),white_38%)] hover:bg-t-accent-alt/15',
}

const SIZES: Record<ButtonSize, string> = {
  md: 'h-14 px-6 text-[0.95rem]',
  sm: 'h-11 px-5 text-[0.85rem]',
}

export function buttonClass(
  variant: ButtonVariant,
  size: ButtonSize = 'md',
  block = false,
): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]}${block ? ' w-full' : ''}`
}

type Look = { variant: ButtonVariant; size?: ButtonSize; block?: boolean }

export function Button({
  variant,
  size,
  block,
  className = '',
  type = 'button',
  ...props
}: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`${buttonClass(variant, size, block)} ${className}`}
      {...props}
    />
  )
}

/** A link that starts something (a form, a page to act on) and so looks like a button. */
export function ButtonLink({
  variant,
  size,
  block,
  className = '',
  ...props
}: Look & ComponentProps<typeof Link>) {
  return <Link className={`${buttonClass(variant, size, block)} ${className}`} {...props} />
}

/** The same, for a link off the site (an app store, a mail client). */
export function ButtonAnchor({
  variant,
  size,
  block,
  className = '',
  ...props
}: Look & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={`${buttonClass(variant, size, block)} ${className}`} {...props} />
}

export const fieldClass =
  'w-full border border-t-surface/20 bg-t-surface/[0.04] px-4 py-3 font-sans text-[1rem] text-t-surface placeholder:text-t-surface/35 transition-colors focus:border-t-accent focus:outline-none'

export const labelClass = 'mb-2 block font-mono text-[0.8rem] text-t-surface/55'
