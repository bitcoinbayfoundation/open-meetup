# Store

A merch store at `/store`. You add products in the admin panel; buyers pay through Zaprite with Bitcoin, Lightning or card, and give a shipping address at checkout. You see each paid order in the admin panel and mark it shipped.

**Optional.** Off by default.

## What You Need

| Requirement | Why |
|-------------|-----|
| `store.enabled: true` in `site.config.ts` | Turns the store on |
| A database (`POSTGRES_URL`) | Products and orders live there ([Vercel](/docs?tab=vercel)) |
| `ZAPRITE_API_KEY` | Checkout ([Zaprite](/docs?tab=zaprite)) |
| The Zaprite webhook | Records each paid order ([Zaprite](/docs?tab=zaprite), step 5) |
| `BLOB_READ_WRITE_TOKEN` | Product photo uploads ([Vercel](/docs?tab=vercel)) |

With the store turned on, the admin pages appear right away so you can add products. The public `/store` stays closed (a 404) until the database and Zaprite are both set up. The [doctor](/admin/doctor) says what's missing.

## Setup

1. Set up [Zaprite](/docs?tab=zaprite), including the webhook
2. Turn the store on in `site.config.ts`:
   ```typescript
   store: {
     enabled: true,
   },
   ```
3. Keep `"store"` in `nav.links` to show it in the navigation
4. Push and redeploy
5. Add your products at `/admin/store`

## Adding Products

At `/admin/store`, click to add a product and fill in:

- **Name** and **description**
- **Price** in US dollars
- **Inventory**: how many you have. A product at 0 can't be bought.
- **Sizes** (optional): pick from the list or add your own, like "One Size". Buyers must choose one. Inventory is one count for all sizes.
- **Product image**
- **Draft or published**: only published products show in the store

## How a Sale Works

1. A buyer picks a product (and size) and clicks buy
2. The site holds one unit for 30 minutes and sends the buyer to Zaprite checkout
3. The buyer enters their shipping address and pays
4. Zaprite calls the webhook. The order appears at `/admin/store/orders`, and you get an alert ([Notifications](/docs?tab=telegram))
5. If the buyer abandons checkout, the held unit returns to inventory once the 30 minutes pass

## Shipping Orders

At `/admin/store/orders` each order shows the buyer, shipping address, item, size and payment method.

1. Ship the item
2. Click **mark shipped**
3. Once it arrives, click **mark delivered**

Filter the list by status to see what's left to ship.
