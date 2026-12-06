# Customization

Most of the look of your site comes from `site.config.ts` and a few files in `public/`. Change them, push, and the next deploy picks them up.

## Theme Colors

Colors live in `site.config.ts` → `theme.colors`. The site, the admin panel and every email use them.

```typescript
theme: {
  colors: {
    dark: "#111111",      // Main background
    darkAlt: "#1A1A1A",   // Cards, inputs, secondary surfaces
    primary: "#2A2A2A",   // Tertiary dark
    accent: "#F7931A",    // Buttons, links, highlights (bitcoin orange by default)
    accentAlt: "#D4483B", // Errors, warnings, destructive actions
    highlight: "#3B82F6", // Info highlights
    warm: "#FBBF24",      // Warm accent (badges, tags)
    surface: "#E5E5E5",   // Text on dark backgrounds
    white: "#FFFFFF",     // Pure white
  },
}
```

Use six-digit hex codes. The site is dark by design: keep `dark` and `darkAlt` dark and `surface` light, or text becomes hard to read.

## Fonts

`site.config.ts` → `theme.fonts` names your fonts:

```typescript
theme: {
  fonts: {
    sans: "IBM Plex Sans",  // Body text
    mono: "IBM Plex Mono",  // Headings, UI, code
  },
}
```

Emails and the `/brand` page read these names. The site itself loads its fonts in `app/layout.tsx`, so to change the site's fonts you also change the Google Font imports there. Use Google Fonts names.

## Logo

Replace `public/brand/logo.svg` with your logo, as an SVG. It's used in:

- The navigation bar and footer
- The admin panel
- The `/brand` page (as a download)
- Search engine data about your organization

The template ships a placeholder. The [doctor](/admin/doctor) flags it until you replace it.

The logo shows small (about 38 pixels) next to your short name, so a square mark works best.

## Favicon

Replace `public/favicon.svg` with your icon. Browsers show it in the tab. Also replace `app/favicon.ico` if you want older browsers to show your icon.

The doctor flags the template's placeholder.

## Share Image

`public/og/default.png` is the preview image when someone shares a page on social media or in a chat. Make it **1200×630** pixels, PNG.

The template ships a placeholder, and the doctor flags it until you replace it. Posts and events can set their own share image in the editor; every other page uses this one.

## Programs

Programs describe what your meetup does. They appear on the home page, the events page and in `/llms.txt`.

```typescript
programs: [
  {
    name: "community meetups",
    description: "Regular gatherings for bitcoiners of all levels.",
  },
  {
    name: "education & workshops",
    description: "Wallets, self-custody, lightning. Hands-on, no gatekeeping.",
  },
  {
    name: "bitdevs",
    description: "Technical discussions on Bitcoin Core and Lightning.",
  },
],
```

Add, remove or reorder them. The doctor reminds you while you still have the template's two defaults.

## Navigation

The top links come from `site.config.ts` → `nav.links`, in order:

```typescript
nav: {
  links: ["about", "events", "get-involved", "posts", "education", "partners", "map", "store", "contact"],
},
```

The available links are `about`, `events`, `get-involved`, `posts`, `education`, `partners`, `map`, `store`, `photos`, `media` and `contact`. Remove one to drop it from the nav.

A link whose feature is off hides on its own, so you can leave it in the list:

| Link | Shows when |
|------|-----------|
| `get-involved` | `portal.enabled` is `true` |
| `store` | `store.enabled` is `true` |
| `partners` | `content/partners.json` has partners |
| `media` | `media.embedUrl` is set |

**Donate** isn't in this list. It's a separate button, shown when `donations.enabled` is `true`.

## Footer

The footer tagline is in `site.config.ts` → `footer.tagline`:

```typescript
footer: {
  tagline: "don't trust. verify.",
},
```

The footer also shows your address, EIN, state registration and social links from `site.config.ts`. Its link columns are defined in `app/footer.tsx`; edit that file to change them. Links to pages that are turned off hide themselves.

## Social Links

Set them in `site.config.ts` → `socials`:

```typescript
socials: {
  x: "https://x.com/yourmeetup",
  youtube: "https://youtube.com/@yourmeetup",
  instagram: "https://instagram.com/yourmeetup",
  // Also: facebook, github, nostr
},
```

Only the ones you set appear, in the footer and in emails.
