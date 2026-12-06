'use client'

import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { readApiError, readJson } from '@/lib/json'
import { Contact, Order, Summary, pageOf, type PaginationMeta } from './zaprite-types'

const OrdersPage = pageOf(Order)
const ContactsPage = pageOf(Contact)

interface Page<T> {
  items: T[]
  meta: PaginationMeta | null
}

async function fetchPage<S extends z.ZodType>(
  url: string,
  failure: string,
  schema: S,
): Promise<z.output<S>> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(await readApiError(res, failure))
  return readJson(res, schema)
}

export function fetchOrders(page: number, status: string, search: string) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  if (status !== '') {
    params.set('status', status)
    if (status === 'PENDING') params.set('includePending', 'true')
  }
  if (search !== '') params.set('search', search)
  return fetchPage(`/api/admin/zaprite/orders?${params}`, 'Failed to load orders', OrdersPage)
}

export function fetchContacts(page: number) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  return fetchPage(`/api/admin/zaprite/contacts?${params}`, 'Failed to load contacts', ContactsPage)
}

/** The first page of orders, with no filters: what the page opens on. */
export const fetchFirstOrders = () => fetchOrders(1, '', '')

/** Non-critical: a failure leaves the summary out. */
async function fetchSummary(): Promise<Summary | null> {
  try {
    const res = await fetch('/api/admin/zaprite/summary')
    return res.ok ? await readJson(res, Summary) : null
  } catch {
    return null
  }
}

/** The summary of every order. It loads on mount and has no state set inside the effect. */
export function useSummary() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void fetchSummary()
      .then((s) => {
        if (s !== null) setSummary(s)
      })
      .finally(() => setLoading(false))
  }, [])

  return { summary, loading }
}

/**
 * One paged listing: the page shown, whether it is loading, and why it failed.
 * `initial`, when given, is fetched on mount; the result is applied in a `.then`
 * and loading starts true, so the effect sets no state itself.
 */
function usePagedList<T>(failure: string, initial: (() => Promise<Page<T>>) | null) {
  const [items, setItems] = useState<T[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(initial !== null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (initial === null) return
    void initial()
      .then(
        (p) => {
          setItems(p.items)
          setMeta(p.meta)
        },
        (err: unknown) => setError(err instanceof Error ? err.message : failure),
      )
      .finally(() => setLoading(false))
  }, [initial, failure])

  /** Every change of page or filter goes through here. */
  function show(nextPage: number, request: Promise<Page<T>>) {
    setPage(nextPage)
    setLoading(true)
    setError('')
    return request
      .then((p) => {
        setItems(p.items)
        setMeta(p.meta)
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : failure))
      .finally(() => setLoading(false))
  }

  return { items, meta, loading, error, page, show }
}

/** The orders: filters, search, paging, and which one is open. */
export function useOrders() {
  const list = usePagedList<Order>('Failed to load orders', fetchFirstOrders)
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined)

  /** Every change to the order filters or page goes through here. */
  function showOrders(page: number, status: string, search: string) {
    setStatusFilter(status)
    setSearchQuery(search)
    void list.show(page, fetchOrders(page, status, search))
  }

  return {
    ...list,
    orders: list.items,
    statusFilter,
    expandedId,
    toggleExpanded: (id: string) => setExpandedId((cur) => (cur === id ? null : id)),
    setStatus: (status: string) => showOrders(1, status, searchQuery),
    goToPage: (page: number) => showOrders(page, statusFilter, searchQuery),
    search: (value: string) => {
      clearTimeout(searchTimeout.current)
      searchTimeout.current = setTimeout(() => showOrders(1, statusFilter, value), 400)
    },
  }
}

/** The contacts, fetched the first time their tab opens. */
export function useContacts() {
  const list = usePagedList<Contact>('Failed to load contacts', null)
  const [fetched, setFetched] = useState(false)
  const [contactSearch, setContactSearch] = useState('')

  function showContacts(page: number) {
    setFetched(true)
    void list.show(page, fetchContacts(page))
  }

  const query = contactSearch.toLowerCase()
  const shown =
    contactSearch === ''
      ? list.items
      : list.items.filter(
          (c) =>
            c.legalName.toLowerCase().includes(query) ||
            (c.displayName ?? '').toLowerCase().includes(query) ||
            (c.email ?? '').toLowerCase().includes(query),
        )

  return {
    ...list,
    shown,
    contactSearch,
    setContactSearch,
    goToPage: showContacts,
    loadOnce: () => {
      if (!fetched) showContacts(list.page)
    },
  }
}
