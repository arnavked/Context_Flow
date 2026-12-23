import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Badge } from '@/components/common/Badge'
import { Card } from '@/components/common/Card'
import { useMeetings } from '@/context/MeetingsContext'
import { api } from '@/services/api'

interface FullDocument {
  id: string
  title: string
  sourceType: string
  contributorName: string | null
  createdAt: string
  content: string
  owner: { name: string } | null
  meeting: { id: string; title: string } | null
}

export default function DocumentDetail() {
  const { documentId } = useParams()
  const { meetings } = useMeetings()
  const [document, setDocument] = useState<FullDocument | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<{ data: FullDocument }>(`/knowledge/documents/${documentId}`)
      .then((response) => { setDocument(response.data.data); setError('') })
      .catch(() => setError('Could not load this document.'))
  }, [documentId])

  const link = async (meetingId: string) => {
    try {
      await api.patch(`/knowledge/documents/${documentId}`, { meetingId: meetingId || null })
      const meeting = meetings.find((item) => item.id === meetingId)
      setDocument((current) => current && { ...current, meeting: meeting ? { id: meeting.id, title: meeting.title } : null })
      setError('')
    } catch {
      setError('Could not change the linked meeting. Please retry.')
    }
  }

  const shown = document?.id === documentId ? document : null
  return (
    <div className="space-y-6">
      <Link to="/knowledge" className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-brand"><ArrowLeft size={16} />Knowledge Base</Link>
      {error && <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-ink">{error}</p>}
      {!shown && !error && <Card className="p-6 text-sm text-ink-muted">Loading document…</Card>}
      {shown && (
        <>
          <header>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-ink">{shown.title}</h1>
              <Badge tone="neutral">{shown.sourceType}</Badge>
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              {shown.contributorName ? `From ${shown.contributorName} · ` : ''}
              {shown.owner ? `Held by ${shown.owner.name} · ` : ''}
              Added {new Date(shown.createdAt).toLocaleDateString()}
            </p>
            <label className="mt-3 block max-w-sm text-sm font-medium text-ink">Linked meeting
              <select className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm" value={shown.meeting?.id ?? ''} onChange={(event) => void link(event.target.value)}>
                <option value="">None</option>
                {meetings.map((meeting) => <option key={meeting.id} value={meeting.id}>{meeting.title}</option>)}
              </select>
            </label>
            {shown.meeting && <Link to={`/meetings/${shown.meeting.id}`} className="mt-2 inline-block text-sm font-medium text-brand">Open meeting</Link>}
          </header>
          <Card className="p-5">
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6 text-ink">{shown.content}</pre>
          </Card>
        </>
      )}
    </div>
  )
}
