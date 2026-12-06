# Resend

[Resend](https://resend.com) sends every email the site sends: admin email verification and password resets, newsletter welcomes, newsletters, event and post announcements, and Square thank-you emails.

**Recommended.** Without Resend, admin accounts skip email verification (the allowlist alone decides who can sign up), password resets can't be sent, and the newsletter sign-up forms don't work.

## What It Powers

- **Admin sign-in**: new staff verify their email before they can sign in, and can reset a forgotten password
- **Newsletter sign-ups**: the footer, home, events, education and about forms (and the contact form) add people to your audience and send a welcome email
- **Newsletters**: write and send them from `/admin/newsletters`
- **Announcements**: publish an event or post as an email from the publish dialog
- **Subscribers**: view subscribers and manage segments in the **subscribers** tab of `/admin/newsletters`

## Setup

### 1. Create a Resend Account

1. Go to [resend.com](https://resend.com) and sign up
2. Verify your email address

### 2. Verify Your Domain

Resend must verify the domain of your sender address (`email.fromAddress` in `site.config.ts`), or sending fails.

1. In Resend → **Domains** → **Add Domain**
2. Enter your domain (e.g. `example.com`)
3. Resend shows DNS records to add (usually MX and TXT)
4. Add them at your domain registrar (where you manage DNS for Vercel)
5. Back in Resend, click **Verify**
6. Verification usually takes a few minutes, at most 24 hours

> **Resend Docs:** [resend.com/docs/dashboard/domains/introduction](https://resend.com/docs/dashboard/domains/introduction)

### 3. Create an API Key

1. In Resend → **API Keys** → **Create API Key**
2. Name: `meetup-website`
3. Permission: **Full access**
4. Click **Create** and copy the key (starts with `re_`)

### 4. Create a Newsletter Audience

Every subscriber joins this audience. "All subscribers" in the newsletter editor sends to it.

1. In Resend → **Audiences** → **Create Audience**
2. Name it `Newsletter` (or anything you like)
3. Open the audience
4. Copy the **Audience ID** (the UUID in the address bar)

### 5. Add to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value | Example |
|-----|-------|---------|
| `RESEND_API_KEY` | Your API key | `re_abc123...` |
| `RESEND_AUDIENCE_ID` | Your audience ID | `a1b2c3d4-e5f6-...` |

Check all environments → **Save** → **Redeploy**.

### 6. Optional: A Default Segment

Segments are groups inside your audience. Newsletters can go to one segment instead of everyone.

To put every new subscriber in a segment automatically:

1. Create a segment in Resend, or in the **subscribers** tab of `/admin/newsletters`
2. Copy its ID from Resend
3. Add it to Vercel as `RESEND_GENERAL_SEGMENT_ID`
4. Redeploy

## Configuration

The sender, reply-to address and email banner are set in `site.config.ts`:

```typescript
email: {
  fromName: "Your Meetup",
  fromAddress: "noreply@example.com",
  replyTo: "hello@example.com",                         // optional
  headerImage: "https://example.com/brand/email.png",   // optional
},
```

- Every email is sent from `fromName <fromAddress>`. The domain of `fromAddress` must be verified in Resend.
- Replies go to `replyTo`. Unset, they go to `contact.email`.
- `headerImage` is a banner at the top of every email. Unset, the email shows your organization name instead.

## Sending a Newsletter

1. Go to `/admin/newsletters` and start a new newsletter
2. Write it in markdown. Upcoming events fill in on their own.
3. Add the optional promo block if you want one
4. Preview it
5. Pick a segment, or **All subscribers**, and send

Links in newsletters go through your site (`/r/nl:<id>`), so you can see which links people click.

To check how each email looks before you send anything, open `/admin/emails`.

## Copying Templates to Resend

The site renders its own emails, so this step is optional. To also have copies of the welcome, contact receipt, new post and new event emails in Resend's template library:

```bash
vercel env pull .env.local
pnpm emails:sync
```

Run it again after you change your branding.
