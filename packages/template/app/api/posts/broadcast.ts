import { render } from '@react-email/render'
import { NewPostEmail } from '@/emails/new-post'
import type { log } from '@/lib/logger'
import type { Post } from '@/lib/posts'
import { sendBroadcast } from '@/lib/resend'
import config from '@/site.config'

/** The route's own logger, so these lines keep its name. */
type Logger = ReturnType<typeof log>

/**
 * Emails the post to a Resend segment. Failures are logged, never thrown:
 * the post is saved either way. `context` names the post in the logs.
 */
export async function broadcastPost(
  logger: Logger,
  post: Post,
  segmentId: string,
  context: { postId: string } | { id: string },
): Promise<void> {
  try {
    const html = await render(
      NewPostEmail({
        title: post.title,
        excerpt: post.excerpt ?? post.body.slice(0, 200) + '...',
        author: post.author_name,
        postUrl: `${config.url}/posts/${post.slug}`,
        image: post.featured_image ?? undefined,
      }),
    )

    const sent = await sendBroadcast({
      name: `New Post: ${post.title}`,
      subject: `New from ${config.org.shortName}: ${post.title}`,
      html,
      segmentId,
    })

    if (!sent.ok) {
      logger.error('broadcast failed', { ...context, error: sent.error })
    } else {
      logger.info('broadcast sent for post', context)
    }
  } catch (err) {
    logger.error('broadcast error', { err, ...context })
  }
}
