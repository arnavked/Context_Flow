import { ArrowRightLeft, CircleCheck, ClipboardPlus, Forward, Pencil, type LucideIcon } from 'lucide-react'
import { Card, CardHeader } from '@/components/common/Card'
import { cn, formatRelativeTime } from '@/lib/utils'
import type { Activity, ActivityKind } from '@/types'

const kindIcon: Record<ActivityKind, LucideIcon> = {
  task_created: ClipboardPlus,
  task_completed: CircleCheck,
  task_reassigned: ArrowRightLeft,
  task_updated: Pencil,
  task_carried: Forward,
}

interface RecentActivityProps {
  activity: Activity[]
}

export function RecentActivity({ activity }: RecentActivityProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Recent Activity" description="Latest task changes" />
      <ol className="flex-1 p-5">
        {activity.length === 0 && <li className="text-sm text-ink-muted">No activity yet.</li>}
        {activity.map((item, index) => {
          const Icon = kindIcon[item.kind]
          const isLast = index === activity.length - 1
          return (
            <li key={item.id} className={cn('relative flex gap-3', !isLast && 'pb-5')}>
              {!isLast && (
                <span className="absolute bottom-0 left-4 top-9 w-px bg-line" aria-hidden />
              )}
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-sm text-ink">
                  {item.actor ? `${item.actor.split(' ')[0]} ${item.action.toLowerCase()}` : item.action} <span className="font-semibold">{item.target}</span>
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  <time dateTime={item.timestamp}>{formatRelativeTime(item.timestamp)}</time>
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
