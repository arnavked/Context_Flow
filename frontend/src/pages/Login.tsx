import { useState, type FormEvent } from 'react'
import { Card } from '@/components/common/Card'
import { api } from '@/services/api'
import type { User } from '@/types'

const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink'

interface LoginProps {
  unreachable: boolean
  onSignedIn: (user: User) => void
}

export default function Login({ unreachable, onSignedIn }: LoginProps) {
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(unreachable ? 'Cannot connect to the ContextFlow API. Start the backend and database.' : '')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const response = await api.post<{ data: User }>(creating ? '/auth/register' : '/auth/login', form)
      onSignedIn(response.data.data)
    } catch (failure) {
      const body = (failure as { response?: { data?: { message?: string; errors?: { message: string }[] } } }).response?.data
      setError(body?.errors?.[0]?.message ?? body?.message ?? 'Could not reach the server. Please retry.')
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <Card className="w-full max-w-sm p-6">
        <h1 className="text-xl font-semibold text-ink">{creating ? 'Create your account' : 'Sign in to ContextFlow'}</h1>
        {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger-ink">{error}</p>}
        <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3 text-sm font-medium text-ink">
          {creating && <label className="block">Your name<input name="name" required autoComplete="name" className={field} /></label>}
          <label className="block">Email<input name="email" type="email" required autoComplete="email" className={field} /></label>
          <label className="block">Password<input name="password" type="password" required minLength={creating ? 8 : 1} autoComplete={creating ? 'new-password' : 'current-password'} className={field} /></label>
          {creating && <label className="block">Sign-up code<input name="signupCode" className={field} /><span className="mt-1 block text-xs font-normal text-ink-muted">Not needed for the first account.</span></label>}
          <button disabled={busy} className="w-full rounded-lg bg-brand px-4 py-2.5 text-white disabled:opacity-50">{busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}</button>
        </form>
        <button type="button" onClick={() => { setCreating((value) => !value); setError('') }} className="mt-4 text-sm text-brand">
          {creating ? 'I already have an account' : 'Create an account'}
        </button>
      </Card>
    </main>
  )
}
