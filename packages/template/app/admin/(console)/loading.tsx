import { Skeleton } from '@/components/ui/skeleton'

/**
 * Admin pages read the session, so they are dynamic. Next prefetches a dynamic
 * route only down to its nearest loading boundary, so this file is what lets
 * the sidebar links prefetch: a click swaps in this shell at once while the
 * page streams.
 */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10" aria-busy="true">
      <span className="sr-only">loading</span>
      <Skeleton className="mb-6 h-3 w-32" />
      <Skeleton className="mb-10 h-12 w-64" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  )
}
