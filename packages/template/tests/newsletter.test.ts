import assert from 'node:assert/strict'
import test from 'node:test'

process.env.RESEND_API_KEY = 're_test_only'
process.env.RESEND_AUDIENCE_ID = 'test-audience'
process.env.RESEND_GENERAL_SEGMENT_ID = ''
process.env.SLACK_BOT_TOKEN = ''

function request(body: object) {
  return new Request('http://localhost/api/newsletter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('newsletter rejects failed subscriptions and contact reports partial success', async (t) => {
  const { resend } = await import('../lib/resend')
  const newsletter = await import('../app/api/newsletter/route')
  const contact = await import('../app/api/contact/route')
  t.mock.method(resend!.contacts, 'create', async () => ({
    data: null,
    error: { name: 'application_error', message: 'Provider unavailable' },
  }))
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected network request')
  })

  await t.test('newsletter does not report success after a provider rejection', async () => {
    const response = await newsletter.POST(request({ email: 'test@example.com' }))
    assert.equal(response.status, 502)
    assert.equal((await response.json()).success, undefined)
  })

  await t.test(
    'contact reports newsletter failure separately from message submission',
    async () => {
      const response = await contact.POST(
        request({ name: 'Test', email: 'test@example.com', message: 'Hello' }),
      )
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { success: true, newsletterSubscribed: false })
    },
  )
})
