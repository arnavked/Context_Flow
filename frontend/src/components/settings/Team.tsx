import { useCallback, useEffect, useState } from 'react'
import { Card } from '@/components/common/Card'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/services/api'

interface Account { id: string; name: string; email: string; isAdmin: boolean }

const small = 'rounded-lg border border-line px-3 py-1.5 text-sm disabled:opacity-50'

export function Team() {
  const { user } = useAuth()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [confirmingId, setConfirmingId] = useState('')
  const [temporary, setTemporary] = useState<{ name: string; password: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await api.get<{ data: Account[] }>('/auth/users')
      setAccounts(response.data.data)
    } catch {
      setError('Could not load the team.')
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const run = async (change: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await change()
      await load()
    } catch (failure) {
      setError((failure as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'That did not work. Please retry.')
    }
    setConfirmingId('')
    setBusy(false)
  }

  const setAdmin = (account: Account) => run(async () => { await api.patch(`/auth/users/${account.id}`, { isAdmin: !account.isAdmin }) })
  const reset = (account: Account) => run(async () => {
    const response = await api.post<{ data: { password: string } }>(`/auth/users/${account.id}/reset-password`)
    setTemporary({ name: account.name, password: response.data.data.password })
  })

  return (
    <Card className="p-5">
      <h2 className="font-semibold text-ink">Team</h2>
      <p className="mt-1 text-sm text-ink-muted">Admins can delete meetings, hand over anyone’s work and manage these accounts.</p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger-ink">{error}</p>}
      {temporary && (
        <p role="status" className="mt-3 rounded-lg bg-success-soft p-3 text-sm text-success-ink">
          Temporary password for {temporary.name}: <code className="select-all font-semibold">{temporary.password}</code>. It is shown only now. Send it to them privately and ask them to change it.
        </p>
      )}
      <ul className="mt-3 divide-y divide-line">
        {accounts.map((account) => (
          <li key={account.id} className="flex flex-wrap items-center gap-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{account.name} <span className="font-normal text-ink-muted">· {account.isAdmin ? 'Admin' : 'Member'}</span></p>
              <p className="truncate text-xs text-ink-muted">{account.email}</p>
            </div>
            {account.id === user.id ? <span className="text-sm text-ink-muted">You</span> : confirmingId === account.id ? (
              <>
                <span className="text-sm text-ink">Replace their password and sign them out?</span>
                <button type="button" disabled={busy} className={small} onClick={() => void reset(account)}>Yes, reset</button>
                <button type="button" className={small} onClick={() => setConfirmingId('')}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" disabled={busy} className={small} onClick={() => void setAdmin(account)}>{account.isAdmin ? 'Remove admin' : 'Make admin'}</button>
                <button type="button" disabled={busy} className={small} onClick={() => setConfirmingId(account.id)}>Reset password</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
