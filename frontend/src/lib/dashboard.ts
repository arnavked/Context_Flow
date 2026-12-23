/** Dashboard figures worked out from real tasks. Pure functions, so they can be tested on their own. */
import type { Activity, ActivityKind, Risk, TaskRecord } from '../types'

const dateOnly = (iso: string | null) => iso?.slice(0, 10) ?? ''
/** YYYY-MM-DD in the viewer's own time zone. */
const localDay = (date: Date) => date.toLocaleDateString('en-CA')

export const isThisMonth = (iso: string, now: Date) => localDay(new Date(iso)).slice(0, 7) === localDay(now).slice(0, 7)

/** One entry per open task that is overdue, unowned or carried forward twice or more. Worst first. */
export function findRisks(tasks: TaskRecord[], now: Date): Risk[] {
  const today = localDay(now)
  return tasks
    .filter((task) => task.status !== 'COMPLETED')
    .flatMap((task): Risk[] => {
      const due = dateOnly(task.dueDate)
      const carried = task.meetings.length - 1
      const reasons = [
        due && due < today ? `Overdue since ${due}.` : '',
        task.ownerId ? '' : 'No owner assigned.',
        carried >= 2 ? `Carried forward ${carried} times.` : '',
      ].filter(Boolean)
      if (!reasons.length) return []
      const severity = due && due < today ? 'high' : 'medium'
      return [{ id: task.id, taskId: task.id, taskTitle: task.title, severity, reason: reasons.join(' ') }]
    })
    .sort((a, b) => Number(b.severity === 'high') - Number(a.severity === 'high'))
}

export function countCompletedThisMonth(tasks: TaskRecord[], now: Date): number {
  return tasks.filter((task) => {
    // History is newest first, so this finds the latest time the task was completed.
    const completed = task.history.find((event) => event.newValue?.status === 'COMPLETED')
    return task.status === 'COMPLETED' && completed && isThisMonth(completed.createdAt, now)
  }).length
}

export function recentActivity(tasks: TaskRecord[], limit = 5): Activity[] {
  return tasks
    .flatMap((task) =>
      task.history.map((event): Activity => {
        let kind: ActivityKind = 'task_updated'
        let action = 'Updated'
        if (event.eventType === 'CREATED_FROM_APPROVED_RECAP') [kind, action] = ['task_created', 'Created']
        else if (event.eventType === 'CARRIED_FORWARD') [kind, action] = ['task_carried', 'Carried forward']
        else if (event.newValue?.status === 'COMPLETED') [kind, action] = ['task_completed', 'Completed']
        else if (event.newValue && 'ownerId' in event.newValue) [kind, action] = ['task_reassigned', 'Reassigned']
        return { id: event.id, kind, action, actor: event.changedBy?.name ?? null, target: task.title, timestamp: event.createdAt }
      }),
    )
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit)
}
