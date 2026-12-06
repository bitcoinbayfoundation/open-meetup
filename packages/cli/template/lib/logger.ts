type LogLevel = 'info' | 'warn' | 'error'

interface LogPayload {
  [key: string]: unknown
}

/** Keeps enough of an address to correlate log lines without storing it. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  return `${local.slice(0, 3)}***@${domain}`
}

/** Errors don't survive JSON.stringify; flatten them wherever they appear. */
function serialize(value: unknown): unknown {
  if (value instanceof Error) {
    const digest = 'digest' in value ? value.digest : undefined
    return {
      message: value.message,
      name: value.name,
      stack: value.stack,
      ...(digest !== undefined && { digest }),
    }
  }
  return value
}

function formatLog(level: LogLevel, context: string, message: string, payload?: LogPayload) {
  const entry: LogPayload = {
    level,
    context,
    message,
    ts: new Date().toISOString(),
  }
  for (const [key, value] of Object.entries(payload ?? {})) {
    entry[key] = serialize(value)
  }
  return JSON.stringify(entry)
}

/**
 * Structured JSON logger. Every level takes the same arguments; pass a
 * caught error inside the payload (`logger.error("msg", { err })`).
 */
function createLogger(context: string) {
  return {
    info(message: string, payload?: LogPayload) {
      // stdout, as console.log writes it; the lint allows console only for warn and error
      process.stdout.write(`${formatLog('info', context, message, payload)}\n`)
    },
    warn(message: string, payload?: LogPayload) {
      console.warn(formatLog('warn', context, message, payload))
    },
    error(message: string, payload?: LogPayload) {
      console.error(formatLog('error', context, message, payload))
    },
  }
}

export const log = createLogger
