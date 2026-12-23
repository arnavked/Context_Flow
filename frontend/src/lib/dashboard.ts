/** Dashboard figures worked out from real tasks. Pure functions, so they can be tested on their own. */
import type { Activity, ActivityKind, Risk, TaskRecord } from '../types'

const dateOnly = (iso: string | null) => iso?.slice(0, 10) ?? ''
/** YYYY-MM-DD in the viewer's own time zone. */
const localDay = (date: Date) => date.toLocaleDateString('en-CA')

export const isThisMonth = (iso: string, now: Date) => localDay(new Date(iso)).slice(0, 7) === localDay(now).slice(0, 7)

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }

/**
 * One entry per open task that needs attention, worst first. High: overdue. Medium: no owner, or carried
 * forward twice or more. Low: due within three days and not started.
 */
export function findRisks(tasks: TaskRecord[], now: Date): Risk[] {
  const today = localDay(now)
  const soon = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3))
  return tasks
    .filter((task) => task.status !== 'COMPLETED')
    .flatMap((task): Risk[] => {
      const due = dateOnly(task.dueDate)
      const carried = task.meetings.length - 1
      const overdue = !!due && due < today
      const notStarted = task.status === 'OPEN' && due >= today && due <= soon
      // Each signal: whether it applies, why, and what to do about it. The first match gives the next step.
      const signals = [
        [overdue, `Overdue since ${due}.`, 'Agree a new date with the owner, or finish it now.'],
        [!task.ownerId, 'No owner assigned.', 'Assign an owner.'],
        [carried >= 2, `Carried forward ${carried} times.`, 'Break it into smaller tasks, or raise what is blocking it.'],
        [notStarted, `Due ${due} and not started.`, 'Start it, or move the due date.'],
      ].filter(([applies]) => applies) as [boolean, string, string][]
      if (!signals.length) return []
      const severity = overdue ? 'high' : !task.ownerId || carried >= 2 ? 'medium' : 'low'
      return [{ id: task.id, taskId: task.id, taskTitle: task.title, severity, reason: signals.map(([, why]) => why).join(' '), nextStep: signals[0]![2] }]
    })
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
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
