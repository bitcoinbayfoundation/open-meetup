import { Section, Link } from 'react-email'
import config from '../site.config'
import { hasText } from '../lib/text'
import { BaseLayout, colors, BASE_URL } from './base-layout'
import {
  Greeting,
  InfoBlock,
  PrimaryButton,
  SignOff,
  SmallPrint,
  TerminalPrompt,
  accentLinkStyle,
} from './parts'

interface SquareDonationThanksProps {
  firstName?: string | null
  amount: string // pre-formatted, e.g. "$50.00 USD"
  itemName?: string | null
  receiptUrl?: string | null
}

/**
 * One-time donation thank-you fired from the Square webhook when a
 * COMPLETED payment carries a donation catalog line item (and is NOT a
 * Zaprite pass-through — Zaprite has its own receipt flow).
 */
export function SquareDonationThanksEmail({
  firstName,
  amount,
  itemName,
  receiptUrl,
}: SquareDonationThanksProps) {
  const greeting = hasText(firstName) ? `Thank you, ${firstName}.` : 'Thank you.'
  return (
    <BaseLayout
      previewText={`${greeting} Your ${amount} donation to ${config.org.name} is confirmed.`}
    >
      <TerminalPrompt file="donation_receipt.txt" />

      <Greeting headline={greeting}>
        Your donation of <span style={{ color: colors.surface }}>{amount}</span>
        {hasText(itemName) ? (
          <>
            {' '}
            for <span style={{ color: colors.surface }}>{itemName}</span>
          </>
        ) : null}{' '}
        is confirmed.
      </Greeting>

      <InfoBlock label="why this matters">{config.org.mission}</InfoBlock>

      {hasText(receiptUrl) ? (
        <Section style={{ marginBottom: '28px' }}>
          <PrimaryButton href={receiptUrl}>view Square receipt →</PrimaryButton>
        </Section>
      ) : null}

      <SmallPrint>
        Tax-deductible to the extent allowed by law. {config.org.name} is a registered{' '}
        {config.legal.nonprofitStatus} — EIN {config.legal.ein}. Keep this email for your records.
      </SmallPrint>

      <SignOff>
        Come say hi at a meetup.
        <br />
        <Link href={`${BASE_URL}/events`} style={accentLinkStyle}>
          see what&apos;s coming up →
        </Link>
        <br />
        <br />
        <span style={{ color: colors.surface }}>— {config.org.shortName}</span>
      </SignOff>
    </BaseLayout>
  )
}

export default SquareDonationThanksEmail
