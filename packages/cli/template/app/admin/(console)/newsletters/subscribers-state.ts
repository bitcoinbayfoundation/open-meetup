'use client'

import { useState, type SubmitEvent } from 'react'
import type { Contact } from './subscribers-data'

/** The "add contact" form: whether it is open, what is typed, and sending it. */
export function useAddContactForm(
  add: (email: string, first: string, last: string) => Promise<boolean>,
  reload: () => Promise<void>,
) {
  const [show, setShow] = useState(false)
  const [email, setEmail] = useState('')
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [adding, setAdding] = useState(false)

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (email === '') return
    setAdding(true)
    if (await add(email, first, last)) {
      setEmail('')
      setFirst('')
      setLast('')
      setShow(false)
      await reload()
    }
    setAdding(false)
  }

  return {
    show,
    toggle: () => setShow((v) => !v),
    email,
    setEmail,
    first,
    setFirst,
    last,
    setLast,
    adding,
    submit,
  }
}

/** Editing one contact's name in place. */
export function useInlineEdit(
  rename: (id: string, first: string, last: string) => Promise<boolean>,
) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [saving, setSaving] = useState(false)

  async function save() {
    if (editingId === null) return
    setSaving(true)
    if (await rename(editingId, first, last)) setEditingId(null)
    setSaving(false)
  }

  return {
    editingId,
    first,
    setFirst,
    last,
    setLast,
    saving,
    start: (contact: Contact) => {
      setEditingId(contact.id)
      setFirst(contact.first_name ?? '')
      setLast(contact.last_name ?? '')
    },
    cancel: () => setEditingId(null),
    save,
  }
}

/** Ticked contacts. Shift-click ticks the whole run from the last click. */
export function useSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [lastClickedIdx, setLastClickedIdx] = useState<number | null>(null)

  function toggle(contactId: string, idx: number, shiftKey: boolean, shown: Contact[]) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (shiftKey && lastClickedIdx !== null) {
        const start = Math.min(lastClickedIdx, idx)
        const end = Math.max(lastClickedIdx, idx)
        for (let i = start; i <= end; i++) {
          next.add(shown[i].id)
        }
      } else if (next.has(contactId)) {
        next.delete(contactId)
      } else {
        next.add(contactId)
      }
      return next
    })
    setLastClickedIdx(idx)
  }

  return {
    selected,
    toggle,
    selectAll: (shown: Contact[]) =>
      setSelected((prev) =>
        prev.size === shown.length ? new Set() : new Set(shown.map((c) => c.id)),
      ),
    clear: () => setSelected(new Set()),
    drop: (id: string) =>
      setSelected((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      }),
  }
}
