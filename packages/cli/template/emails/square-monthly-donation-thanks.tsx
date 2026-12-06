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

interface SquareMonthlyDonationThanksProps {
  firstName?: string | null
  amount: string // pre-formatted, e.g. "$21.00 USD"
  receiptUrl?: string | null
}

/**
 * Fired on every successful recurring-donor charge
 * (Square `invoice.payment_made` where the invoice belongs to a subscription).
 */
export function SquareMonthlyDonationThanksEmail({
  firstName,
  amount,
  receiptUrl,
}: SquareMonthlyDonationThanksProps) {
  const greeting = hasText(firstName) ? `Thanks again, ${firstName}.` : 'Thanks again.'
  return (
    <BaseLayout previewText={`${greeting} Your ${amount} recurring donation just went through.`}>
      <TerminalPrompt file="monthly_receipt.txt" />

      <Greeting headline={greeting}>
        Your recurring donation of <span style={{ color: colors.surface }}>{amount}</span> to{' '}
        {config.org.name} just went through. Steady support is what lets us plan past next month.
      </Greeting>

      <InfoBlock label="what recurring donors fund">{config.org.mission}</InfoBlock>

      {hasText(receiptUrl) ? (
        <Section style={{ marginBottom: '28px' }}>
          <PrimaryButton href={receiptUrl}>view Square receipt →</PrimaryButton>
        </Section>
      ) : null}

      <SmallPrint>
        Tax-deductible to the extent allowed by law. {config.org.name} is a registered{' '}
        {config.legal.nonprofitStatus} — EIN {config.legal.ein}. Keep this email for your records.
        To pause or change your recurring gift, just reply to this email.
      </SmallPrint>

      <SignOff>
        <Link href={`${BASE_URL}/events`} style={accentLinkStyle}>
          see what&apos;s next →
        </Link>
        <br />
        <br />
        <span style={{ color: colors.surface }}>— {config.org.shortName}</span>
      </SignOff>
    </BaseLayout>
  )
}

export default SquareMonthlyDonationThanksEmail
