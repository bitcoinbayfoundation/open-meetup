export type Term = {
  term: string
  definition: string
}

export type Category = {
  id: string
  name: string
  description: string
  terms: Term[]
}
