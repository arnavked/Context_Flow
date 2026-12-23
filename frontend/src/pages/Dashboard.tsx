import { useEffect, useState } from 'react'
import { ArrowRightLeft, CalendarDays, CircleCheck, ListChecks, Plus, TriangleAlert } from 'lucide-react'
import { LinkButton } from '@/components/common/LinkButton'
import { MyTasks } from '@/components/dashboard/MyTasks'
import { RecentActivity } from '@/components/dashboard/RecentActivity'
import { RiskRadarPreview } from '@/components/dashboard/RiskRadarPreview'
import { StatCard, type StatTone } from '@/components/dashboard/StatCard'
import { UpcomingMeetings } from '@/components/dashboard/UpcomingMeetings'
import { Card } from '@/components/common/Card'
import { useAuth } from '@/context/AuthContext'
import { useMeetings } from '@/context/MeetingsContext'
import { countCompletedThisMonth, findRisks, isThisMonth, recentActivity } from '@/lib/dashboard'
import { api } from '@/services/api'
import type { LucideIcon } from 'lucide-react'
import type { DashboardStats, TaskRecord } from '@/types'

interface StatConfig {
  key: keyof DashboardStats
  label: string
  description: string
  icon: LucideIcon
  tone: StatTone
}

const statConfigs: StatConfig[] = [
  {
    key: 'totalMeetings',
    label: 'Total Meetings',
    description: 'Held and scheduled this month',
    icon: CalendarDays,
    tone: 'brand',
  },
  {
    key: 'openTasks',
    label: 'Open Tasks',
    description: 'Waiting on your team',
    icon: ListChecks,
    tone: 'warning',
  },
  {
    key: 'atRiskTasks',
    label: 'At-Risk Tasks',
    description: 'Overdue, unowned, stuck or due soon',
    icon: TriangleAlert,
    tone: 'danger',
  },
  {
    key: 'completedTasks',
    label: 'Completed Tasks',
    description: 'Finished this month',
    icon: CircleCheck,
    tone: 'success',
  },
]

export default function Dashboard() {
  const { user } = useAuth()
  const { meetings, loading: meetingsLoading, error: meetingsError } = useMeetings()
  const [tasks, setTasks] = useState<TaskRecord[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api.get<{ data: TaskRecord[] }>('/action-items').then(
      (response) => setTasks(response.data.data),
      () => setFailed(true),
    )
  }, [])

  const now = new Date()
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const open = (tasks ?? []).filter((task) => task.status !== 'COMPLETED')
  const risks = findRisks(tasks ?? [], now)
  const stats: DashboardStats = {
    totalMeetings: meetings.filter((meeting) => isThisMonth(meeting.startsAt, now)).length,
    openTasks: open.length,
    atRiskTasks: risks.length,
    completedTasks: countCompletedThisMonth(tasks ?? [], now),
  }
  const upcoming = meetings
    .filter((meeting) => Date.parse(meeting.startsAt) >= now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 3)
    .map((meeting) => ({
      id: meeting.id,
      title: meeting.title,
      startsAt: meeting.startsAt,
      participants: meeting.participants.map((name) => ({ id: name, name, avatarColor: '#2459A6' })),
    }))
  // The API already sorts by due date, earliest first.
  const pending = open.filter((task) => task.ownerId === user.id).slice(0, 3).map((task) => ({
    id: task.id,
    title: task.title,
    assignee: task.owner ? { name: task.owner.name, avatarColor: '#2459A6' } : null,
    dueDate: task.dueDate?.slice(0, 10) ?? '',
    status: task.status.toLowerCase() as Lowercase<TaskRecord['status']>,
    priority: task.priority.toLowerCase() as Lowercase<TaskRecord['priority']>,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{greeting}, {user.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Here&apos;s what&apos;s happening with your team today.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <LinkButton to="/meetings" icon={Plus}>
            Create Meeting
          </LinkButton>
          <LinkButton to="/work-transfers" variant="secondary" icon={ArrowRightLeft}>
            Create Work Transfer
          </LinkButton>
        </div>
      </div>

      {failed || meetingsError ? (
        <Card className="border-danger/30 bg-danger-soft p-4 text-sm text-danger-ink">
          <p role="alert">Could not load the dashboard. Check that the backend and database are running.</p>
        </Card>
      ) : tasks === null || meetingsLoading ? (
        <Card className="p-6 text-sm text-ink-muted">Loading dashboard…</Card>
      ) : (
        <>
          <section aria-label="Key statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statConfigs.map(({ key, ...config }) => (
              <StatCard key={key} value={stats[key]} {...config} />
            ))}
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <RiskRadarPreview risks={risks.slice(0, 3)} />
            <UpcomingMeetings meetings={upcoming} />
            <MyTasks tasks={pending} />
            <RecentActivity activity={recentActivity(tasks)} />
          </div>
        </>
      )}
    </div>
  )
}
