/** Returns the old and new values of the fields that a patch really changes, for the history log. */
export function diff(current: Record<string, unknown>, patch: Record<string, unknown>) {
  const previous: Record<string, string | null> = {}
  const next: Record<string, string | null> = {}
  const plain = (value: unknown) => (value instanceof Date ? value.toISOString() : ((value ?? null) as string | null))
  for (const [field, value] of Object.entries(patch)) {
    if (value === undefined || plain(current[field]) === plain(value)) continue
    previous[field] = plain(current[field])
    next[field] = plain(value)
  }
  return { previous, next }
}
