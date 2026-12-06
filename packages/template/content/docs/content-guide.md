# Content Guide

Site content comes from two places:

- **Content files** in the `content/` folder (markdown and JSON). You edit them, commit, and they go live on the next deploy.
- **The admin panel** at `/admin`. Posts, events, resources, media and newsletters live in the database and change right away.

Every content file ships empty, and an empty file hides its section. Fill in what you need, leave the rest.

JSON files are checked when the site builds. A file with a typo or a missing field fails the build with a message naming the problem, so a broken file never goes live. Check the build log on Vercel if a deploy fails after you edit one.

## Content Files

### About Page: `content/about.md`

Write your organization's story in markdown. Each paragraph (separated by a blank line) gets its own block on `/about`.

```markdown
We're a group of bitcoiners in the Greater Austin area who believe sound money education should be free and open to everyone.

We run regular meetups, workshops and community events.
```

The [doctor](/admin/doctor) flags an empty about page.

### FAQs: `content/faqs.json`

FAQs are grouped by page. Each key holds a list of questions and answers:

```json
{
  "home": [
    {
      "question": "Who can come to a meetup?",
      "answer": "Anyone. No experience needed."
    }
  ],
  "about": [],
  "donate": [
    {
      "question": "Is my donation tax deductible?",
      "answer": "Yes. We are a registered 501(c)(3)."
    }
  ],
  "education": []
}
```

All four keys must be present. A page with an empty list shows no FAQ section.

### Membership Tiers: `content/donation-tiers.json`

Recurring membership tiers on `/donate`. Each tier links to a recurring checkout you create with your payment provider (a Zaprite, Square or Stripe payment link, for example).

```json
[
  {
    "name": "Supporter",
    "description": "Help us keep the lights on.",
    "perks": ["Sticker pack", "Name on the supporters page"],
    "prices": [
      { "interval": "month", "amount": 25, "link": "https://pay.example.com/supporter-monthly" },
      { "interval": "year", "amount": 250, "link": "https://pay.example.com/supporter-yearly" }
    ]
  }
]
```

| Field | Required | Description |
|-------|----------|-------------|
| `name` | Yes | Tier name |
| `description` | Yes | One or two sentences. May be `""`. |
| `perks` | No | What a member at this tier gets. Leave out or `[]` for none. |
| `prices` | Yes, at least one | Each has `interval` (`"month"` or `"year"`), `amount` in US dollars, and `link`, a full `https://` checkout URL |

The first price is shown on the tier card. Each price gets its own "join" button.

If you take payments with [Square](/docs?tab=square), name your Square items after your tiers. A Square payment for an item named like a tier counts as a donation and gets a thank-you email.

An empty list hides the membership section. One-time donations through [Zaprite](/docs?tab=zaprite) work on their own.

### Partners: `content/partners.json`

Organizations you work with. They fill the `/partners` page, its links in the nav and footer, and the "supported by" strip on the home page.

```json
[
  {
    "name": "Example Coffee Co.",
    "url": "https://example.com",
    "description": "Hosts our monthly meetup and accepts bitcoin at the counter.",
    "logo": "/partners/example-coffee.svg"
  }
]
```

| Field | Required | Description |
|-------|----------|-------------|
| `name` | Yes | Partner name |
| `url` | Yes | Full address, starting with `https://` |
| `description` | Yes | One or two sentences |
| `logo` | No | A path under `public/` (e.g. put the file at `public/partners/example-coffee.svg`) or a media library URL |

Links to partners carry `utm_source=<your domain>&utm_medium=web`, so partners can see the visits came from you.

An empty list hides `/partners` and every link to it.

### Venues: `content/venues.json`

Your regular venues. The event editor offers them as one-click choices, so you don't retype addresses.

```json
[
  { "name": "Example Coffee Co.", "address": "123 Main St, Austin, TX 78701" },
  { "name": "Public Library, Room B", "address": "456 Elm St, Austin, TX 78702" }
]
```

"Online event" is always added to the list. You can still type any other venue in the editor.

If you use [Meetup](/docs?tab=meetup), use the same venue names as on Meetup. That's how the site matches venues there.

### Get Involved Settings: `content/portal.json`

Tracks, badges, award limits and other settings for the [Get Involved portal](/docs?tab=portal). It ships with working defaults. The portal guide explains each field.

### Financials: `content/financials.json`

The figures on the `/money` page of the [Get Involved portal](/docs?tab=portal): your filed annual return and unaudited quarterly figures since. It ships empty, and `/money` says "Nothing is published yet."

```json
{
  "filed": {
    "year": 2025,
    "form": "990-EZ",
    "revenue": 48000,
    "expenses": 41000,
    "netAssetsEnd": 12000,
    "filingUrl": null,
    "categories": [
      { "label": "Meetups and events", "percent": 60 },
      { "label": "Education", "percent": 30 },
      { "label": "Operations", "percent": 10 }
    ]
  },
  "quarters": [
    { "year": 2026, "quarter": 1, "revenue": 9000, "expenses": 8000, "netAssetsEnd": 13000, "closedOn": "2026-04-15" }
  ],
  "yearNotes": {
    "2026": "Revenue includes a one-time grant."
  }
}
```

The rules, all checked at build time:

- Amounts are whole dollars, cash basis
- `filed` is `null` until your first return is filed. `filingUrl` is an `https://` link or `null`.
- Each `quarters` entry covers one quarter, not year to date. `closedOn` is `YYYY-MM-DD`.
- Quarters in a year run Q1, Q2, ... with no gaps. Years follow the filed year with no gap.
- Once a year's return is filed, that year's quarters are hidden
- `yearNotes` holds one sentence per year, for anything unusual

See **Money page updates** in the [portal guide](/docs?tab=portal) for the routine each quarter.

## Admin Panel Content

These live in the database and are managed at `/admin`.

### Posts

A blog with:

- Markdown editor
- Featured image (drag and drop)
- Tags
- Draft, published or scheduled
- SEO fields (meta title, description, share image)
- Option to email the post to subscribers when you publish ([Resend](/docs?tab=resend))

### Events

Event management with:

- Title, description, start and end time, venue (pick from `content/venues.json` or type one)
- Featured image
- Free or paid, with a price
- Draft or published
- RSVPs
- Option to post to Meetup.com ([Meetup](/docs?tab=meetup)) and to email subscribers

Times are entered and shown in `timezone` from `site.config.ts`, wherever the admin is. Visitors can subscribe to every event at `/events.ics`.

### Resources

The education library on `/education`:

- Categories: documentaries, books, articles, websites, podcasts
- Each resource has a title, URL, description, author and image
- Featured flag to pin your best picks
- Tags

### Media Library

Uploads at `/admin/media`, stored in Vercel Blob (needs `BLOB_READ_WRITE_TOKEN`, see [Vercel](/docs?tab=vercel)):

- Drag-and-drop uploads of images, video and iPhone HEIC photos (converted on upload)
- Folders to organize files
- Used by posts, events and the `/photos` gallery

Two folders shape the home page:

- **`home`**: the newest image in this folder is the home page background
- **Any other folder**: its images fill the photo mosaic on the home page

Name a folder `home` and upload your best wide photo to it.

### Newsletters

At `/admin/newsletters` (needs [Resend](/docs?tab=resend)):

- Write newsletters in markdown, with upcoming events filled in for you
- Send to a segment or to all subscribers
- See subscribers and manage segments in the **subscribers** tab

### Messages

Contact form messages land in `/admin/messages`.
