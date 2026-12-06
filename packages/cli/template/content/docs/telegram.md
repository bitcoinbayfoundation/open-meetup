# Notifications

The site sends your team an alert when something needs attention: a contact form message, a payment, or activity on the Get Involved portal. Alerts go to one place: a **Telegram** chat or a **Slack** channel.

**Recommended.** Without notifications, contact form messages still land in `/admin/messages` (when you have a database), but nobody hears about them right away.

## What It Powers

- **Contact form**: name, email and message
- **Zaprite payments**: donations, store orders and bounty funding, with amount and payment method
- **Square payments**: in-person sales, recurring donations and cancelled donors ([Square](/docs?tab=square))
- **L402 tips**: each paid tip on `/api/l402` ([Lightning](/docs?tab=lightning))
- **Get Involved portal**: new claims, proof, meetup requests, volunteer sign-ups and payout alerts ([Get Involved](/docs?tab=portal))

The contact form needs a database or notifications. With neither, it tells visitors it isn't set up yet.

## Choose a Provider

Set the provider in `site.config.ts`:

```typescript
notifications: {
  provider: "telegram",   // or "slack"
},
```

The scaffold sets this for you. Then follow the matching section below.

## Telegram

### 1. Create a Bot with @BotFather

1. Open Telegram and search for **@BotFather** (or go to [t.me/BotFather](https://t.me/BotFather))
2. Send `/newbot`
3. Choose a **name** for your bot (e.g. "Greater Austin Bitcoin Alerts")
4. Choose a **username**. It must end in `bot` (e.g. `austin_btc_alerts_bot`)
5. BotFather replies with your **bot token**:
   ```
   123456789:ABCdefGhIjKlmNoPqRsTuVwXyZ
   ```
6. Save the token for step 3

### 2. Get Your Chat ID

You need the ID of the chat where alerts should go.

**Easiest: @RawDataBot**

1. Create a Telegram group for your team (or use an existing one)
2. Add your bot to the group
3. Add **@RawDataBot** to the group
4. It posts the chat info. Look for `"id": -100xxxxxxxxxx`
5. That negative number is your **chat ID**
6. Remove @RawDataBot from the group

**For DMs with the bot (no group):**

1. Message your bot directly
2. Visit `https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates`
3. Find `"chat":{"id":`. That number is your chat ID (positive for DMs)

### 3. Add to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value | Example |
|-----|-------|---------|
| `TELEGRAM_BOT_TOKEN` | Bot token from BotFather | `123456789:ABCdef...` |
| `TELEGRAM_CHAT_ID` | Chat ID from step 2 | `-1001234567890` |

Check all environments → **Save** → **Redeploy**.

## Slack

### 1. Create a Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps) → **Create New App** → **From scratch**
2. Under **OAuth & Permissions**, add the `chat:write` bot scope
3. Click **Install to Workspace**
4. Copy the **Bot User OAuth Token** (`xoxb-...`)
5. In Slack, invite the bot to your alerts channel: `/invite @your-bot-name`

### 2. Add to Vercel

| Key | Value |
|-----|-------|
| `SLACK_BOT_TOKEN` | `xoxb-xxxxxxxxxxxxx` |

Check all environments → **Save** → **Redeploy**.

### 3. Set the Channel

```typescript
notifications: {
  provider: "slack",
  slackChannel: "website-alerts",
},
```

Without `slackChannel`, alerts go to `general`.

### Slack Events (Optional)

The site has a Slack Events endpoint at `/api/webhooks/slack`. It checks Slack's signature, answers Slack's URL check, and logs events. Alerts don't need it. If you point a Slack Events subscription at it, copy the app's **Signing Secret** (under **Basic Information**) into Vercel as `SLACK_SIGNING_SECRET`. Without it, the endpoint refuses every request.

## Test It

1. Visit [/admin/doctor](/admin/doctor). **Notifications** should be green.
2. Submit the contact form on your live site. The alert should arrive within seconds.
