# Getting Started

This guide walks you through putting your meetup website live on Vercel. You don't need to write code. Follow the steps in order.

Only two things are required: a PostgreSQL database and an auth secret. Every integration after that is optional. A feature you haven't set up hides itself or explains what's missing; nothing breaks.

## Prerequisites

You need:

- **Node.js 18+**: [download here](https://nodejs.org)
- **pnpm**: install with `npm install -g pnpm`
- **Vercel CLI**: install with `npm install -g vercel`

The scaffold command below checks for these and offers to install any that are missing.

## Step 1: Scaffold Your Project

```bash
npx @bitcoinbay/open-meetup my-meetup
```

Answer the prompts. The scaffold writes `site.config.ts` with your organization name, location, timezone, programs, colors and notification provider. Your admin email goes into `auth.allowedEmails`, the list of people allowed to create an admin account.

Everything it asks can be changed later in `site.config.ts`. See the [Config Reference](/docs?tab=config-reference).

## Step 2: Deploy to Vercel

```bash
cd my-meetup
vercel
```

The Vercel CLI will:

1. Ask you to log in (first time only)
2. Create a new Vercel project
3. Deploy your site

Your site is now live at a `.vercel.app` URL.

## Step 3: Set Up the Database

The site keeps events, posts, media, subscribers and admin accounts in PostgreSQL.

1. Open your project at [vercel.com](https://vercel.com)
2. Click the **Storage** tab
3. Click **Create Database** and pick a Postgres provider (Neon)
4. Name it (e.g. `my-meetup-db`) and click **Create**
5. Click **Connect to Project**, select your project, then **Connect**

Vercel sets `POSTGRES_URL` (and a direct-connection URL) in your environment variables.

Now create the tables:

```bash
vercel env pull .env.local
pnpm db:migrate
```

You should see each migration applied, then a count:

```
migrate: applying 001_init.sql
migrate: applying 002_store.sql
...
migrate: applied 14
```

The exact list grows as the template adds migrations.

Running it again prints `migrate: up to date`. Each migration runs once.

After this first run you rarely need the command again. Every production build on Vercel applies new migrations before the site is built. Preview builds never touch the database schema.

## Step 4: Add the Auth Secret

Generate a secret for admin sessions:

```bash
openssl rand -base64 32
```

Add it to Vercel:

1. Go to your Vercel project, then **Settings** → **Environment Variables**
2. Key: `BETTER_AUTH_SECRET`
3. Value: paste the secret you just generated
4. Check all environments (Production, Preview, Development)
5. Click **Save**

## Step 5: Redeploy

Environment variables only take effect after a new deployment:

```bash
vercel --prod
```

Or in the Vercel dashboard: **Deployments** → latest → three dots → **Redeploy**.

## Step 6: Run the Doctor

Visit **[/admin/doctor](/admin/doctor)** on your live site. It works before anyone has signed in.

The doctor checks the database, migrations, every integration, your content files, brand assets and the config values you still need to replace. Each item that needs attention links to the guide that fixes it.

Use it as your checklist. Red items stop something from working. Yellow items are optional or still show template defaults.

## Step 7: Create Your Admin Account

1. Visit `https://your-site.vercel.app/admin/signup`
2. Sign up with an email from `site.config.ts` → `auth.allowedEmails`
3. If [Resend](/docs?tab=resend) is set up, click the link in the verification email. Without Resend, the account is ready right away.
4. Set up two-factor authentication at `/admin/setup-2fa`. The admin panel requires it.
5. You're in. The admin panel is at `/admin`

To add team members, add their emails to `auth.allowedEmails` and redeploy. An entry like `"@example.com"` allows everyone at that domain.

## Step 8: Custom Domain

1. In Vercel: **Settings** → **Domains** → **Add Domain**
2. Enter your domain (e.g. `example.com`)
3. Vercel shows DNS records to add at your domain registrar
4. After DNS propagates (minutes to a few hours), Vercel provisions SSL
5. In `site.config.ts`, set `url` to `https://example.com` and `contact.domain` to `example.com`
6. Push and redeploy

`url` must be your production address. Calendar subscribe links, emails and share previews use it.

## Adding Environment Variables

You'll do this for each integration. The process is always:

1. Vercel project → **Settings** → **Environment Variables**
2. Enter the **Key** and **Value**
3. Check all environments (Production, Preview, Development)
4. Click **Save**
5. **Redeploy** (`vercel --prod` or dashboard → Redeploy)

To copy Vercel's variables to your machine for local development:

```bash
vercel env pull .env.local
```

`.env.example` in your project lists every variable, grouped by feature.

## Next Steps

Set up integrations one at a time, as you need them:

| Integration | What it does | Priority |
|-------------|-------------|----------|
| **[Vercel](/docs?tab=vercel)** | Media uploads (Blob), scheduled jobs | Recommended |
| **[Resend](/docs?tab=resend)** | Email verification, password resets, newsletters | Recommended |
| **[Notifications](/docs?tab=telegram)** | Slack or Telegram alerts for messages and payments | Recommended |
| **[Zaprite](/docs?tab=zaprite)** | Bitcoin, Lightning and card donations | When you take donations |
| **[Meetup](/docs?tab=meetup)** | Post events to your Meetup.com group | If you use Meetup.com |
| **[Google Maps](/docs?tab=google-maps)** | Map view on `/map` | Optional |
| **[Analytics](/docs?tab=analytics)** | Google Analytics 4 and Ads conversions | Optional |
| **[Store](/docs?tab=store)** | Merch store at `/store` | Optional |
| **[Lightning](/docs?tab=lightning)** | Lightning Address and L402 tip jar on your own node | Optional |
| **[Square](/docs?tab=square)** | Alerts and thank-you emails for in-person payments | Optional |
| **[Get Involved](/docs?tab=portal)** | Bounties, volunteers and a public ledger | Optional |

Then add your content:

- **[Content Guide](/docs?tab=content-guide)**: about page, FAQs, membership tiers, partners, venues
- **[Customization](/docs?tab=customization)**: colors, logo, favicon, share image, navigation
