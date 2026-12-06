'use client'

import { useState, type SubmitEvent } from 'react'
import { filterContacts, memberCounts, useContacts, useSegments } from './subscribers-data'
import {
  AddContactForm,
  ErrorBanner,
  FilterBar,
  Header,
  SegmentPanel,
  Stats,
} from './subscribers-parts'
import { ContactList } from './contact-table'
import { useAddContactForm, useInlineEdit, useSelection } from './subscribers-state'

export default function NewsletterAdmin() {
  const people = useContacts()
  const segs = useSegments()
  const selection = useSelection()
  const addForm = useAddContactForm(people.add, people.reload)
  const edit = useInlineEdit(people.rename)

  const [search, setSearch] = useState('')
  const [showSegments, setShowSegments] = useState(false)
  const [newSegmentName, setNewSegmentName] = useState('')
  const [filterSegment, setFilterSegment] = useState<string | null>(null)
  const [bulkAction, setBulkAction] = useState('')

  const shown = filterContacts(people.contacts, segs.memberMap, filterSegment, search)
  const subscribed = people.contacts.filter((c) => !c.unsubscribed).length

  async function removeContact(id: string, email: string) {
    if (await people.remove(id, email)) selection.drop(id)
  }

  async function createSegment(e: SubmitEvent) {
    e.preventDefault()
    if (newSegmentName.trim() === '') return
    await segs.create(newSegmentName.trim())
    setNewSegmentName('')
  }

  async function deleteSegment(id: string, name: string) {
    if (!(await segs.remove(id, name))) return
    if (filterSegment === id) setFilterSegment(null)
  }

  async function applyBulkAction() {
    const { selected } = selection
    if (bulkAction === '' || selected.size === 0) return
    if (bulkAction === 'remove') {
      if (confirm(`Remove ${selected.size} contacts?`)) await people.removeMany(selected)
    } else if (bulkAction.startsWith('add:')) {
      await segs.addMembers(bulkAction.slice(4), selected)
    } else if (bulkAction.startsWith('rm:')) {
      await segs.removeMembers(bulkAction.slice(3), selected)
    }
    setBulkAction('')
    selection.clear()
  }

  return (
    <div>
      <Header
        contacts={people.contacts.length}
        subscribed={subscribed}
        showSegments={showSegments}
        onToggleSegments={() => setShowSegments((v) => !v)}
        showAdd={addForm.show}
        onToggleAdd={addForm.toggle}
      />

      {people.error !== '' && (
        <ErrorBanner message={people.error} onDismiss={people.dismissError} />
      )}

      {!people.loading && (
        <Stats
          contacts={people.contacts.length}
          subscribed={subscribed}
          segments={segs.segments.length}
        />
      )}

      {showSegments && (
        <SegmentPanel
          segments={segs.segments}
          counts={memberCounts(segs.segments, segs.memberMap)}
          filterSegment={filterSegment}
          onFilter={setFilterSegment}
          onDelete={(id, name) => void deleteSegment(id, name)}
          newName={newSegmentName}
          onNewName={setNewSegmentName}
          onCreate={(e) => void createSegment(e)}
        />
      )}

      {addForm.show && <AddContactForm form={addForm} />}

      <FilterBar
        search={search}
        onSearch={setSearch}
        segments={segs.segments}
        filterSegment={filterSegment}
        onFilter={setFilterSegment}
        shown={shown.length}
        selectedCount={selection.selected.size}
        bulkAction={bulkAction}
        onBulkAction={setBulkAction}
        onApplyBulk={() => void applyBulkAction()}
        onClearSelection={selection.clear}
      />

      <ContactList
        loading={people.loading}
        total={people.contacts.length}
        shown={shown}
        segments={segs.segments}
        memberMap={segs.memberMap}
        selected={selection.selected}
        edit={edit}
        onSelectAll={() => selection.selectAll(shown)}
        onToggle={(id, idx, shiftKey) => selection.toggle(id, idx, shiftKey, shown)}
        onRemove={(id, email) => void removeContact(id, email)}
      />
    </div>
  )
}
