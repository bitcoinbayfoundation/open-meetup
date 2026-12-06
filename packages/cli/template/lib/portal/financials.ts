import { z } from 'zod'
import data from '@/content/financials.json'

/**
 * /money figures. The data lives in content/financials.json so each quarter's
 * close can update it without touching code. A malformed file throws here,
 * which fails the build instead of publishing wrong numbers. It ships empty,
 * and /money says nothing is published yet.
 */

export type Category = { label: string; percent: number }

export type FiledYear = {
  year: number
  form: string
  revenue: number
  expenses: number
  netAssetsEnd: number
  filingUrl: string | null
  categories: Category[]
}

export type QuarterClose = {
  year: number
  quarter: 1 | 2 | 3 | 4
  revenue: number
  expenses: number
  netAssetsEnd: number
  closedOn: string
}

/** An unfiled year, summed from its quarterly closes. */
export type YearSoFar = {
  year: number
  quarters: QuarterClose[]
  /** Last day covered, e.g. "2026-09-30". */
  through: string
  complete: boolean
  revenue: number
  expenses: number
  netAssetsEnd: number
}

const QUARTER_END = ['03-31', '06-30', '09-30', '12-31']

/**
 * The file's shape. `filed` is the latest annual return (null before the
 * first one); `quarters` are unaudited cash-basis closes, one entry per
 * quarter, shown only for years after the filed one. The checks in parse()
 * then hold it to the books' rules.
 */
const FinancialsFile = z.object({
  filed: z
    .object({
      year: z.number(),
      form: z.string(),
      revenue: z.number(),
      expenses: z.number(),
      netAssetsEnd: z.number(),
      filingUrl: z.string().nullable(),
      categories: z.array(z.object({ label: z.string(), percent: z.number() })),
    })
    .nullable(),
  quarters: z.array(
    z.object({
      year: z.number(),
      quarter: z.number(),
      revenue: z.number(),
      expenses: z.number(),
      netAssetsEnd: z.number(),
      closedOn: z.string(),
    }),
  ),
  yearNotes: z.record(z.string(), z.string()),
})

function check(ok: boolean, msg: string): asserts ok {
  if (!ok) throw new Error(`content/financials.json: ${msg}`)
}

const isDollars = (n: number): boolean => Number.isInteger(n)
const isQuarter = (n: number): n is QuarterClose['quarter'] =>
  n === 1 || n === 2 || n === 3 || n === 4

function parse() {
  const file = FinancialsFile.parse(data)
  const f: FiledYear | null = file.filed
  if (f !== null) {
    check(Number.isInteger(f.year), 'filed.year must be a year')
    for (const k of ['revenue', 'expenses', 'netAssetsEnd'] as const)
      check(isDollars(f[k]), `filed.${k} must be whole dollars`)
    check(
      f.filingUrl === null || f.filingUrl.startsWith('https://'),
      'filed.filingUrl must be null or an https link',
    )
  }

  const quarters = file.quarters.map((raw): QuarterClose => {
    const at = `${raw.year} Q${raw.quarter}`
    const { quarter } = raw
    check(Number.isInteger(raw.year) && isQuarter(quarter), `${at}: bad year or quarter`)
    const q = { ...raw, quarter }
    for (const k of ['revenue', 'expenses', 'netAssetsEnd'] as const)
      check(isDollars(q[k]), `${at}: ${k} must be whole dollars`)
    check(q.revenue >= 0 && q.expenses >= 0, `${at}: revenue and expenses cannot be negative`)
    check(/^\d{4}-\d{2}-\d{2}$/.test(q.closedOn), `${at}: closedOn must be YYYY-MM-DD`)
    return q
  })

  const byYear = new Map<number, QuarterClose[]>()
  for (const q of quarters) byYear.set(q.year, [...(byYear.get(q.year) ?? []), q])

  const years: YearSoFar[] = []
  for (const [year, qs] of byYear) {
    if (f !== null && year <= f.year) continue // the filed return replaces its quarters
    qs.sort((a, b) => a.quarter - b.quarter)
    qs.forEach((q, i) =>
      check(q.quarter === i + 1, `${year}: quarters must run Q1, Q2, ... with no gaps or repeats`),
    )
    const last = qs[qs.length - 1]
    years.push({
      year,
      quarters: qs,
      through: `${year}-${QUARTER_END[last.quarter - 1]}`,
      complete: last.quarter === 4,
      revenue: qs.reduce((s, q) => s + q.revenue, 0),
      expenses: qs.reduce((s, q) => s + q.expenses, 0),
      netAssetsEnd: last.netAssetsEnd,
    })
  }
  years.sort((a, b) => b.year - a.year)
  // Oldest unfiled year follows the filing, years run on with no gap, and only the latest may be part closed
  years.toReversed().forEach((y, i, oldestFirst) => {
    check(
      y.year === (f !== null ? f.year + 1 : oldestFirst[0].year) + i,
      `${y.year}: unfiled years must follow ${f !== null ? `the filed ${f.year} return` : 'each other'} with no gap`,
    )
    check(
      i === years.length - 1 || y.complete,
      `${y.year}: only the latest year can be part closed`,
    )
  })

  const notes: Record<string, string> = file.yearNotes
  return { filed: f, years, notes }
}

export const MONEY = parse()
