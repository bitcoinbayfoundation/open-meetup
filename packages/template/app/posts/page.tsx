import Link from 'next/link'
import Image from 'next/image'
import { getPublishedPosts, readingTime } from '@/lib/posts'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { hasText } from '@/lib/text'
import { SITE_TIMEZONE } from '@/lib/datetime'

export const revalidate = 60

export const metadata = genMetadata({
  path: '/posts',
  title: `Blog — ${config.org.name} | Bitcoin News & Updates from ${config.location.city}`,
  description: `Articles, updates, and insights from ${config.org.name} in ${config.location.city}, ${config.location.stateAbbrev}. Read about Bitcoin adoption, community events, and blockchain technology in the ${config.location.areaDescription}.`,
})

function autoExcerpt(markdown: string, maxLength = 160): string {
  const plain = markdown
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]+)\]\(.*?\)/g, '$1')
    .replace(/#{1,6}\s/g, '')
    .replace(/[*_`~>]/g, '')
    .replace(/\n+/g, ' ')
    .trim()
  return plain.length > maxLength ? plain.slice(0, maxLength).trimEnd() + '...' : plain
}

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>
}) {
  const { tag } = await searchParams
  const posts = await getPublishedPosts(tag)

  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">ls ./posts{hasText(tag) ? ` --tag=${tag}` : ''}</span>
        </div>

        <h1 className="mb-16 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          posts<span className="glow text-t-accent">.</span>
        </h1>

        {hasText(tag) && (
          <div className="mb-10 flex items-center gap-3">
            <span className="font-mono text-[0.7rem] text-t-surface/50">filtered by:</span>
            <span className="border border-t-accent/30 px-2 py-0.5 font-mono text-[0.7rem] text-t-accent">
              {tag}
            </span>
            <Link
              href="/posts"
              className="font-mono text-[0.65rem] text-t-surface/40 transition-colors hover:text-t-accent"
            >
              clear
            </Link>
          </div>
        )}

        {posts.length === 0 ? (
          <p className="font-sans text-t-surface/50">No posts yet. Check back soon.</p>
        ) : (
          <div className="flex flex-col gap-8">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/posts/${post.slug}`}
                className="group block border-t border-t-surface/10 pt-8"
              >
                <div className="flex flex-col gap-6 lg:flex-row">
                  {hasText(post.featured_image) && (
                    <div className="shrink-0 lg:w-64">
                      <Image
                        src={post.featured_image}
                        alt={post.title}
                        width={256}
                        height={160}
                        unoptimized
                        className="h-40 w-full border border-t-surface/10 object-cover"
                      />
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="mb-2 flex items-center gap-3">
                      {post.featured && (
                        <span className="border border-t-warm/30 px-1.5 py-0.5 font-mono text-[0.55rem] text-t-warm">
                          ★ featured
                        </span>
                      )}
                      {post.tags.map((t) => (
                        <span
                          key={t.id}
                          className="border border-t-accent/20 px-1.5 py-0.5 font-mono text-[0.55rem] text-t-accent/60"
                        >
                          {t.name}
                        </span>
                      ))}
                    </div>
                    <h2 className="mb-2 font-mono text-xl font-bold text-t-surface lowercase transition-colors group-hover:text-t-accent">
                      {post.title}
                    </h2>
                    <p className="mb-3 font-mono text-[0.65rem] text-t-surface/40">
                      {post.author_name} &middot;{' '}
                      {new Date(post.created_at).toLocaleDateString('en-US', {
                        timeZone: SITE_TIMEZONE,
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}{' '}
                      &middot; {readingTime(post.body)} min read
                    </p>
                    <p className="max-w-[60ch] font-sans text-sm leading-relaxed text-t-surface/60">
                      {hasText(post.excerpt) ? post.excerpt : autoExcerpt(post.body)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
