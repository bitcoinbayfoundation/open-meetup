# Lightning

Take Lightning payments straight to your own LND node, with no payment company in between. Two features use it:

- **Lightning Address**: a payable address like `donate@example.com` that any Lightning wallet can send to
- **L402 tip jar**: an endpoint at `/api/l402` that AI agents and scripts can pay

**Optional.** Each feature is off until you turn it on in `site.config.ts`. For donations through a checkout page, use [Zaprite](/docs?tab=zaprite) instead; this guide is for organizations that run their own node.

## What You Need

- An **LND** node you control, with its REST API reachable from the internet over HTTPS. The certificate must be a standard trusted one, not self-signed: the site connects with ordinary HTTPS checks. Hosted LND providers give you this.
- An **invoice macaroon**. It lets the site create invoices and check whether they were paid. It cannot spend funds.
- For the Lightning Address: your site must be served on `contact.domain` from `site.config.ts`

## Connect Your Node

### 1. Get the REST Address and Macaroon

1. Find your node's REST address, e.g. `https://node.example.com:8080`
2. Find `invoice.macaroon` in your LND data folder (usually `~/.lnd/data/chain/bitcoin/mainnet/invoice.macaroon`). A hosted provider lets you download it.
3. Convert it to hex:
   ```bash
   xxd -ps -u -c 1000 invoice.macaroon
   ```

### 2. Add to Vercel

In your Vercel project → **Settings** → **Environment Variables**:

| Key | Value | Example |
|-----|-------|---------|
| `LND_REST_URL` | REST address, no trailing slash | `https://node.example.com:8080` |
| `LND_MACAROON_HEX` | The hex from step 1 | `0201036C6E64...` |

Check all environments → **Save** → **Redeploy**.

The [doctor](/admin/doctor) shows **Lightning Node (LND)** once a feature that needs it is turned on.

## Lightning Address

People pay `<user>@<your domain>` from any wallet that supports Lightning Addresses.

1. Connect your node (above)
2. In `site.config.ts`:
   ```typescript
   lightning: {
     addressUser: "donate",
   },
   ```
   This serves `donate@example.com`, using `contact.domain`.
3. Push and redeploy
4. Check that `https://example.com/.well-known/lnurlp/donate` answers with JSON
5. Send a small payment to the address from your own wallet

Wallets can send from 1 sat to 11,000,000 sats and add a comment of up to 140 characters. Each payment is an invoice on your node, so you see it there. The site doesn't send an alert for Lightning Address payments.

The address also appears in `/llms.txt`, so AI agents reading your site can find it.

### Nostr Zaps (Optional)

To let nostr clients zap your Lightning Address, add the hex public key that should be named as the zap receipt signer:

```typescript
lightning: {
  addressUser: "donate",
  zapPubkey: "<64 hex characters>",
},
```

The address then tells nostr clients it accepts zaps (NIP-57), and payments go through as usual. Note that nothing in the site publishes zap receipts (nostr kind 9735). Without a receipt, nostr clients may not show the zap as completed.

## L402 Tip Jar

L402 is a way for software to pay for a web request over Lightning. `/api/l402` answers with an invoice. Once a client pays it and retries with proof, it gets a thank-you and a bitcoin joke. It's a small tip jar for AI agents and a handy test for L402 clients.

1. Connect your node (above)
2. Generate a signing secret:
   ```bash
   openssl rand -hex 32
   ```
3. Add it to Vercel as `L402_SIGNING_SECRET`
4. Optional: set `L402_PRICE_SATS` to the price per request. The default is `21`.
5. In `site.config.ts`:
   ```typescript
   lightning: {
     l402: true,
   },
   ```
6. Push and redeploy

`/llms.txt` advertises the tip jar. Each paid request sends an alert ([Notifications](/docs?tab=telegram)).

### Test It

From your project folder, run the test script against your live site:

```bash
pnpm tsx scripts/test-l402.ts https://example.com
```

It prints the invoice, waits for you to pay it and paste the preimage from your wallet, then makes the paid request and prints the answer.
