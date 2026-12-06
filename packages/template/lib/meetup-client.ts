import { z } from 'zod'
import config from '@/site.config'
import { readJson } from './json'
import { log } from './logger'
import { hasText } from './text'

/**
 * The Meetup GraphQL API: the access token, and one request that parses the
 * response's `data` through the caller's schema.
 */

const logger = log('meetup')

const MEETUP_API_URL = 'https://api.meetup.com/gql-ext'

/** The organization's Meetup group: where events are posted and read from. */
export const GROUP_URLNAME = config.meetup?.groupSlug ?? ''

export const isMeetupConfigured =
  hasText(GROUP_URLNAME) &&
  hasText(process.env.MEETUP_CLIENT_ID) &&
  hasText(process.env.MEETUP_CLIENT_SECRET) &&
  (hasText(process.env.MEETUP_OAUTH_TOKEN) || hasText(process.env.MEETUP_OAUTH_REFRESH_TOKEN))

let cachedAccessToken: string | null = null

/** What the OAuth token endpoint answers on a 2xx. */
const TokenResponse = z.object({
  access_token: z.string().optional(),
  error: z.string().optional(),
})

async function refreshAccessToken(): Promise<string> {
  logger.info('refreshing access token')
  const clientId = process.env.MEETUP_CLIENT_ID
  const clientSecret = process.env.MEETUP_CLIENT_SECRET
  const refreshToken = process.env.MEETUP_OAUTH_REFRESH_TOKEN

  if (!hasText(clientId) || !hasText(clientSecret) || !hasText(refreshToken)) {
    throw new Error('Missing MEETUP_CLIENT_ID, MEETUP_CLIENT_SECRET, or MEETUP_OAUTH_REFRESH_TOKEN')
  }

  const res = await fetch('https://secure.meetup.com/oauth2/access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    logger.warn('token refresh failed', { status: res.status })
    throw new Error(`Meetup token refresh failed ${res.status}: ${text}`)
  }

  const data = await readJson(res, TokenResponse)
  if (hasText(data.error)) {
    logger.warn('token refresh error', { error: data.error })
    throw new Error(`Meetup token refresh error: ${data.error}`)
  }
  if (data.access_token === undefined) {
    throw new Error('Meetup token refresh returned no access token')
  }

  cachedAccessToken = data.access_token
  return data.access_token
}

async function getAccessToken(): Promise<string> {
  if (hasText(cachedAccessToken)) {
    logger.info('using cached access token')
    return cachedAccessToken
  }

  const token = process.env.MEETUP_OAUTH_TOKEN
  if (hasText(token)) {
    logger.info('using static access token from env')
    cachedAccessToken = token
    return token
  }

  logger.info('no cached token, refreshing')
  return refreshAccessToken()
}

/** A GraphQL error, as the response's `errors` and a mutation's `errors` both carry it. */
const GraphQLError = z.object({ message: z.string() })

/** A mutation's own `errors` list. */
export const MutationErrors = z.array(GraphQLError).nullish()

/** Throws `prefix: message, message` when a mutation reports errors. */
export function throwIfErrors(prefix: string, errors: z.infer<typeof MutationErrors>): void {
  if (errors && errors.length > 0) {
    throw new Error(`${prefix}: ${errors.map((e) => e.message).join(', ')}`)
  }
}

const GraphQLResponse = z.object({
  data: z.unknown(),
  errors: z.array(GraphQLError).nullish(),
})

function post(token: string, query: string, variables: object): Promise<Response> {
  return fetch(MEETUP_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  })
}

/** One GraphQL request; its `data` parsed through `schema`. Throws on any error. */
export async function meetupFetch<S extends z.ZodType>(
  query: string,
  variables: object,
  schema: S,
): Promise<z.output<S>> {
  if (!isMeetupConfigured) {
    throw new Error(
      'Meetup is not configured: set meetup.groupSlug in site.config.ts and the MEETUP_* env vars',
    )
  }
  logger.info('meetup API request')
  let res = await post(await getAccessToken(), query, variables)

  // If unauthorized, try refreshing the token once
  if (res.status === 401) {
    logger.warn('received 401, retrying with refreshed token')
    res = await post(await refreshAccessToken(), query, variables)
  }

  if (!res.ok) {
    const text = await res.text()
    logger.error('meetup API error', { status: res.status, body: text })
    throw new Error(`Meetup API error ${res.status}: ${text}`)
  }

  const json = await readJson(res, GraphQLResponse)
  throwIfErrors('Meetup GraphQL error', json.errors)
  return schema.parse(json.data)
}

/** A group's events connection, `node` parsed by the caller's schema. */
export function groupEvents<S extends z.ZodType>(node: S) {
  return z.object({
    groupByUrlname: z
      .object({
        events: z.object({ edges: z.array(z.object({ node })).nullish() }).nullish(),
      })
      .nullish(),
  })
}
