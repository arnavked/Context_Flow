import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Card } from '@/components/common/Card'
import { useMeetings } from '@/context/MeetingsContext'
import { api } from '@/services/api'

const statuses = { OPEN: 'Open', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' }
const priorities = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' }
const fieldNames: Record<string, string> = { status: 'Status', priority: 'Priority', ownerId: 'Owner', dueDate: 'Due date', outcome: 'Outcome' }
const control = 'rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-ink'

interface Person { id: string; name: string }
interface Task {
  id: string
  title: string
  description: string
  status: keyof typeof statuses
  priority: keyof typeof priorities
  ownerId: string | null
  dueDate: string | null
  outcome: string | null
  supportingQuote: string | null
  originMeeting: { id: string; title: string } | null
  meetings: { meetingId: string }[]
  history: { id: string; eventType: string; newValue: Record<string, string | null> | null; createdAt: string; changedBy: { name: string } | null }[]
}

const errorMessage = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback

// en-CA formats as YYYY-MM-DD in the viewer's own time zone.
const today = () => new Date().toLocaleDateString('en-CA')

export default function ActionItems() {
  const { meetings, refresh } = useMeetings()
  const [tasks, setTasks] = useState<Task[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [owner, setOwner] = useState('')
  const [params] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')

  const load = useCallback(async () => {
    try {
      const [items, users] = await Promise.all([api.get<{ data: Task[] }>('/action-items'), api.get<{ data: Person[] }>('/users')])
      setTasks(items.data.data)
      setPeople(users.data.data)
    } catch {
      setError('Could not load action items. Check that the backend and database are running.')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const save = async (request: Promise<{ data: { data: Task } }>) => {
    setError('')
    try {
      const updated = (await request).data.data
      setTasks(items => items.map(item => (item.id === updated.id ? updated : item)))
      await refresh()
    } catch (failure) {
      setError(errorMessage(failure, 'Could not save the change. Please retry.'))
    }
  }
  const change = (id: string, patch: Partial<Task>) => void save(api.patch(`/action-items/${id}`, patch))

  const personName = (id: string | null) => people.find(person => person.id === id)?.name ?? 'Unassigned'
  const describe = (event: Task['history'][number]) => {
    if (event.eventType === 'CREATED_FROM_APPROVED_RECAP') return 'Created from an approved recap'
    if (event.eventType === 'CARRIED_FORWARD') return `Carried forward to ${event.newValue?.meetingTitle ?? 'a meeting'}`
    return Object.entries(event.newValue ?? {})
      .map(([field, value]) => {
        const shown = field === 'ownerId' ? personName(value) : field === 'dueDate' ? value?.slice(0, 10) : field === 'status' ? statuses[value as Task['status']] : field === 'priority' ? priorities[value as Task['priority']] : value
        return `${fieldNames[field] ?? field}: ${shown || 'cleared'}`
      })
      .join(' · ')
  }

  const shown = tasks.filter(task =>
    (!status || task.status === status) &&
    (!owner || (owner === 'none' ? !task.ownerId : task.ownerId === owner)) &&
    task.title.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Action Items</h1>
        <p className="mt-1 text-sm text-ink-muted">Every task from your approved meeting recaps, with its owner, due date and history.</p>
      </header>
      {error && <Card className="border-danger/30 bg-danger-soft p-4 text-sm text-danger-ink"><p role="alert">{error}</p></Card>}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row">
        <input aria-label="Search action items" className={`${control} flex-1`} placeholder="Search tasks" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Filter by status" className={control} value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        <select aria-label="Filter by owner" className={control} value={owner} onChange={event => setOwner(event.target.value)}>
          <option value="">All owners</option>
          <option value="none">Unassigned</option>
          {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </Card>

      {loading ? <Card className="p-6 text-sm text-ink-muted">Loading action items…</Card>
        : shown.length === 0 ? <Card className="p-8 text-center text-sm text-ink-muted">{tasks.length ? 'No tasks match these filters.' : 'No action items yet. Approve a meeting recap to create some.'}</Card>
          : shown.map(task => {
            const due = task.dueDate?.slice(0, 10) ?? ''
            const later = meetings.filter(meeting => !task.meetings.some(link => link.meetingId === meeting.id))
            return (
              <Card key={task.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-ink">{task.title}</h2>
                  {due && due < today() && task.status !== 'COMPLETED' && <Badge tone="danger">Overdue</Badge>}
                </div>
                {task.description && <p className="mt-1 text-sm text-ink-muted">{task.description}</p>}
                {task.originMeeting && <p className="mt-1 text-xs text-ink-muted">From <Link className="text-brand" to={`/meetings/${task.originMeeting.id}`}>{task.originMeeting.title}</Link>{task.supportingQuote && ` · “${task.supportingQuote}”`}</p>}

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-muted">
                  <label className="flex items-center gap-1.5">Status
                    <select className={control} value={task.status} onChange={event => change(task.id, { status: event.target.value as Task['status'] })}>
                      {Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5">Owner
                    <select className={control} value={task.ownerId ?? ''} onChange={event => change(task.id, { ownerId: event.target.value || null })}>
                      <option value="">Unassigned</option>
                      {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5">Priority
                    <select className={control} value={task.priority} onChange={event => change(task.id, { priority: event.target.value as Task['priority'] })}>
                      {Object.entries(priorities).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </select>
                  </label>
                  {/* Saved on blur: a date input fires change for every digit of a typed year. */}
                  <label className="flex items-center gap-1.5">Due
                    <input key={due} type="date" className={control} defaultValue={due} onBlur={event => event.target.value !== due && change(task.id, { dueDate: event.target.value || null })} />
                  </label>
                  {task.status !== 'COMPLETED' && later.length > 0 && (
                    <label className="flex items-center gap-1.5">Carry to
                      <select className={`${control} max-w-48`} value="" onChange={event => void save(api.post(`/action-items/${task.id}/meetings`, { meetingId: event.target.value }))}>
                        <option value="" disabled>Choose meeting</option>
                        {later.map(meeting => <option key={meeting.id} value={meeting.id}>{meeting.title}</option>)}
                      </select>
                    </label>
                  )}
                </div>
                {task.status === 'COMPLETED' && (
                  <input aria-label="Outcome" className={`${control} mt-3 w-full`} placeholder="What was the outcome?" defaultValue={task.outcome ?? ''} onBlur={event => event.target.value.trim() !== (task.outcome ?? '') && change(task.id, { outcome: event.target.value.trim() || null })} />
                )}

                <details className="mt-3 text-xs text-ink-muted">
                  <summary className="cursor-pointer">History ({task.history.length})</summary>
                  <ul className="mt-2 space-y-1">
                    {task.history.map(event => <li key={event.id}>{new Date(event.createdAt).toLocaleString()} · {describe(event)}{event.changedBy && ` · by ${event.changedBy.name}`}</li>)}
                  </ul>
                </details>
              </Card>
            )
          })}
    </div>
  )
}
