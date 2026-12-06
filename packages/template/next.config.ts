import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: 'secure.meetupstatic.com',
      },
    ],
  },
  async redirects() {
    return [
      // One origin for pages. Sign-in checks the request's Origin against the
      // site URL, so a page served from www. could never sign anyone in.
      // Machine endpoints stay put: a client that doesn't follow redirects, or
      // drops Authorization on a new host (curl -L), would break.
      {
        source: '/:path((?!api/|\\.well-known/).*)',
        has: [{ type: 'host', value: 'www\\.(?<apex>.+)' }],
        destination: 'https://:apex/:path*',
        permanent: true,
      },
      // Paths people commonly guess
      { source: '/index', destination: '/', permanent: true },
      { source: '/about-us', destination: '/about', permanent: true },
      { source: '/privacy-policy', destination: '/privacy', permanent: true },
      { source: '/maps', destination: '/map', permanent: true },
      { source: '/events/ical', destination: '/events.ics', permanent: true },
    ]
  },
}

export default nextConfig
