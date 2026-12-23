/** Turns typed participant names into user links. Pure, so it can be tested on its own. */

interface Person { id: string; name: string }
interface ParticipantLink { user: { connect?: { id: string }; connectOrCreate?: { where: { email: string }; create: { name: string; email: string; role: string } } } }

// shortcut: people in meetings are matched by name; pick them from a list of accounts if two people ever share a name.
/** `people` is ordered by preference: the first one with a matching name is used. Unknown names get a placeholder. */
export function participantLinks(names: string[], people: Person[], alreadyLinked: string[] = []) {
  const used = new Set(alreadyLinked)
  return names.flatMap((name): ParticipantLink[] => {
    const lower = name.toLowerCase()
    const known = people.find(person => person.name.toLowerCase() === lower)
    const key = known?.id ?? lower
    if (used.has(key)) return []
    used.add(key)
    if (known) return [{ user: { connect: { id: known.id } } }]
    const email = `${encodeURIComponent(lower)}@participant.invalid`
    return [{ user: { connectOrCreate: { where: { email }, create: { name, email, role: 'Participant' } } } }]
  })
}
