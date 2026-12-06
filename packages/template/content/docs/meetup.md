# Meetup.com

The Meetup.com integration posts your events to your Meetup group and keeps them in step when you edit them. You can also import events from Meetup into your site.

**Optional.** Your events page works without it. Events are managed at `/admin/events`. Use this if your group already has a Meetup.com presence and you want events on both.

## What It Powers

- **Post to Meetup**: a "Post to Meetup" switch in the event publish dialog creates the event on your group
- **Edit sync**: editing an event on your site updates its Meetup copy, including the venue and the image
- **Import**: `/admin/meetup` lists your group's upcoming and past events, with RSVPs, and imports the ones you pick
- **Admin menu**: the Meetup entry appears once `meetup.groupSlug` is set

## Setup

Meetup uses OAuth for API access. You register an app with Meetup, then connect it from your admin panel at `/admin/meetup/auth`. The page walks you through each step.

Do this on your production site, so the redirect address is your real domain.

### 1. Set Your Group Slug

The slug is the part after `meetup.com/` in your group's address. In `site.config.ts`:

```typescript
meetup: {
  groupSlug: "your-bitcoin-meetup",
},
```

For a group at `meetup.com/greater-austin-bitcoin`, the slug is `greater-austin-bitcoin`. Push and redeploy.

### 2. Find Your Redirect URI

1. Sign in to your admin panel
2. Open `/admin/meetup/auth`
3. Copy the **redirect uri** it shows. It looks like `https://example.com/admin/meetup/auth`

### 3. Register an OAuth Consumer

1. Log in to Meetup.com
2. Go to [meetup.com/api/oauth/list](https://www.meetup.com/api/oauth/list/)
3. Click **Register a new OAuth Consumer**
4. Fill in:
   - **Consumer Name**: your meetup name (e.g. "Greater Austin Bitcoin Website")
   - **Application Website**: `https://example.com`
   - **Redirect URI**: the address from step 2
5. Submit and note your **Client ID** (Key) and **Client Secret**

### 4. Add the Client Credentials to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value |
|-----|-------|
| `MEETUP_CLIENT_ID` | Client ID from step 3 |
| `MEETUP_CLIENT_SECRET` | Client secret from step 3 |

Check all environments → **Save** → **Redeploy**.

### 5. Authorize and Get Tokens

1. Open `/admin/meetup/auth` again. Both variables should show as configured.
2. Click **continue**, then **authorize on meetup.com**
3. Click **Allow** on Meetup. Meetup sends you back to the same page with a code.
4. Click **exchange for tokens**
5. The page shows two values: `MEETUP_OAUTH_TOKEN` and `MEETUP_OAUTH_REFRESH_TOKEN`. Copy both.

### 6. Add the Tokens to Vercel

| Key | Value |
|-----|-------|
| `MEETUP_OAUTH_TOKEN` | The access token from step 5 |
| `MEETUP_OAUTH_REFRESH_TOKEN` | The refresh token from step 5 |

Check all environments → **Save** → **Redeploy**.

Visit [/admin/doctor](/admin/doctor). **Meetup.com Sync** should be green, and `/admin/meetup` should show your group.

## How Sync Works

- **Posting.** Turn on **Post to Meetup** when you publish an event. The event and its image are created on your group, with the venue matched as described below. Your event then links to its Meetup page.
- **Editing.** Saving an event that's already on Meetup updates the Meetup copy. A new image is uploaded again.
- **Images.** Meetup only takes JPEG and PNG. WebP and HEIC images are converted to JPEG on the way.
- **Venues.** Meetup has no venue search, so the site matches your venue's name against venues your group has used on Meetup before. When you post a new event at a venue your group has never used on Meetup, the event gets your group's most recent venue; fix it on meetup.com. When an edit's venue has no match, the venue on Meetup is left as it was.
- **Times.** Event times use `timezone` from `site.config.ts`.

Tip: keep your regular venues in `content/venues.json` with the same names you use on Meetup. See the [Content Guide](/docs?tab=content-guide).

## Token Refresh

Meetup access tokens expire after about an hour. When Meetup refuses the token, the site gets a new one with the refresh token and retries. You don't need to do anything.

If Meetup stops accepting the refresh token, run `/admin/meetup/auth` again and replace both token variables in Vercel.

## Without Meetup

If you don't use Meetup.com:

- Leave out the `meetup` block in `site.config.ts`
- Don't set the `MEETUP_*` variables
- Events are managed entirely at `/admin/events`
- The Meetup admin page and the "Post to Meetup" switch don't appear
