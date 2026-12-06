import manifest from './asset-manifest.json'

const assetMap: Partial<Record<string, string>> = manifest

export function asset(path: string): string {
  return assetMap[path] ?? path
}
