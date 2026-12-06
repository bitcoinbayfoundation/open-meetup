import { WebClient, type ChatPostMessageArguments } from '@slack/web-api'
import { log } from './logger'
import { hasText } from './text'

const logger = log('slack')

const token = process.env.SLACK_BOT_TOKEN

export const isSlackConfigured = hasText(token)

// Bound to the client. Called by name, it doesn't read as window.postMessage.
const postMessage = hasText(token) ? new WebClient(token).chat.postMessage : null

/** A Block Kit block, as chat.postMessage takes it. */
export type SlackBlock = NonNullable<
  Extract<ChatPostMessageArguments, { blocks: unknown }>['blocks']
>[number]

export async function sendSlackMessage(channel: string, text: string, blocks?: SlackBlock[]) {
  if (!postMessage) {
    logger.warn('SLACK_BOT_TOKEN is not set, skipping message')
    return
  }

  logger.info('sending slack message', { channel })
  await postMessage({
    channel,
    text,
    ...(blocks && { blocks }),
  })
  logger.info('slack message sent', { channel })
}
