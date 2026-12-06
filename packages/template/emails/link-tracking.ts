/**
 * Newsletter link tracking.
 *
 * Rewrites outbound URLs to route through `/r/nl:<newsletterId>?to=<url>` so we
 * can count clicks per newsletter. Only http(s) URLs are wrapped; mailto:,
 * tel:, anchor links, and template tokens like {{RESEND_UNSUBSCRIBE_URL}} are
 * left alone.
 */

import config from '../site.config'

const BASE_URL = config.url

function isHttpUrl(url: string): boolean {
  if (url === '') return false
  const lower = url.trim().toLowerCase()
  if (!(lower.startsWith('http://') || lower.startsWith('https://'))) return false
  return true
}

/**
 * Wrap a single URL in the tracking redirect. If the URL isn't a plain
 * http(s) URL (mailto, tel, template token, anchor, etc.), return as-is.
 */
export function wrapTrackingUrl(url: string, newsletterId: string): string {
  if (newsletterId === '') return url
  if (!isHttpUrl(url)) return url

  // Don't double-wrap our own tracking URLs.
  if (url.startsWith(`${BASE_URL}/r/`)) return url

  const campaign = `nl:${newsletterId}`
  return `${BASE_URL}/r/${encodeURIComponent(campaign)}?to=${encodeURIComponent(url)}`
}

/**
 * Rewrite all markdown link and image `href`s in a body of markdown text.
 *
 * Handles:
 *   [text](https://example.com)
 *   [text](https://example.com "title")
 *   <https://example.com>
 *
 * Skips:
 *   [text](mailto:foo@bar.com)
 *   [text](#anchor)
 *   [text](/relative-path)   — internal, don't need tracking
 *   ![alt](https://.../img.png)  — images: don't wrap image sources
 */
export function rewriteMarkdownLinks(body: string, newsletterId: string): string {
  if (body === '' || newsletterId === '') return body

  // [text](url "optional title")  — but NOT ![alt](url) images.
  // Negative lookbehind on `!`.
  const inlineLink = /(?<!!)\[([^\]]*)\]\((\s*)(https?:\/\/[^\s)]+)((?:\s+"[^"]*")?)(\s*)\)/g
  let out = body.replace(
    inlineLink,
    (_m: string, text: string, lead: string, url: string, title: string, trail: string) => {
      const wrapped = wrapTrackingUrl(url, newsletterId)
      return `[${text}](${lead}${wrapped}${title}${trail})`
    },
  )

  // Autolinks: <https://example.com>
  const autoLink = /<(https?:\/\/[^\s>]+)>/g
  out = out.replace(autoLink, (_m: string, url: string) => {
    return `<${wrapTrackingUrl(url, newsletterId)}>`
  })

  return out
}
