import { readFileSync } from 'node:fs'

/** Points lib/ldk at the regtest payer (source the regtest env.sh first). Import before lib/ldk. */
export const env = (name: string) => {
  const v = process.env[name]
  if (!v) throw new Error(`${name} is required (source the regtest env.sh)`)
  return v
}

process.env.LDK_SERVER_URL ??= env('LDK_SERVER_URL')
process.env.LDK_SERVER_CA ??= readFileSync(env('LDK_SERVER_CERT_PATH'), 'utf8')
process.env.LDK_SERVER_MACAROON ??= readFileSync(env('LDK_SERVER_MACAROON_PATH'), 'utf8').trim()
