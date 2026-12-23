import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '@/components/common/Badge'
import { Card } from '@/components/common/Card'
import { findRisks } from '@/lib/dashboard'
import { api } from '@/services/api'
import type { RiskSeverity, TaskRecord } from '@/types'

const levels: Record<RiskSeverity, { label: string; tone: BadgeTone }> = {
  high: { label: 'High risk', tone: 'danger' },
  medium: { label: 'Medium risk', tone: 'warning' },
  low: { label: 'Low risk', tone: 'neutral' },
}

export default function RiskRadar() {
  const [tasks, setTasks] = useState<TaskRecord[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [shown, setShown] = useState<RiskSeverity | null>(null)

  useEffect(() => {
    api.get<{ data: TaskRecord[] }>('/action-items').then(
      (response) => setTasks(response.data.data),
      () => setFailed(true),
    )
  }, [])

  const risks = findRisks(tasks ?? [], new Date())
  const visible = risks.filter((risk) => !shown || risk.severity === shown)

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Risk Radar</h1>
        <p className="mt-1 text-sm text-ink-muted">Open tasks that are likely to slip, why they were flagged, and what to do next.</p>
      </header>
      {failed ? (
        <Card className="border-danger/30 bg-danger-soft p-4 text-sm text-danger-ink"><p role="alert">Could not load tasks. Check that the backend and database are running.</p></Card>
      ) : tasks === null ? (
        <Card className="p-6 text-sm text-ink-muted">Loading…</Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(levels) as RiskSeverity[]).map((level) => (
              <button key={level} aria-pressed={shown === level} onClick={() => setShown(shown === level ? null : level)} className={`rounded-xl border bg-surface p-4 text-left shadow-card ${shown === level ? 'border-brand' : 'border-line'}`}>
                <Badge tone={levels[level].tone} dot>{levels[level].label}</Badge>
                <span className="mt-2 block text-2xl font-semibold text-ink">{risks.filter((risk) => risk.severity === level).length}</span>
              </button>
            ))}
          </div>
          {visible.length === 0 && <Card className="p-8 text-center text-sm text-ink-muted">{risks.length ? 'No tasks at this level.' : 'No tasks need attention.'}</Card>}
          {visible.map((risk) => {
            const task = tasks.find((item) => item.id === risk.taskId)!
            return (
              <Card key={risk.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-semibold text-ink">{risk.taskTitle}</h2>
                  <Badge tone={levels[risk.severity].tone} dot>{levels[risk.severity].label}</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">Owner: {task.owner?.name ?? 'Unassigned'} · Due: {task.dueDate?.slice(0, 10) ?? 'not set'}</p>
                <p className="mt-3 text-sm text-ink-muted">{risk.reason}</p>
                <p className="mt-1 text-sm text-ink"><span className="font-medium">Next step:</span> {risk.nextStep}</p>
                <Link to={`/action-items?q=${encodeURIComponent(risk.taskTitle)}`} className="mt-3 inline-block text-sm font-medium text-brand">View task →</Link>
              </Card>
            )
          })}
        </>
      )}
    </div>
  )
}
