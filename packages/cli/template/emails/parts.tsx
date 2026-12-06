import type { CSSProperties, ReactNode } from 'react'
import { Section, Text, Button } from 'react-email'
import { colors, fontStack } from './base-layout'

/** Building blocks the transactional and newsletter templates share. */

export const accentLinkStyle: CSSProperties = {
  color: colors.accent,
  textDecoration: 'underline',
  textUnderlineOffset: '2px',
}

/** `$ cat <file>`: the terminal prompt that opens an email. */
export function TerminalPrompt({ file }: { file: string }) {
  return (
    <Section>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '12px',
          color: colors.dimmed,
          margin: '0 0 4px',
        }}
      >
        <span style={{ color: colors.accent }}>$</span>
        {` cat ${file}`}
      </Text>
    </Section>
  )
}

/** The small accent-colored uppercase label above a block of copy. */
export function Eyebrow({ margin, children }: { margin: string; children: ReactNode }) {
  return (
    <Text
      style={{
        fontFamily: fontStack,
        fontSize: '11px',
        fontWeight: 600,
        color: colors.accent,
        letterSpacing: '0.1em',
        textTransform: 'uppercase' as const,
        margin,
      }}
    >
      {children}
    </Text>
  )
}

/** Body copy: 14px surface color. */
export function Paragraph({ margin = '0', children }: { margin?: string; children: ReactNode }) {
  return (
    <Text
      style={{
        fontFamily: fontStack,
        fontSize: '14px',
        color: colors.surface,
        lineHeight: '1.7',
        margin,
      }}
    >
      {children}
    </Text>
  )
}

/** A `> label` eyebrow over a paragraph. */
export function InfoBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Section style={{ marginBottom: '28px' }}>
      <Eyebrow margin="0 0 12px">
        {'>'}
        {` ${label}`}
      </Eyebrow>
      <Paragraph>{children}</Paragraph>
    </Section>
  )
}

/** The 28px greeting and the dimmed line under it. */
export function Greeting({ headline, children }: { headline: ReactNode; children: ReactNode }) {
  return (
    <Section style={{ marginBottom: '24px' }}>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '28px',
          fontWeight: 600,
          color: colors.surface,
          lineHeight: '1.1',
          margin: '0 0 8px',
        }}
      >
        {headline}
      </Text>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '15px',
          color: colors.dimmed,
          lineHeight: '1.5',
          margin: '0',
        }}
      >
        {children}
      </Text>
    </Section>
  )
}

/** The 26px headline that ends in an accent full stop. */
export function Headline({ children }: { children: ReactNode }) {
  return (
    <Text
      style={{
        fontFamily: fontStack,
        fontSize: '26px',
        fontWeight: 600,
        color: colors.surface,
        lineHeight: '1.2',
        margin: '0',
      }}
    >
      {children}
      <span style={{ color: colors.accent }}>.</span>
    </Text>
  )
}

/** Dimmed small print. */
export function SmallPrint({ children }: { children: ReactNode }) {
  return (
    <Section style={{ marginBottom: '28px' }}>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '12px',
          color: colors.dimmed,
          lineHeight: '1.6',
          margin: '0',
        }}
      >
        {children}
      </Text>
    </Section>
  )
}

/** The dimmed sign-off at the foot of an email. */
export function SignOff({ marginTop, children }: { marginTop?: string; children: ReactNode }) {
  return (
    <Section style={marginTop === undefined ? undefined : { marginTop }}>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '13px',
          color: colors.dimmed,
          lineHeight: '1.6',
          margin: '0',
        }}
      >
        {children}
      </Text>
    </Section>
  )
}

const buttonBase = {
  fontFamily: fontStack,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.surface,
} satisfies CSSProperties

const buttonShape = {
  borderRadius: '0px',
} satisfies CSSProperties

const buttonTail = {
  padding: '12px 24px',
  textDecoration: 'none',
  display: 'inline-block',
  letterSpacing: '0.04em',
} satisfies CSSProperties

/** Solid accent call-to-action. */
export function PrimaryButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button
      href={href}
      style={{
        ...buttonBase,
        background: colors.accent,
        backgroundColor: colors.accent,
        ...buttonShape,
        ...buttonTail,
      }}
    >
      {children}
    </Button>
  )
}

/** Outlined call-to-action. */
export function GhostButton({ href, children }: { href: string | undefined; children: ReactNode }) {
  return (
    <Button
      href={href}
      style={{
        ...buttonBase,
        background: 'transparent',
        backgroundColor: 'transparent',
        ...buttonShape,
        border: `1px solid ${colors.border}`,
        ...buttonTail,
      }}
    >
      {children}
    </Button>
  )
}
