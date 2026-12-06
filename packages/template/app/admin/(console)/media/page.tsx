import { BLOB, IntegrationMissingPage } from '@/components/admin/integration-notice'
import { getAllMedia, getFoldersWithCounts, isBlobConfigured } from '@/lib/media'
import { requireAdmin } from '@/lib/require-admin'
import MediaExplorer from './media-explorer'

export default async function AdminMediaPage() {
  await requireAdmin()
  // Every file in the library lives in Blob storage; without it there is nothing to show or upload to.
  if (!isBlobConfigured) {
    return <IntegrationMissingPage title="media" integration={BLOB} />
  }

  const [media, folders] = await Promise.all([getAllMedia(), getFoldersWithCounts()])

  return <MediaExplorer initialMedia={media} initialFolders={folders} />
}
