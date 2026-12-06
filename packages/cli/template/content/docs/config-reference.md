# Config Reference

Every field in `site.config.ts`. Change a value, push, and the next deploy uses it.

The [doctor](/admin/doctor) flags values still set to the template's placeholders.

## org

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Full organization name. Used in page titles, legal text, emails and search engine data. |
| `shortName` | string | Yes | Short name for the nav, logo text and compact spots. |
| `tagline` | string | Yes | One-line tagline. Shown on the home page. |
| `mission` | string | Yes | Mission statement. Shown on the home page under the tagline. |
| `description` | string | Yes | Search engine description of your organization. |
| `foundedDate` | string | Yes | Founding month, `YYYY-MM`. Shown on the home and about pages. |
| `founderHandle` | string | No | Founder's social handle (e.g. `@handle`). No page shows it. |

## legal

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `ein` | string | Yes | Employer Identification Number. Shown in the footer. |
| `stateRegistration` | string | No | State charity registration number. Shown in the footer when set. |
| `nonprofitStatus` | string | Yes | e.g. `"501(c)(3)"`. Used wherever the site mentions your status. |

## location

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `city` | string | Yes | City name. Used in titles, page text and the map. |
| `state` | string | Yes | Full state name. |
| `stateAbbrev` | string | Yes | Two-letter state abbreviation. |
| `streetAddress` | string | Yes, may be `""` | Mailing street address. Shown in the footer when set. |
| `locality` | string | Yes, may be `""` | City for the mailing address (may differ from `city`). |
| `postalCode` | string | Yes, may be `""` | ZIP or postal code. |
| `country` | string | Yes | Country code, e.g. `"US"`. |
| `areaDescription` | string | Yes | e.g. `"Greater Austin area"`. Used in page text. |
| `mapCenter` | object | No | `{ lat: number, lng: number }`. Centers `/map` (places within 50 km) and turns on the home page merchant counts. See [Google Maps](/docs?tab=google-maps). |

## contact

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | Public contact email. Shown in the footer. Default reply-to for emails. |
| `domain` | string | Yes | Your domain without `https://`, e.g. `example.com`. Used for the Lightning Address, partner link tags and sign-in. |

## url

| Type | Required | Description |
|------|----------|-------------|
| string | Yes | Your production address with `https://`, e.g. `https://example.com`. Used for page links, share previews, emails and calendar subscribe links. Must be the live production address. |

## timezone

| Type | Required | Description |
|------|----------|-------------|
| string | Yes | IANA timezone your organization runs in, e.g. `"America/Chicago"`. The template default is `"America/New_York"`. Event times, the admin editors, the `/events.ics` calendar feed and emails all use it. Admins enter times in this zone, whatever zone their own computer is in. The doctor checks it's a valid zone. |

## socials

All optional. Only the ones you set appear, in the footer and in emails.

| Field | Type | Description |
|-------|------|-------------|
| `x` | string | X profile URL |
| `youtube` | string | YouTube channel URL |
| `instagram` | string | Instagram profile URL |
| `facebook` | string | Facebook page URL |
| `github` | string | GitHub organization URL |
| `nostr` | string | Nostr profile URL |

## auth

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `allowedEmails` | string[] | Yes | Who may create an admin account. A full address allows that address. An entry starting with `@` (e.g. `"@example.com"`) allows everyone at that domain. Checked on the server. With [Resend](/docs?tab=resend) set up, staff verify their email before they can sign in. Without Resend, the list alone decides. |
| `appName` | string | Yes | Name shown by the sign-in system. |

## meetup

Optional. Leave out the whole block to turn off Meetup.com. See [Meetup](/docs?tab=meetup).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `groupSlug` | string | Yes | Your Meetup group's address name, e.g. `"your-bitcoin-meetup"`. Also shows the Meetup entry in the admin menu. |

## notifications

