# Analytics

The site measures visits two ways:

- **Vercel Analytics** runs on every site. No setup in the code.
- **Google Analytics 4 (GA4)** is optional. Turn it on when you need conversion tracking, for example for a Google Ad Grants account.

**Optional.** Without GA4, no Google script loads at all.

## What Gets Measured

Both tools follow the same privacy rules:

- Admin pages (`/admin`) and claimants' own pages (`/claims`) are never measured
- Query strings are stripped from page addresses, except campaign tags (`ref`, `utm_*`, and for GA4 the Google Ads click IDs)
- Automated browsers are ignored
- GA4 runs with Google signals and ad personalization off

A `?ref=` or `utm_source` on the landing page is remembered for the visit, so you can tell which shared link brought people in.

## Vercel Analytics

Page views, clicks and conversions go to Vercel Web Analytics. Speed Insights records page speed.

1. In your Vercel project, open the **Analytics** tab and click **Enable**
2. Open the **Speed Insights** tab and click **Enable**
3. Redeploy

Clicks on outside links, email links, Meetup RSVP buttons and calendar subscribe buttons are recorded as events. So are server-side conversions such as newsletter sign-ups, RSVPs, checkouts and completed payments. Custom events need a paid Vercel plan to view.

> **Vercel Docs:** [vercel.com/docs/analytics](https://vercel.com/docs/analytics)

## Google Analytics 4

GA4 loads only on your **production** deployment. Previews and local development never send data.

### 1. Create a GA4 Property

1. Go to [analytics.google.com](https://analytics.google.com) and sign in
2. **Admin** → **Create** → **Property**
3. Name it, pick your timezone and currency, and finish the setup
4. When asked for a data stream, choose **Web** and enter your domain (e.g. `example.com`)
5. Copy the **Measurement ID**. It looks like `G-XXXXXXXXXX`.

> **Google Docs:** [support.google.com/analytics/answer/9304153](https://support.google.com/analytics/answer/9304153)

### 2. Add It to Your Config

In `site.config.ts`:

```typescript
analytics: {
  ga4MeasurementId: "G-XXXXXXXXXX",
},
```

Push and deploy to production. The [doctor](/admin/doctor) shows the ID once it's set.

Your privacy policy at `/privacy` adds its Google Analytics paragraphs once this is set.

### 3. Mark Key Events

The site sends these GA4 events. Their names are fixed; your GA4 property and any Ads conversions depend on them.

| Event | When | Parameters |
|-------|------|------------|
| `page_view` | Every page view (sent by the site, with cleaned addresses) | |
| `newsletter_signup` | A newsletter form is submitted | `form_location`: `footer`, `home`, `events`, `education` or `about` |
| `contact_submit` | The contact form is submitted | |
| `event_rsvp` | Someone RSVPs to an event | `event_id` |
| `donation_complete` | A donor reaches the thank-you page after a paid order (once per order) | `value`, `currency` (for orders priced in USD) |
| `outbound_click` | A click on a link to another site | |
| `email_click` | A click on an email link (the address itself is never sent) | |
| `meetup_rsvp_click` | A click on a Meetup RSVP button | |
| `calendar_subscribe` | A click on a calendar subscribe button | |

To count conversions:

1. Wait until an event has fired at least once on your live site (submit the newsletter form yourself)
2. In GA4 → **Admin** → **Events**, mark `newsletter_signup`, `contact_submit`, `event_rsvp` and `donation_complete` as **key events**

### 4. Optional: Google Ads Conversions

1. In GA4 → **Admin** → **Product links** → **Google Ads links**, link your Ads account
2. In Google Ads → **Goals** → **Conversions**, import your GA4 key events

> **Google Docs:** [support.google.com/google-ads/answer/10632579](https://support.google.com/google-ads/answer/10632579)
