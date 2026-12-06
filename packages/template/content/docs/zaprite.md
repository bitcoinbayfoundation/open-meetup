# Zaprite

[Zaprite](https://zaprite.com) runs checkout for your site: Bitcoin, Lightning, card and bank transfer, on one hosted page.

**Optional.** Without Zaprite, `/donate` still shows your membership tiers, other ways to give and FAQs. Where the one-time donation form would be, it shows `donations.customDonateMessage` from `site.config.ts`, or "Online donations aren't set up yet. Contact us to give."

## What It Powers

- **One-time donations**: visitors pick an amount on `/donate` and pay on Zaprite (needs `donations.enabled: true`)
- **Store checkout**: buying merch at `/store` ([Store](/docs?tab=store))
- **Fund a bounty**: `/get-involved/fund` on the [Get Involved portal](/docs?tab=portal)
- **Payment alerts**: a Telegram or Slack message for every paid order ([Notifications](/docs?tab=telegram))
- **Orders dashboard**: orders and totals at `/admin/zaprite` (in the admin menu when `donations.enabled` is `true`)

## Setup

### 1. Create a Zaprite Account

1. Go to [zaprite.com](https://zaprite.com) and sign up
2. Complete your organization profile
3. Connect your payment methods. Follow Zaprite's onboarding to link your Bitcoin wallet, bank account or card processor.

> **Zaprite Docs:** [docs.zaprite.com](https://docs.zaprite.com)

### 2. Create an API Key

1. In Zaprite → **Settings** → **API**
2. Click **Generate API Key**
3. Copy the key

### 3. Add to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value | Example |
|-----|-------|---------|
| `ZAPRITE_API_KEY` | Your API key | `a1b2c3d4-e5f6-...` |

Check all environments → **Save** → **Redeploy**.

### 4. Turn On Donations

In `site.config.ts`:

```typescript
donations: {
  enabled: true,
},
```

This also shows the **Donate** button in the navigation and the **zaprite** entry in the admin menu. Push and redeploy.

### 5. Set Up the Webhook

The webhook tells your site when an order is paid. Payment alerts need it, and the store needs it to record orders.

1. In Zaprite → **Settings** → **Webhooks**
2. Add the URL `https://example.com/api/webhooks/zaprite` (your domain)
3. Select the order change event (`order.change`)
4. Save

The site looks each order up in Zaprite before acting on it, and ignores orders that aren't paid yet.

## How Donations Work

1. A visitor picks an amount on `/donate` (minimum $1)
2. Your site creates a Zaprite order
3. The visitor pays on Zaprite's checkout page
4. Zaprite sends them back to `/donate/thank-you`
5. The webhook fires and you get an alert

## Membership Tiers

Recurring membership tiers on `/donate` don't go through this integration. Each tier links to a recurring checkout you create yourself (Zaprite, Square, Stripe or any payment link). See **Donation Tiers** in the [Content Guide](/docs?tab=content-guide).