Optional. Where team alerts go. See [Notifications](/docs?tab=telegram).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `provider` | `"telegram"` or `"slack"` | Yes | Which service gets alerts. |
| `slackChannel` | string | No | Slack channel name. Only used with `"slack"`. Defaults to `general`. |

## email

See [Resend](/docs?tab=resend).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `fromName` | string | Yes | Sender name, e.g. `"Your Meetup"`. |
| `fromAddress` | string | Yes | Sender address, e.g. `"noreply@example.com"`. Its domain must be verified in Resend. Every email is sent as `fromName <fromAddress>`. |
| `replyTo` | string | No | Where replies go. Defaults to `contact.email`. |
| `headerImage` | string | No | Banner image URL at the top of every email. Unset, emails show your organization name instead. |

## analytics

Optional. See [Analytics](/docs?tab=analytics).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `ga4MeasurementId` | string | No | Google Analytics 4 measurement ID, e.g. `"G-XXXXXXXXXX"`. Loads only on production deployments. Unset, no Google script loads. |

## lightning

Optional. Each feature is off until set. All need your own LND node. See [Lightning](/docs?tab=lightning).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `addressUser` | string | No | Lightning Address user. `"donate"` serves `donate@<contact.domain>`. |
| `zapPubkey` | string | No | Hex nostr public key. Advertises NIP-57 zaps on the Lightning Address. |
| `l402` | boolean | No | `true` turns on the L402 tip jar at `/api/l402`. |

## store

Optional. See [Store](/docs?tab=store).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `enabled` | boolean | Yes | Turns on the merch store. The admin pages appear right away. The public `/store` opens once a database and Zaprite are also set up. |

## portal

Optional. See [Get Involved](/docs?tab=portal).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `enabled` | boolean | Yes | Turns on the Get Involved portal: bounties, volunteers, the ledger and `/money`. Needs a database. |

## media

Optional.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `embedUrl` | string | Yes | A page `/media` embeds, such as your podcast or clip archive. Without the `media` block, `/media` doesn't exist and its link hides. |

## theme.colors

All values are six-digit hex colors (e.g. `"#F7931A"`). See [Customization](/docs?tab=customization).

| Field | Description |
|-------|-------------|
| `dark` | Main background |
| `darkAlt` | Cards, inputs, secondary surfaces |
| `primary` | Tertiary dark |
| `accent` | Buttons, links, highlights |
| `accentAlt` | Errors and warnings |
| `highlight` | Info highlights |
| `warm` | Badges, secondary highlights |
| `surface` | Text on dark backgrounds |
| `white` | Pure white |

## theme.fonts

| Field | Type | Description |
|-------|------|-------------|
| `sans` | string | Body font. A Google Fonts name. |
| `mono` | string | Heading and UI font. A Google Fonts name. Used in emails. |

The site loads its fonts in `app/layout.tsx`. See [Customization](/docs?tab=customization).

## donations

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `enabled` | boolean | Yes | Turns on one-time donations through Zaprite, the **Donate** button in the nav and the **zaprite** orders page in the admin menu. Checkout works once `ZAPRITE_API_KEY` is also set. See [Zaprite](/docs?tab=zaprite). |
| `customDonateMessage` | string | No | Shown on `/donate` in place of the donation form when online checkout isn't set up. |

## programs

A list of `{ name: string, description: string }`. What your meetup does. Shown on the home page, the events page and in `/llms.txt`.

## nav

| Field | Type | Description |
|-------|------|-------------|
| `links` | string[] | Top navigation, in order. Choose from `about`, `events`, `get-involved`, `posts`, `education`, `partners`, `map`, `store`, `photos`, `media`, `contact`. Links whose feature is off hide automatically. Donate is a separate button. |

## footer

| Field | Type | Description |
|-------|------|-------------|
| `tagline` | string | Short line in the bottom corner of the footer. |

## seo

| Field | Type | Description |
|-------|------|-------------|
| `keywords` | string[] | Search keywords for page metadata. Include your city, "bitcoin", "meetup" and the like. |
