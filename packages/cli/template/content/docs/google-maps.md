# Google Maps

The merchant map at `/map` shows Bitcoin-accepting businesses near you. The data comes from **BTC Map** (free, no key). **Google Maps** is optional and adds a visual map view.

**Optional.** The map page works without a Google Maps key. The list view loads live data from BTC Map's free API. A Google Maps key only turns on the "show map" view.

## How the Map Works

[BTC Map](https://btcmap.org) is a free, open-source map of Bitcoin-accepting businesses worldwide. Your site asks it for places within 50 km of `location.mapCenter` in `site.config.ts`.

The same center drives the home page "shop with bitcoin" section, which shows live merchant counts by category. That section is hidden until `mapCenter` is set.

## Map Center

Set the center in `site.config.ts`:

```typescript
location: {
  mapCenter: { lat: 30.2672, lng: -97.7431 },
},
```

The scaffold geocodes this from your city and state. To change it, look up your city's coordinates (right-click a spot in Google Maps shows them) and update the numbers.

The [doctor](/admin/doctor) flags a missing map center.

## Adding Google Maps (Optional)

### 1. Create a Google Cloud Project

1. Go to [console.cloud.google.com](https://console.cloud.google.com/)
2. Click **Select a Project** → **New Project**
3. Name it (e.g. `meetup-website`) → **Create**

> **Google Docs:** [cloud.google.com/resource-manager/docs/creating-managing-projects](https://cloud.google.com/resource-manager/docs/creating-managing-projects)

### 2. Enable the Maps JavaScript API

1. In Google Cloud Console → **APIs & Services** → **Library**
2. Search for **Maps JavaScript API**
3. Click it → **Enable**

### 3. Create an API Key

1. Go to **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **API Key**
3. Copy the key (starts with `AIza`)

### 4. Restrict the Key

Without restrictions, anyone could use your key on their own site.

1. Click the API key you just created → **Edit**
2. Under **Application restrictions**, select **HTTP referrers (websites)**
3. Add your domains:
   - `example.com/*`
   - `*.vercel.app/*` (for preview deployments)
   - `localhost:3000/*` (for local development)
4. Under **API restrictions**, select **Restrict key** and check **Maps JavaScript API**
5. **Save**

### 5. Add to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value | Example |
|-----|-------|---------|
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Your API key | `AIzaSy...` |

The `NEXT_PUBLIC_` prefix means the key is sent to the browser. That's normal for Google Maps; the restrictions in step 4 protect it.

Check all environments → **Save** → **Redeploy**. The key is built into the page, so it only takes effect after a new deployment.

## Cost

Google Maps includes a monthly free usage allowance that most meetup sites stay well under. Set up billing alerts in Google Cloud Console → **Billing** → **Budgets & alerts** to be safe.

> **Pricing:** [mapsplatform.google.com/pricing](https://mapsplatform.google.com/pricing/)
