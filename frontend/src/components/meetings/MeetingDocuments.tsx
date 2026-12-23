import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/common/Card'
import { acceptedFiles, extractText } from '@/lib/extractText'
import { api } from '@/services/api'

interface Doc { id: string; title: string; meetingId: string | null }

export function MeetingDocuments({ meetingId }: { meetingId: string }) {
  const [documents, setDocuments] = useState<Doc[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await api.get<{ data: Doc[] }>('/knowledge/documents')
      setDocuments(response.data.data)
    } catch {
      setError('Could not load documents.')
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const run = async (change: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await change()
      await load()
    } catch (failure) {
      // Upload errors are ordinary Errors with a readable message; API errors carry a response.
      const api = failure as { response?: { data?: { message?: string } }; message: string }
      setError(api.response ? api.response.data?.message ?? 'That did not work. Please retry.' : api.message)
    }
    setBusy(false)
  }

  const setMeeting = (id: string, target: string | null) => run(() => api.patch(`/knowledge/documents/${id}`, { meetingId: target }))
  const upload = (file: File) => run(async () => {
    const { text, sourceType } = await extractText(file)
    await api.post('/knowledge/documents', { title: file.name, content: text, sourceType, meetingId }, { timeout: 60_000 })
  })

  const linked = documents?.filter((doc) => doc.meetingId === meetingId) ?? []
  const others = documents?.filter((doc) => doc.meetingId !== meetingId) ?? []

  return (
    <Card className="space-y-4 p-5">
      <h2 className="font-semibold">Documents for this meeting</h2>
      {error && <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-ink">{error}</p>}
      {documents && linked.length === 0 && <p className="text-sm text-ink-muted">No documents linked yet.</p>}
      <ul className="space-y-2">
        {linked.map((doc) => (
          <li key={doc.id} className="flex items-center justify-between gap-3 text-sm">
            <Link to={`/knowledge/${doc.id}`} className="min-w-0 truncate font-medium text-brand">{doc.title}</Link>
            <button type="button" disabled={busy} onClick={() => void setMeeting(doc.id, null)} className="shrink-0 text-ink-muted" aria-label={`Unlink ${doc.title}`}>Unlink</button>
          </li>
        ))}
      </ul>
      <label className="block text-sm font-medium text-ink">Link an existing document
        <select disabled={busy || others.length === 0} value="" onChange={(event) => void setMeeting(event.target.value, meetingId)} className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm">
          <option value="">Choose a document</option>
          {others.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium text-ink">Or upload a file
        <input type="file" disabled={busy} accept={acceptedFiles} className="mt-1 block w-full text-sm font-normal text-ink-muted" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file) }} />
      </label>
      {busy && <p role="status" className="text-sm text-ink-muted">Working…</p>}
    </Card>
  )
}
