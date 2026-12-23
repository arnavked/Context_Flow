import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import Login from '@/pages/Login'
import { api } from '@/services/api'
import type { User } from '@/types'

interface AuthValue {
  user: User
  updateUser: (user: Omit<User, 'avatarColor'>) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)
const withColor = (user: Omit<User, 'avatarColor'>): User => ({ ...user, avatarColor: '#2459A6' })

/** Shows the sign-in screen until there is a session, so nothing inside loads data before then. */
export function AuthGate({ children }: { children: ReactNode }) {
  // undefined: still checking. null: signed out.
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [unreachable, setUnreachable] = useState(false)

  useEffect(() => {
    api.get<{ data: User }>('/auth/me').then(
      (response) => setUser(withColor(response.data.data)),
      (error) => {
        setUnreachable(error.response?.status !== 401)
        setUser(null)
      },
    )
    // A session that ends while the app is open sends the person back to sign-in.
    const watch = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/')) setUser(null)
      return Promise.reject(error)
    })
    return () => api.interceptors.response.eject(watch)
  }, [])

  if (user === undefined) return <p className="p-8 text-sm text-ink-muted">Loading…</p>
  if (!user) return <Login unreachable={unreachable} onSignedIn={(signedIn) => setUser(withColor(signedIn))} />

  const signOut = async () => {
    await api.post('/auth/logout')
    setUser(null)
  }
  return <AuthContext.Provider value={{ user, signOut, updateUser: (updated) => setUser(withColor(updated)) }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthGate')
  return value
}
