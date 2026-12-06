import { Section, Text, Link } from 'react-email'
import config from '../site.config'
import { hasText } from '../lib/text'
import { BaseLayout, colors, fontStack, BASE_URL } from './base-layout'
import {
  Eyebrow,
  GhostButton,
  Greeting,
  InfoBlock,
  PrimaryButton,
  SignOff,
  TerminalPrompt,
  accentLinkStyle,
} from './parts'

interface ContactReceiptProps {
  name: string
  message: string
}

function MessageEcho({ message }: { message: string }) {
  return (
    <Section style={{ marginBottom: '28px' }}>
      <Eyebrow margin="0 0 12px">{'>'} your message</Eyebrow>
      <Section
        style={{
          backgroundColor: colors.panel,
          border: `1px solid ${colors.border}`,
          padding: '16px 20px',
        }}
      >
        <Text
          style={{
            fontFamily: fontStack,
            fontSize: '13px',
            color: colors.surface,
            lineHeight: '1.7',
            margin: '0',
            whiteSpace: 'pre-wrap' as const,
          }}
        >
          {message}
        </Text>
      </Section>
    </Section>
  )
}

export function ContactReceiptEmail({ name, message }: ContactReceiptProps) {
  return (
    <BaseLayout previewText={`Got your message, ${name}. We'll be in touch.`}>
      <TerminalPrompt file="message_received.txt" />

      <Greeting headline={<>Got it, {name}.</>}>
        Your message has been received. Here&apos;s a copy for your records.
      </Greeting>

      <MessageEcho message={message} />

      <InfoBlock label="what happens next">
        We typically respond within 24-48 hours. If it&apos;s time-sensitive, catch us at a meetup
        {hasText(config.socials.x) ? (
          <>
            {' '}
            or reach out on{' '}
            <Link href={config.socials.x} style={accentLinkStyle}>
              X
            </Link>
          </>
        ) : null}
        .
      </InfoBlock>

      <Section style={{ marginBottom: '12px' }}>
        <PrimaryButton href={`${BASE_URL}/events`}>check out our meetups →</PrimaryButton>
      </Section>
      <Section style={{ marginBottom: '28px' }}>
        <GhostButton href={`${BASE_URL}/posts`}>read the blog →</GhostButton>
      </Section>

      <SignOff>
        Talk soon.
        <br />
        <span style={{ color: colors.surface }}>— {config.org.shortName}</span>
      </SignOff>
    </BaseLayout>
  )
}

export default ContactReceiptEmail
