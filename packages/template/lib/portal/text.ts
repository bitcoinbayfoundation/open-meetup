/**
 * True for text with a web address in it. Names go into emails sent from
 * the contact address and into staff notifications, where mail clients and
 * chat apps turn addresses into links.
 * No server imports: the volunteer form runs this in the browser too.
 */
export function containsUrl(text: string): boolean {
  return /:\/\/|www\.|\b[a-z0-9-]+\.[a-z]{2,}(?:\/|\b)/i.test(text)
}
