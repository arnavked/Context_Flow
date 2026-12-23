/** Returns YYYY-MM-DD for a date or datetime string, or null if it is not a real calendar date. */
export function toDateOnly(value: string | null): string | null {
  const day = value?.match(/^\d{4}-\d{2}-\d{2}(?=$|T)/)?.[0]
  if (!day) return null
  const parsed = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day) ? day : null
}

/** Returns the participant matching a suggested owner name (ignoring case), or null. */
export function matchParticipant(name: string | null, participants: string[]): string | null {
  const wanted = name?.trim().toLowerCase()
  return participants.find((person) => person.toLowerCase() === wanted) ?? null
}
