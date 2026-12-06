import { Section, Text, Link, Img } from 'react-email'
import config from '../site.config'
import { hasText } from '../lib/text'
import { BaseLayout, colors, fontStack } from './base-layout'
import { Eyebrow, Headline, Paragraph, PrimaryButton, TerminalPrompt } from './parts'

interface NewPostEmailProps {
  title: string
  excerpt: string
  author: string
  postUrl: string
  /** The post's featured image; no hero without one. */
  image?: string
}

function HeroImage({
  title,
  postUrl,
  image,
}: Pick<NewPostEmailProps, 'title' | 'postUrl'> & { image: string }) {
  return (
    <Section style={{ marginBottom: '24px' }}>
      <Link href={postUrl} style={{ textDecoration: 'none' }}>
        <Img
          src={image}
          alt={title}
          width={552}
          style={{
            width: '100%',
            maxWidth: '552px',
            height: 'auto',
            display: 'block',
            border: `1px solid ${colors.border}`,
          }}
        />
      </Link>
    </Section>
  )
}

export function NewPostEmail({ title, excerpt, author, postUrl, image }: NewPostEmailProps) {
  return (
    <BaseLayout previewText={`New from ${config.org.shortName}: ${title}`}>
      <TerminalPrompt file="new_post.txt" />

      <Section style={{ marginBottom: '24px' }}>
        <Eyebrow margin="0 0 8px">new from the blog</Eyebrow>
        <Headline>{title}</Headline>
      </Section>

      {hasText(image) && <HeroImage title={title} postUrl={postUrl} image={image} />}

      <Section style={{ marginBottom: '24px' }}>
        <Paragraph margin="0 0 8px">{excerpt}</Paragraph>
        <Text
          style={{
            fontFamily: fontStack,
            fontSize: '12px',
            color: colors.dimmed,
            margin: '0',
          }}
        >
          by {author}
        </Text>
      </Section>

      <Section>
        <PrimaryButton href={postUrl}>read more →</PrimaryButton>
      </Section>
    </BaseLayout>
  )
}

export default NewPostEmail
