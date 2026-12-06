import type { MetadataRoute } from 'next'
import config from '@/site.config'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/', '/claims/'],
      },
      // Explicitly allow AI search crawlers
      {
        userAgent: [
          'GPTBot',
          'ChatGPT-User',
          'PerplexityBot',
          'ClaudeBot',
          'anthropic-ai',
          'Google-Extended',
          'Bingbot',
        ],
        allow: '/',
        disallow: ['/admin/', '/api/', '/claims/'],
      },
    ],
    sitemap: `${config.url}/sitemap.xml`,
  }
}
