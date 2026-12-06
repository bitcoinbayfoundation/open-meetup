# Square

If you take payments with [Square](https://squareup.com), for example at a merch table, by invoice, or as recurring donations, the site can tell your team about each one and thank donors by email.

**Optional.** Square doesn't power any checkout on the site. It only listens to Square's webhook. It stays out of the [doctor](/admin/doctor) until you set a Square access token.

## What It Powers

| Square event | What the site does |
|--------------|-------------------|
| A payment completes | Alert with amount, customer, item and receipt link. If the payment is a donation, a thank-you email to the customer. |
| An invoice is paid | Alert. If the invoice belongs to a subscription, it's treated as a recurring donation and the customer gets a thank-you email. |
| A subscription starts | "New recurring donor" alert |
| A subscription is cancelled or deactivated | Alert |

A payment counts as a **donation** when one of its items has "donat" in its name ("Donation", "Donate $25") or has the same name as a tier in `content/donation-tiers.json`.

Alerts need [Notifications](/docs?tab=telegram). Thank-you emails need [Resend](/docs?tab=resend) and an email address on the Square customer.

Card payments that Zaprite runs through Square (their note starts with "Zaprite Order") are skipped; the [Zaprite](/docs?tab=zaprite) webhook reports those.

## Setup

### 1. Create a Square App

1. Go to [developer.squareup.com](https://developer.squareup.com/apps) and sign in with your Square account
2. Click **Create an application** and name it (e.g. `meetup-website`)
3. Open the app's **Credentials** page
4. Copy the **Production access token**
5. Switch to **Sandbox** and copy the **Sandbox access token**

The site reads orders and customers with the token, to name the item and the customer in alerts.

> **Square Docs:** [developer.squareup.com/docs](https://developer.squareup.com/docs)

### 2. Add a Webhook Subscription

Do this once in **Production** and once in **Sandbox**.

1. In your app, open **Webhooks** → **Subscriptions** → **Add subscription**
2. URL: `https://example.com/api/webhooks/square` (your domain)
3. Select these events:
   - `payment.created`
   - `payment.updated`
   - `invoice.payment_made`
   - `subscription.created`
   - `subscription.updated`
4. Save, then copy the subscription's **Signature key**

For the Sandbox subscription, use the address of a preview deployment, or of your local site through a tunnel.

### 3. Add to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value | Environments |
|-----|-------|--------------|
| `SQUARE_ACCESS_TOKEN` | Production access token | Production |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Production signature key | Production |
| `SANDBOX_SQUARE_ACCESS_TOKEN` | Sandbox access token | Preview, Development |
| `SANDBOX_SQUARE_WEBHOOK_SIGNATURE_KEY` | Sandbox signature key | Preview, Development |

**Save** → **Redeploy**.

### 4. Test It

1. Visit [/admin/doctor](/admin/doctor). **Square** should be green.
2. In Square, send a small test payment, or create a sandbox payment against a preview deployment
3. The alert should arrive within seconds

## Sandbox and Production

The site picks which Square environment to use:

- **Production deployments** use `SQUARE_ACCESS_TOKEN` and `SQUARE_WEBHOOK_SIGNATURE_KEY`
- **Preview deployments** always use the `SANDBOX_` pair
- **Local development** uses the `SANDBOX_` pair

`SQUARE_ENV` overrides this. `SQUARE_ENV=sandbox` uses Sandbox everywhere, including production. `SQUARE_ENV=production` makes local development use Production. Previews stay on Sandbox either way.

## Webhook Address

Square signs each webhook with the exact URL it was sent to. The site checks the signature against `<your site address>/api/webhooks/square`.

If Square sends to a different address, for example `https://www.example.com/...` while your site address is `https://example.com`, every webhook fails the check. Set `SQUARE_WEBHOOK_URL` to the exact URL in your Square subscription.

Each webhook is handled once. When you have a database, repeats of the same Square event are ignored.
