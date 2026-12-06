import assert from 'node:assert/strict'
import test from 'node:test'
import { serializeJsonLd } from '../lib/json-ld'

test('serializes JSON-LD without allowing a script-closing payload', () => {
  const value = {
    name: '</script><script>globalThis.compromised = true</script>',
    description: 'Quotes " and ampersands & keep their JSON meaning',
  }

  const serialized = serializeJsonLd(value)

  assert.equal(serialized.includes('<'), false)
  assert.deepEqual(JSON.parse(serialized), value)
})
