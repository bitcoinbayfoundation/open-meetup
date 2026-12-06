import config from '@/site.config'
import { isSlackConfigured, sendSlackMessage } from './slack'
import { hasText } from './text'

// Operator alerts (contact form, sales, portal activity) go to one place,
// chosen in site.config.ts: a Slack channel or a Telegram chat.

const provider = config.notifications?.provider

// ── Slack ────────────────────────────────────────────────────
const isSlack = provider === 'slack' && isSlackConfigured

// ── Telegram ─────────────────────────────────────────────────
const telegramToken = process.env.TELEGRAM_BOT_TOKEN
const telegramChatId = process.env.TELEGRAM_CHAT_ID
const telegram =
  provider === 'telegram' && hasText(telegramToken) && hasText(telegramChatId)
    ? { token: telegramToken, chatId: telegramChatId }
    : null

async function sendTelegram({ token, chatId }: { token: string; chatId: string }, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
  })
  if (!res.ok) throw new Error(`Telegram sendMessage failed: ${res.status} ${await res.text()}`)
}

// ── Unified API ──────────────────────────────────────────────
export const isNotificationsConfigured = isSlack || telegram !== null

/**
 * Sends `text` (*bold* renders on both providers) to the configured one.
 * False when none is configured; throws when the provider refuses it.
 */
export async function sendNotification(text: string): Promise<boolean> {
  if (isSlack) {
    await sendSlackMessage(config.notifications?.slackChannel ?? 'general', text)
    return true
  }
  if (telegram) {
    await sendTelegram(telegram, text)
    return true
  }
  return false
}
