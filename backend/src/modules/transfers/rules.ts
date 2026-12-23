/** What one person can hand over. */

export function canHandOverTask(task: { ownerId: string | null; status: string }, fromId: string) {
  return task.ownerId === fromId && task.status !== 'COMPLETED'
}

/** Uploads made before sign-in have no owner, so the typed contributor name decides. */
export function ownsDocument(document: { ownerId: string | null; contributorName: string | null }, person: { id: string; name: string }) {
  if (document.ownerId) return document.ownerId === person.id
  return document.contributorName?.trim().toLowerCase() === person.name.trim().toLowerCase()
}
