import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { hasText } from '@/lib/text'
import { DEFAULT_OG_IMAGE } from '@/lib/og'
import { SITE_TIMEZONE } from '@/lib/datetime'
import { serializeJsonLd } from '@/lib/json-ld'
import { getPostBySlug, readingTime } from '@/lib/posts'
import { notFound } from 'next/navigation'
import MarkdownRenderer from './markdown-renderer'
import config from '@/site.config'

export const revalidate = 60

// Empty list: pages render on first visit and are then cached (ISR), instead
// of rendering dynamically on every request.
export async function generateStaticParams() {
  return []
}

type Props = {
  params: Promise<{ slug: string }>
}

/** The first lines of the body as plain text, for when a post has no summary of its own. */
function bodySnippet(body: string): string {
  return body.slice(0, 160).replace(/[#*_`\n]/g, '')
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPostBySlug(slug)
  if (!post) return { title: 'Post Not Found' }

  const title = hasText(post.meta_title) ? post.meta_title : `${post.title} • ${config.org.name}`
  const description =
    [post.meta_description, post.excerpt, bodySnippet(post.body)].find(hasText) ?? ''
  const ogImage = [post.og_image, post.featured_image].find(hasText) ?? DEFAULT_OG_IMAGE

  return {
    title,
    description,
    alternates: {
      canonical: `${config.url}/posts/${slug}`,
    },
    openGraph: {
      title,
      description,
      images: [{ url: ogImage }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  }
}

function postJsonLd(post: {
  title: string
  slug: string
  body: string
  excerpt: string | null
  author_name: string
  featured_image: string | null
  created_at: string
  updated_at: string
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: [post.excerpt, bodySnippet(post.body)].find(hasText) ?? '',
    author: {
      '@type': 'Person',
      name: post.author_name,
    },
    publisher: {
      '@type': 'Organization',
      name: config.org.name,
      url: config.url,
      logo: {
        '@type': 'ImageObject',
        url: `${config.url}/brand/logo.svg`,
      },
    },
    url: `${config.url}/posts/${post.slug}`,
    datePublished: post.created_at,
    dateModified: post.updated_at,
    ...(hasText(post.featured_image) ? { image: post.featured_image } : {}),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${config.url}/posts/${post.slug}`,
    },
    isPartOf: {
      '@type': 'Blog',
      name: `${config.org.name} Blog`,
      url: `${config.url}/posts`,
    },
  }
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params
  const post = await getPostBySlug(slug)
  if (!post) notFound()

  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(postJsonLd(post)) }}
      />
      <div className="mx-auto max-w-[800px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">cat {slug}.md</span>
        </div>

        {post.tags.length > 0 && (
          <div className="mb-4 flex gap-2">
            {post.tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/posts?tag=${tag.slug}`}
                className="border border-t-accent/20 px-2 py-0.5 font-mono text-[0.6rem] text-t-accent/60 transition-colors hover:border-t-accent hover:text-t-accent"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}

        <h1 className="mb-4 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.95] font-bold tracking-[-0.02em] text-t-surface lowercase">
          {post.title}
        </h1>

        <p className="mb-10 font-mono text-[0.7rem] text-t-surface/40">
          {post.author_name} &middot;{' '}
          {new Date(post.created_at).toLocaleDateString('en-US', {
            timeZone: SITE_TIMEZONE,
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}{' '}
          &middot; {readingTime(post.body)} min read
        </p>

        {hasText(post.featured_image) && (
          <Image
            src={post.featured_image}
            alt={post.title}
            width={800}
            height={450}
            unoptimized
            className="mb-10 w-full border border-t-surface/10"
          />
        )}

        <div className="prose-dark">
          <MarkdownRenderer content={post.body} />
        </div>
      </div>
    </main>
  )
}
