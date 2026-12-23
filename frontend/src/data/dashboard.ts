/**
 * Placeholders that need sign-in before they can be real: the current user and their notifications.
 */
import type { AppNotification, User } from '@/types'

export const currentUser: User = {
  id: 'u-amit',
  name: 'Amit Sharma',
  email: 'amit.sharma@contextflow.demo',
  role: 'Engineering Manager',
  avatarColor: '#2459A6',
}

export const notifications: AppNotification[] = []
