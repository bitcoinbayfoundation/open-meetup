'use client'

import { createAuthClient } from 'better-auth/react'
import { adminClient, twoFactorClient } from 'better-auth/client/plugins'
import { apiKeyClient } from '@better-auth/api-key/client'

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    apiKeyClient(),
    // NOTE: we don't use onTwoFactorRedirect here because it races with
    // router.push in login handlers — on mobile the client-side router nav
    // can commit before the hard window.location nav, landing on /admin with
    // only a pending-2FA cookie and looping back to /admin/login.
    // Callers should explicitly check `data.twoFactorRedirect` and route.
    twoFactorClient(),
  ],
})
