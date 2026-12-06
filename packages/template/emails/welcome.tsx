import { Section, Text } from 'react-email'
import config from '../site.config'
import { hasText } from '../lib/text'
import { BaseLayout, colors, fontStack, BASE_URL } from './base-layout'
import { GhostButton, Greeting, InfoBlock, PrimaryButton, SignOff, TerminalPrompt } from './parts'

interface WelcomeEmailProps {
  name?: string
}

function WhatWeDo() {
  return (
    <Section
      style={{
        borderLeft: `2px solid ${colors.accent}`,
        paddingLeft: '16px',
        marginBottom: '28px',
      }}
    >
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '13px',
          color: colors.surface,
          lineHeight: '1.8',
          margin: '0',
        }}
      >
        {config.org.mission}
      </Text>
    </Section>
  )
}

export function WelcomeEmail({ name }: WelcomeEmailProps) {
  const greeting = hasText(name) ? `${name}, you're in.` : "You're in."

  return (
    <BaseLayout previewText={`Welcome to ${config.org.name} — here's what's happening.`}>
      <TerminalPrompt file="welcome.txt" />

      <Greeting headline={greeting}>Welcome to {config.org.name}.</Greeting>

      <InfoBlock label="what to expect">
        We&apos;ll keep you in the loop — event announcements, new posts from the blog, and
        community updates. No spam, no fluff.
      </InfoBlock>

      <WhatWeDo />

      <Section style={{ marginBottom: '12px' }}>
        <PrimaryButton href={`${BASE_URL}/events`}>upcoming events →</PrimaryButton>
      </Section>
      <Section>
        <GhostButton href={`${BASE_URL}/about`}>about us →</GhostButton>
      </Section>

      <SignOff marginTop="32px">
        See you around.
        <br />
        <span style={{ color: colors.surface }}>— {config.org.shortName}</span>
      </SignOff>
    </BaseLayout>
  )
}

export default WelcomeEmail
