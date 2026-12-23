import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Card } from '@/components/common/Card'
import { api } from '@/services/api'

interface Reply {
  question: string
  answer: string
  sources: { type: string; title: string; link: string }[]
}

const CATCH_UP = 'Catch me up: what was decided in the last 14 days, what is assigned to me, what is overdue, and what was handed to me?'

export default function AIAssistant() {
  const [question, setQuestion] = useState('')
  const [replies, setReplies] = useState<Reply[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const ask = async (text: string) => {
    setBusy(true)
    setError('')
    try {
      const response = await api.post<{ data: Omit<Reply, 'question'> }>('/assistant', { question: text }, { timeout: 120_000 })
      setReplies((items) => [{ question: text, ...response.data.data }, ...items])
      setQuestion('')
    } catch (failure) {
      setError((failure as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'The assistant could not answer. Please retry.')
    } finally {
      setBusy(false)
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void ask(question.trim())
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">AI Assistant</h1>
        <p className="mt-1 text-sm text-ink-muted">Ask about your meetings, tasks, documents and handovers. Your question and the related records are sent to Google Gemini.</p>
      </header>
      {error && <Card className="border-danger/30 bg-danger-soft p-4 text-sm text-danger-ink"><p role="alert">{error}</p></Card>}
      <Card className="p-5">
        <form onSubmit={submit} className="space-y-3">
          <textarea aria-label="Your question" rows={3} maxLength={1000} className="w-full rounded-lg border border-line bg-surface p-3 text-sm text-ink" placeholder="e.g. What did we decide about the payment service?" value={question} onChange={(event) => setQuestion(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || question.trim().length < 3} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Thinking…' : 'Ask'}</button>
            <button type="button" disabled={busy} onClick={() => void ask(CATCH_UP)} className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-ink disabled:opacity-50">Catch me up</button>
          </div>
        </form>
      </Card>
      {replies.map((reply, index) => (
        <Card key={replies.length - index} className="p-5">
          <h2 className="text-sm font-semibold text-ink">{reply.question}</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink">{reply.answer}</p>
          {reply.sources.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Sources">
              {reply.sources.map((source, position) => (
                <li key={position}><Link to={source.link} className="inline-flex items-center gap-1.5 text-sm text-brand"><Badge>{source.type}</Badge>{source.title}</Link></li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  )
}
