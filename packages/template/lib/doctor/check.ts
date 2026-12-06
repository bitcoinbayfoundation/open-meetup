import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { hasText } from '@/lib/text'

export type Status = 'ok' | 'warning' | 'error'

export interface Check {
  name: string
  status: Status
  description: string
  docLink?: string
  detail?: string
}

/** The file's SHA-256, or null when it doesn't exist. Callers pass literal paths so the bundler can trace them. */
export function fileHash(file: string): string | null {
  if (!fs.existsSync(file)) return null
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

export const isSet = (key: string) => hasText(process.env[key])

/**
 * One check: `ok` when the condition holds; otherwise `status` (a warning by
 * default) with the detail and a link to the docs that fix it.
 */
export function check(
  name: string,
  ok: boolean,
  opts: {
    description: string
    okDetail?: string
    failDetail: string
    tab: string
    status?: Status
  },
): Check {
  return {
    name,
    status: ok ? 'ok' : (opts.status ?? 'warning'),
    description: opts.description,
    detail: ok ? opts.okDetail : opts.failDetail,
    ...(ok ? {} : { docLink: `/docs?tab=${opts.tab}` }),
  }
}

/** A feature switched off in site.config.ts: shown so operators know it exists. */
export function off(name: string, description: string, tab: string): Check {
  return { name, status: 'ok', description, detail: 'off', docLink: `/docs?tab=${tab}` }
}
