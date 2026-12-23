import { useState, type FormEvent } from 'react'
import { Card } from '@/components/common/Card'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/services/api'
import { acceptedFiles, extractText } from '@/lib/extractText'
import type { MeetingRecord } from '@/types/meeting'

const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink'
const types = ['Team Meeting', 'Project Review', 'Sprint Planning', 'Client Meeting', 'Technical Discussion', 'Other']
const toEnum = (type: string) => type.toUpperCase().replaceAll(' ', '_')

// datetime-local wants the viewer's own time, without a zone.
const toLocalInput = (iso: string) => {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const errorMessage = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback

interface EditMeetingProps {
  meeting: MeetingRecord
  onClose: () => void
  onSaved: (participants: string[]) => Promise<void>
  onDeleted: () => void
}

export function EditMeeting({ meeting, onClose, onSaved, onDeleted }: EditMeetingProps) {
  const { user } = useAuth()
  const [title, setTitle] = useState(meeting.title)
  const [startsAt, setStartsAt] = useState(toLocalInput(meeting.startsAt))
  const [type, setType] = useState(toEnum(meeting.type))
  const [people, setPeople] = useState(meeting.participants.join(', '))
  const [agenda, setAgenda] = useState(meeting.agenda)
  const [transcript, setTranscript] = useState(meeting.transcript)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const participantNames = people.split(',').map((name) => name.trim()).filter(Boolean)
    try {
      await api.patch(`/meetings/${meeting.id}`, { title: title.trim(), meetingDate: new Date(startsAt).toISOString(), meetingType: type, participantNames, agenda, transcript })
      await onSaved(participantNames)
    } catch (failure) {
      setError(errorMessage(failure, 'Could not save the meeting. Please retry.'))
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await api.delete(`/meetings/${meeting.id}`)
      onDeleted()
    } catch (failure) {
      setError(errorMessage(failure, 'Could not delete the meeting. Please retry.'))
      setBusy(false)
    }
  }

  return (
    <Card className="p-5">
      <h2 className="font-semibold text-ink">Edit meeting</h2>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger-ink">{error}</p>}
      <form onSubmit={(event) => void save(event)} className="mt-4 grid gap-4 text-sm font-medium text-ink sm:grid-cols-2">
        <label>Title<input required className={field} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>Date and time<input required type="datetime-local" className={field} value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
        <label>Meeting type
          <select className={field} value={type} onChange={(event) => setType(event.target.value)}>
            {types.map((item) => <option key={item} value={toEnum(item)}>{item}</option>)}
          </select>
        </label>
        <label>Participants<input className={field} value={people} onChange={(event) => setPeople(event.target.value)} placeholder="Names separated by commas" /></label>
        <label className="sm:col-span-2">Agenda<textarea rows={3} className={field} value={agenda} onChange={(event) => setAgenda(event.target.value)} /></label>
        <label className="sm:col-span-2">Transcript or notes<textarea rows={8} className={field} value={transcript} onChange={(event) => setTranscript(event.target.value)} /></label>
        <label className="sm:col-span-2">Or load a file (PDF, Word or text)
          <input type="file" accept={acceptedFiles} className="mt-1 block w-full text-sm font-normal text-ink-muted" onChange={(event) => { const file = event.target.files?.[0]; if (file) extractText(file).then(({ text }) => setTranscript(text), (failure: Error) => setError(failure.message)) }} />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button disabled={busy} className="rounded-lg bg-brand px-4 py-2.5 text-white disabled:opacity-50">Save changes</button>
          <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-line px-4 py-2.5">Cancel</button>
          {user.isAdmin && !confirming && <button type="button" disabled={busy} onClick={() => setConfirming(true)} className="ml-auto rounded-lg px-4 py-2.5 text-danger-ink">Delete meeting</button>}
        </div>
      </form>
      {confirming && (
        <div className="mt-4 rounded-lg bg-danger-soft p-4 text-sm text-danger-ink">
          <p>Delete this meeting, its transcript, recap and decisions? This cannot be undone. Its action items are kept.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => void remove()} className="rounded-lg border border-danger/30 bg-surface px-4 py-2 font-medium">Yes, delete it</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-4 py-2">Keep it</button>
          </div>
        </div>
      )}
    </Card>
  )
}
