import type { Instrumentation } from 'next'
import { log } from '@/lib/logger'

const logger = log('request-error')

/**
 * Every uncaught server error lands here: page renders, route handlers,
 * server actions and the proxy. One structured line with the route attached
 * means a failing route never needs its own try/catch just to be visible.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  logger.error('unhandled server error', {
    err,
    method: request.method,
    path: request.path.split('?')[0],
    route: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
    revalidateReason: context.revalidateReason,
  })
}
