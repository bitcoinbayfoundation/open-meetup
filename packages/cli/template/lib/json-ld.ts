/** JSON.stringify returns undefined for undefined, a function or a symbol, whatever lib.d.ts says. */
function stringify(value: unknown): string | undefined {
  return JSON.stringify(value)
}

export function serializeJsonLd(value: unknown): string {
  const json = stringify(value)

  if (json === undefined) {
    throw new TypeError('JSON-LD value must be serializable')
  }

  return json.replace(/</g, '\\u003c')
}
