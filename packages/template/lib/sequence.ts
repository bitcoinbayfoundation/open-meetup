/**
 * Runs `step` on each item, one after another, in order: each starts once
 * the one before it has finished. For work that must not overlap, such as
 * writes that depend on the previous one or a rate-limited API. Resolves to
 * the steps' results, in the items' order.
 */
export async function inSequence<T, R>(
  items: readonly T[],
  step: (item: T) => Promise<R>,
  done: R[] = [],
): Promise<R[]> {
  if (done.length >= items.length) return done
  done.push(await step(items[done.length]))
  return inSequence(items, step, done)
}
