/**
 * A partial update's value for one field: the patch's when it sets one (null
 * included, which clears the field), else the current one. Not `??`, which
 * would keep the current value over an explicit null.
 */
export function patched<V>(value: V | undefined, current: V): V {
  if (value === undefined) return current
  return value
}
