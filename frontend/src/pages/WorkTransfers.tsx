import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/common/Card'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/services/api'

const control = 'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink'

interface Person { id: string; name: string }
interface Task { id: string; title: string; status: string; ownerId: string | null }
interface Doc { id: string; title: string; contributorName: string | null; owner: Person | null }
interface Transfer {
  id: string
  note: string | null
  createdAt: string
  fromUser: Person
  toUser: Person
  items: { actionItem: { id: string; title: string; description: string; status: string; originMeeting: { id: string; title: string } | null } }[]
  knowledge: { entry: { sources: { document: { id: string; title: string } }[] } }[]
}

// The same rule the API enforces.
const ownsDocument = (doc: Doc, person: Person) =>
  doc.owner ? doc.owner.id === person.id : doc.contributorName?.trim().toLowerCase() === person.name.trim().toLowerCase()

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export default function WorkTransfers() {
  const { user } = useAuth()
  const [people, setPeople] = useState<Person[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [documents, setDocuments] = useState<Doc[]>([])
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [fromId, setFromId] = useState(user.id)
  const [toId, setToId] = useState('')
  const [note, setNote] = useState('')
  // Everything is handed over unless unticked.
  const [skipped, setSkipped] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      const [users, items, docs, past] = await Promise.all([
        api.get<{ data: Person[] }>('/users'),
        api.get<{ data: Task[] }>('/action-items'),
        api.get<{ data: Doc[] }>('/knowledge/documents'),
        api.get<{ data: Transfer[] }>('/transfers'),
      ])
      setPeople(users.data.data)
      setTasks(items.data.data)
      setDocuments(docs.data.data)
      setTransfers(past.data.data)
    } catch {
      setError('Could not load work transfers. Check that the backend and database are running.')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const from = people.find((person) => person.id === fromId)
  const ownTasks = tasks.filter((task) => task.ownerId === fromId && task.status !== 'COMPLETED')
  const ownDocuments = from ? documents.filter((doc) => ownsDocument(doc, from)) : []
  const actionItemIds = ownTasks.map((task) => task.id).filter((id) => !skipped.includes(id))
  const documentIds = ownDocuments.map((doc) => doc.id).filter((id) => !skipped.includes(id))
  const toggle = (id: string) => setSkipped((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.post('/transfers', { fromUserId: fromId, toUserId: toId, note, actionItemIds, documentIds })
      setNotice('Work handed over.')
      setNote('')
      setSkipped([])
    } catch (failure) {
      setError((failure as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not hand over the work. Please retry.')
    }
    await load()
    setBusy(false)
  }

  const checklist = (title: string, rows: { id: string; title: string }[], empty: string) => (
    <fieldset>
      <legend className="text-sm font-medium text-ink">{title}</legend>
      {rows.length === 0 && <p className="mt-2 text-sm text-ink-muted">{empty}</p>}
      {rows.map((row) => (
        <label key={row.id} className="mt-2 flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" className="mt-1" checked={!skipped.includes(row.id)} onChange={() => toggle(row.id)} />
          {row.title}
        </label>
      ))}
    </fieldset>
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Work Transfers</h1>
        <p className="mt-1 text-sm text-ink-muted">Hand over open tasks and documents when someone changes role or goes on leave.</p>
      </header>
      {error && <Card className="border-danger/30 bg-danger-soft p-4 text-sm text-danger-ink"><p role="alert">{error}</p></Card>}
      {notice && <Card className="border-success/30 bg-success-soft p-4 text-sm text-success-ink"><p role="status">{notice}</p></Card>}

      {loading ? <Card className="p-6 text-sm text-ink-muted">Loading…</Card> : (
        <Card className="p-5">
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink">From
              <select className={control} value={fromId} onChange={(event) => { setFromId(event.target.value); setToId(''); setSkipped([]) }}>
                {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-ink">To
              <select required className={control} value={toId} onChange={(event) => setToId(event.target.value)}>
                <option value="">Choose a person</option>
                {people.filter((person) => person.id !== fromId).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            {checklist('Open tasks', ownTasks, 'No open tasks.')}
            {checklist('Documents', ownDocuments, 'No documents.')}
            <label className="text-sm font-medium text-ink sm:col-span-2">Handover note
              <textarea rows={4} maxLength={4000} className={control} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Where things stand, what to watch out for, who to ask" />
            </label>
            <div className="sm:col-span-2">
              <button disabled={busy || !toId || (!actionItemIds.length && !documentIds.length)} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
                {busy ? 'Handing over…' : `Hand over ${count(actionItemIds.length, 'task')} and ${count(documentIds.length, 'document')}`}
              </button>
            </div>
          </form>
        </Card>
      )}

      <section aria-label="Transfer history" className="space-y-3">
        <h2 className="text-base font-semibold text-ink">History</h2>
        {!loading && transfers.length === 0 && <Card className="p-6 text-sm text-ink-muted">No work has been handed over yet.</Card>}
        {transfers.map((transfer) => {
          const sources = transfer.knowledge.flatMap((link) => link.entry.sources)
          return (
            <Card key={transfer.id} className="p-5">
              <h3 className="font-semibold text-ink">{transfer.fromUser.name} → {transfer.toUser.name}</h3>
              <p className="text-xs text-ink-muted">{new Date(transfer.createdAt).toLocaleString()}</p>
              {transfer.note && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-muted">{transfer.note}</p>}
              <ul className="mt-3 space-y-2 text-sm text-ink">
                {transfer.items.map(({ actionItem }) => (
                  <li key={actionItem.id}>
                    Task: <Link to="/action-items" className="font-medium text-brand">{actionItem.title}</Link>
                    <span className="text-ink-muted"> · {actionItem.status.replace('_', ' ').toLowerCase()}</span>
                    {actionItem.originMeeting && <span className="text-ink-muted"> · from <Link to={`/meetings/${actionItem.originMeeting.id}`} className="text-brand">{actionItem.originMeeting.title}</Link></span>}
                    {actionItem.description && <span className="block text-ink-muted">{actionItem.description}</span>}
                  </li>
                ))}
                {sources.map(({ document }) => (
                  <li key={document.id}>Document: <Link to={`/knowledge?q=${encodeURIComponent(document.title)}`} className="font-medium text-brand">{document.title}</Link></li>
                ))}
              </ul>
            </Card>
          )
        })}
      </section>
    </div>
  )
}
