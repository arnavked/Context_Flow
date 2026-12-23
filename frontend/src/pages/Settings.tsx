import { useState, type FormEvent } from 'react'
import { Card } from '@/components/common/Card'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Team } from '@/components/settings/Team'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/services/api'
import type { User } from '@/types'

const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink'
const button = 'rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50'

interface Status { ok: boolean; text: string }

const failureText = (error: unknown) => {
  const body = (error as { response?: { data?: { message?: string; errors?: { message: string }[] } } }).response?.data
  return body?.errors?.[0]?.message ?? body?.message ?? 'Could not reach the server. Please retry.'
}

function Message({ status }: { status: Status | null }) {
  if (!status) return null
  return <p role={status.ok ? 'status' : 'alert'} className={`rounded-lg p-3 text-sm ${status.ok ? 'bg-success-soft text-success-ink' : 'bg-danger-soft text-danger-ink'}`}>{status.text}</p>
}

export default function Settings() {
  const { user, updateUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [role, setRole] = useState(user.role)
  const [profile, setProfile] = useState<Status | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [password, setPassword] = useState<Status | null>(null)
  const [busy, setBusy] = useState(false)

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setProfile(null)
    try {
      const response = await api.patch<{ data: User }>('/auth/me', { name, role })
      updateUser(response.data.data)
      setProfile({ ok: true, text: 'Profile saved.' })
    } catch (error) {
      setProfile({ ok: false, text: failureText(error) })
    }
    setBusy(false)
  }

  const changePassword = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setPassword(null)
    try {
      await api.post('/auth/password', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setPassword({ ok: true, text: 'Password changed. Other devices have been signed out.' })
    } catch (error) {
      setPassword({ ok: false, text: failureText(error) })
    }
    setBusy(false)
  }

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">{user.isAdmin ? 'Your profile, password and team access.' : 'Your profile and password.'}</p>
      </header>

      <Card className="p-5">
        <div className="flex items-center gap-4">
          <UserAvatar user={user} size="lg" />
          <p className="min-w-0 truncate text-sm text-ink-muted">{user.email}</p>
        </div>
        <form onSubmit={(event) => void saveProfile(event)} className="mt-4 space-y-3 text-sm font-medium text-ink">
          <Message status={profile} />
          <label className="block">Name<input required maxLength={120} autoComplete="name" className={field} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="block">Role<input required maxLength={80} autoComplete="organization-title" className={field} value={role} onChange={(event) => setRole(event.target.value)} /></label>
          <button disabled={busy} className={button}>Save profile</button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold text-ink">Change password</h2>
        <form onSubmit={(event) => void changePassword(event)} className="mt-4 space-y-3 text-sm font-medium text-ink">
          <Message status={password} />
          <label className="block">Current password<input type="password" required autoComplete="current-password" className={field} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
          <label className="block">New password<input type="password" required minLength={8} maxLength={200} autoComplete="new-password" className={field} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <button disabled={busy} className={button}>Change password</button>
        </form>
      </Card>

      {user.isAdmin && <Team />}
    </div>
  )
}
