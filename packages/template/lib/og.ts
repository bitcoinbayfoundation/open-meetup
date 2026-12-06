import { Metadata } from 'next'
import config from '@/site.config'
import { hasText } from './text'

/** The share image every page falls back to. See the customization docs. */
export const DEFAULT_OG_IMAGE = '/og/default.png'

export const genMetadata = ({
  title,
  description,
  image,
  path,
  noIndex,
}: {
  title?: string
  description?: string
  image?: string
  path?: string
  noIndex?: boolean
}): Metadata => {
  const pageTitle = hasText(title) ? title : config.org.name
  const shareDescription = hasText(description) ? description : config.org.tagline
  const shareImage = hasText(image) ? image : DEFAULT_OG_IMAGE
  return {
    title: pageTitle,
    description: hasText(description) ? description : config.org.description,
    icons: {
      icon: '/favicon.svg',
    },
    ...(noIndex === true && {
      robots: {
        index: false,
        follow: false,
        googleBot: { index: false, follow: false },
      },
    }),
    ...(path !== undefined && {
      alternates: {
        canonical: `${config.url}${path}`,
      },
    }),
    openGraph: {
      title: pageTitle,
      description: shareDescription,
      images: [
        {
          url: shareImage,
          width: 1200,
          height: 630,
          alt: pageTitle,
        },
      ],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description: shareDescription,
      images: [shareImage],
    },
  }
}
