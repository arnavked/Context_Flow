export interface User {
  id: string
  name: string
  email: string
  role: string
  isAdmin: boolean
  /** Hex colour used for the initials avatar. */
  avatarColor: string
}

export interface Meeting {
  id: string
  title: string
  /** ISO 8601 date-time. */
  startsAt: string
  participants: Pick<User, 'id' | 'name' | 'avatarColor'>[]
}

export type TaskStatus = 'open' | 'in_progress' | 'completed'
export type TaskPriority = 'high' | 'medium' | 'low'

export interface ActionItem {
  id: string
  title: string
  assignee: Pick<User, 'name' | 'avatarColor'> | null
  /** ISO 8601 date (YYYY-MM-DD), or empty when none is set. */
  dueDate: string
  status: TaskStatus
  priority: TaskPriority
}

/** A task as returned by GET /action-items (the fields the dashboard reads). */
export interface TaskRecord {
  id: string
  title: string
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED'
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  ownerId: string | null
  owner: { name: string } | null
  dueDate: string | null
  meetings: { meetingId: string }[]
  history: { id: string; eventType: string; newValue: Record<string, string | null> | null; createdAt: string; changedBy: { name: string } | null }[]
}

export type RiskSeverity = 'high' | 'medium' | 'low'

export interface Risk {
  id: string
  taskId: string
  taskTitle: string
  severity: RiskSeverity
  reason: string
  nextStep: string
}

export type ActivityKind =
  | 'task_created'
  | 'task_completed'
  | 'task_reassigned'
  | 'task_updated'
  | 'task_carried'

export interface Activity {
  id: string
  kind: ActivityKind
  /** Who did it, when known. */
  actor: string | null
  /** Verb, e.g. "Created". */
  action: string
  /** The thing acted on, e.g. a task or meeting title. */
  target: string
  /** ISO 8601 date-time. */
  timestamp: string
}

export interface DashboardStats {
  totalMeetings: number
  openTasks: number
  atRiskTasks: number
  completedTasks: number
}

export interface AppNotification {
  id: string
  title: string
  description: string
  /** ISO 8601 date-time. */
  timestamp: string
  read: boolean
}
