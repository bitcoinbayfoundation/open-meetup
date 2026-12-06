# Vercel

Vercel hosts your website, database, file storage and scheduled jobs. It's the recommended way to run your site: automatic deployments, SSL, and a free tier that covers most meetups.

> **Vercel Docs:** [vercel.com/docs](https://vercel.com/docs)

## Why Vercel

- **Push to deploy**: connect GitHub and every push goes live
- **Postgres**: a database from the Storage tab, no separate account to manage
- **Blob storage**: uploads for media, event and post images
- **Cron jobs**: the scheduled jobs in `vercel.json` run on their own
- **Preview deployments**: every pull request gets its own URL for testing
- **Free tier**: covers most meetup sites

## Vercel CLI Setup

The Vercel CLI deploys and manages your project from the terminal.

```bash
npm install -g vercel
vercel login
```

> **Docs:** [vercel.com/docs/cli](https://vercel.com/docs/cli)

### Linking Your Project

If you created the Vercel project in the dashboard:

```bash
vercel link
```

This connects your local folder to the project so commands like `vercel env pull` work.

## Postgres

Your site stores events, posts, media, resources, contact messages, newsletters, store orders and admin accounts in PostgreSQL.

> **Docs:** [vercel.com/docs/storage](https://vercel.com/docs/storage)

### Setup

1. Open your Vercel project dashboard
2. Click the **Storage** tab
3. Click **Create Database** and pick a Postgres provider (Neon)
4. Name it (e.g. `meetup-db`) and click **Create**
5. Click **Connect to Project**, select your project, then **Connect**

Vercel adds `POSTGRES_URL` to your environment variables. It also adds a direct connection URL (`DATABASE_URL_UNPOOLED` or `POSTGRES_URL_NON_POOLING`), which migrations use when present.

### Running Migrations

After creating the database, create the tables:

```bash
vercel env pull .env.local    # download env vars locally
pnpm db:migrate               # apply every migration not yet applied
```

`pnpm db:migrate` applies the files in `migrations/` in order. Each runs once and is recorded in a `schema_migrations` table, so running the command again is safe.

You don't need to run it on every update. `pnpm build` migrates the database on **production** builds on Vercel, before the site is built. A failed migration fails the build, so a broken schema never goes live. **Preview** builds skip migrations and never change the production schema.

If your database was created by an earlier copy of the template, run `pnpm db:migrate` once by hand. `001_init` is safe on existing tables. `005_drop_contact_groups` removes the old contact group tables; subscriber groups live in Resend segments.

The [doctor](/admin/doctor) shows any migrations still pending.

### Local Development

Pull your Vercel env vars so local dev connects to the same database:

```bash
vercel env pull .env.local
pnpm dev
```

Your local site now uses the Vercel database. Changes you make locally (new posts, uploads) show up in production too.

A local Postgres on `localhost` or `127.0.0.1` also works. It connects without TLS.

## Blob (File Storage)

Blob storage holds uploads: event photos, post images, media library files and bounty proof files.

> **Docs:** [vercel.com/docs/storage/vercel-blob](https://vercel.com/docs/storage/vercel-blob)

### Setup

1. In your Vercel project, open the **Storage** tab
2. Click **Create Database** → **Blob**
3. Name it (e.g. `meetup-media`) and click **Create**
4. Click **Connect to Project**, select your project, then **Connect**

Vercel adds `BLOB_READ_WRITE_TOKEN`. This turns on the uploader in the media library at `/admin/media`. It accepts images, video and iPhone HEIC photos (converted on upload).

## Cron Jobs

`vercel.json` schedules two daily jobs for the [Get Involved portal](/docs?tab=portal):

| Path | Time (UTC) | What it does |
|------|-----------|--------------|
| `/api/cron/proof-sweep` | 08:30 | Deletes uploaded proof files no claim uses |
| `/api/cron/payouts` | 09:45 | Settles payouts still in flight and audits the payout node |

Vercel calls each with your `CRON_SECRET`. Without it, the jobs are refused.

1. Generate a secret: `openssl rand -hex 32`
2. Add it to Vercel as `CRON_SECRET` (Production is enough)
3. Redeploy

`CRON_SECRET` is required when the portal is on. With the portal off, the jobs answer that it's disabled and do nothing. They also skip when Blob storage or the payout node isn't set up.

> **Docs:** [vercel.com/docs/cron-jobs](https://vercel.com/docs/cron-jobs)

## Environment Variables

All integration keys live in Vercel's environment variables. `.env.example` in your project lists every one, grouped by feature.

> **Docs:** [vercel.com/docs/environment-variables](https://vercel.com/docs/environment-variables)

### How to Add

1. Go to your Vercel project → **Settings** → **Environment Variables**
2. Enter the **Key** (e.g. `RESEND_API_KEY`) and **Value**
3. Check environments: **Production**, **Preview**, **Development**
4. Click **Save**
5. **Redeploy** for changes to take effect

### Syncing to Local

Download your Vercel env vars to your machine:

```bash
vercel env pull .env.local
```

Run this whenever you add variables in the dashboard.

### Required Variables

| Variable | How to Get It |
|----------|--------------|
| `POSTGRES_URL` | Set by Vercel when you connect a database (see above) |
| `BETTER_AUTH_SECRET` | Generate: `openssl rand -base64 32` |

### Site Address Variables

The site works out its own address from Vercel's built-in variables. Set these only to override that.

| Variable | When to set it |
|----------|----------------|
| `NEXT_PUBLIC_SITE_URL` | Your production address, e.g. `https://example.com`, when Vercel's production domain isn't the one you want in links and callbacks. Also the local address in development. |
| `SITE_URL` | Same as `NEXT_PUBLIC_SITE_URL`; used when that one isn't set. |
| `STAGING_URL` | The address of a staging deployment. Preview builds of a `staging` or `release` branch are treated as staging too. |
| `BETTER_AUTH_URL` | The base address for share-image links in page metadata. Defaults to `url` in `site.config.ts`. |

### Optional Variables

| Variable | Service | Guide |
|----------|---------|-------|
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob | See above |
| `CRON_SECRET` | Vercel Cron | See above |
| `RESEND_API_KEY`, `RESEND_AUDIENCE_ID`, `RESEND_GENERAL_SEGMENT_ID` | Resend | [Setup guide](/docs?tab=resend) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Telegram | [Setup guide](/docs?tab=telegram) |
| `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET` | Slack | [Setup guide](/docs?tab=telegram) |
| `MEETUP_CLIENT_ID`, `MEETUP_CLIENT_SECRET`, `MEETUP_OAUTH_TOKEN`, `MEETUP_OAUTH_REFRESH_TOKEN` | Meetup | [Setup guide](/docs?tab=meetup) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Maps | [Setup guide](/docs?tab=google-maps) |
| `ZAPRITE_API_KEY` | Zaprite | [Setup guide](/docs?tab=zaprite) |
| `LND_REST_URL`, `LND_MACAROON_HEX`, `L402_SIGNING_SECRET`, `L402_PRICE_SATS` | Lightning | [Setup guide](/docs?tab=lightning) |
| `SQUARE_ACCESS_TOKEN`, `SQUARE_WEBHOOK_SIGNATURE_KEY` and their `SANDBOX_` pair, `SQUARE_ENV`, `SQUARE_WEBHOOK_URL` | Square | [Setup guide](/docs?tab=square) |
| `CLAIMANT_SESSION_SECRET`, `PAYOUT_DESTINATION_KEY`, `NOSTR_DM_NSEC`, `NOSTR_DM_RELAYS`, `LDK_SERVER_*`, `LIGHTNING_NETWORK` | Get Involved | [Setup guide](/docs?tab=portal) |

## Custom Domain

> **Docs:** [vercel.com/docs/projects/domains](https://vercel.com/docs/projects/domains)

1. In Vercel: **Settings** → **Domains** → **Add Domain**
2. Enter your domain (e.g. `example.com`)
3. Vercel shows DNS records to add at your registrar
4. After DNS propagates (minutes to hours), Vercel provisions SSL
5. Update `site.config.ts` → `url` and `contact.domain` to match

## Automatic Deployments

Once connected to GitHub:

- Every push to your main branch → production deployment (migrations run first)
- Every pull request → preview deployment with its own URL (no migrations)

> **Docs:** [vercel.com/docs/deployments/git](https://vercel.com/docs/deployments/git)

## Costs

Vercel's **Hobby plan** (free) includes deployments, a small Postgres database, Blob storage, daily cron jobs, custom domains with SSL and preview deployments. That covers most meetup sites. The **Pro plan** adds more storage, usage and team features.

> **Pricing:** [vercel.com/pricing](https://vercel.com/pricing)
