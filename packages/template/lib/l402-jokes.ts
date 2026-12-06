/**
 * Bitcoin/Lightning jokes for the L402 tip jar.
 * Kept intentionally cringe.
 */
export const JOKES: string[] = [
  'Why did the bitcoiner refuse to play hide and seek? Because good luck hiding when everyone can see your UTXOs.',
  "I told my wife I was buying Bitcoin. She said 'how much?' I said 'yes.'",
  "Why don't Lightning nodes ever get lonely? They always have plenty of channels.",
  "A bitcoiner walks into a bar. The bartender says 'why the long timechain?'",
  "What's a maximalist's favorite type of music? Hard fork rock.",
  'I tried to explain Bitcoin to my dog. He just kept asking when treats. Honestly, fair.',
  'Why was the satoshi sad? It felt like nobody appreciated it for its true value.',
  'My therapist told me to embrace my mistakes. So I bought the top again.',
  "Lightning channel walks into a bar. Bartender says 'we're at capacity.'",
  'Why did the mempool go to therapy? Too much unconfirmed baggage.',
  "What did the cold wallet say to the hot wallet? 'Stay away, you're radioactive.'",
  'Why did the bitcoiner cross the road? To get to the other sats.',
  "Fiat enjoyer asked me what I do for fun. I said 'I press F5 on a block explorer.'",
  'Why did the macaroon go to the bakery? It was looking for some good caveats.',
  "Knock knock. Who's there? Block 840000. Block 840000 who? Subsidy halved, that's who.",
  "I named my router Lightning. Now my packets settle instantly. (They don't. I lied. Like a fiat economist.)",
]

export function randomJoke(): string {
  return JOKES[Math.floor(Math.random() * JOKES.length)]
}
