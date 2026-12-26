import type { reviewPermissions } from '../platform/host'

type Permissions = Awaited<ReturnType<typeof reviewPermissions>>

// A review describes reported rules, never a proof of effective access.
// Other grants can still apply after an address is removed.
function describe(acl: Permissions, address: string) {
  const group = acl.groups.find(g => g.address === address)
  if (!group?.members || group.everyone || group.origin.kind !== 'direct')
    throw Error('Direct membership is unavailable. Refresh the group.')
  const lines = ['Group ' + address, 'This changes a fixed address. It won’t follow the owner’s future keys.']
  lines.push(/^0x0{40}$/.test(group.origin.manager) ? 'Self-managed' : 'Managed by ' + group.origin.manager)
  if (group.roles.length) lines.push('Chain permissions: ' + group.roles.join(', '))
  else lines.push('No direct Chain Access rules reported for this group.')
  const affected = []
  for (const other of acl.groups) {
    if (other.address === address) continue
    const manages = 'manager' in other.origin && other.origin.manager === address
    if (manages) lines.push('Manages ' + other.address)
    if (other.origin.kind !== 'resolved' || !other.roles.length) {
      if (manages) affected.push(other)
      continue
    }
    const sources = other.origin.sources
    if (!manages && sources && !sources.some(s => s.group === address)) continue
    affected.push(other)
    lines.push('Live group ' + other.address + ' · ' + other.roles.join(', '))
    if (!sources) lines.push('Sources unavailable')
    else for (const source of sources) {
      const state = source.active === null ? 'Status unavailable' : source.active ? 'Active' : 'Inactive'
      lines.push(state + ' · Entity ' + source.entity + ' · signing group ' + source.group)
    }
    lines.push('Access follows future key changes in active signing groups.')
  }
  const targets = new Set([address, ...affected.map(g => g.address)])
  const bindings = acl.entries.filter(e => targets.has(e.readers) || targets.has(e.writers))
    .map(e => [e.name, e.target, e.readers, e.writers])
  const snapshot = JSON.stringify([acl.admins, group, affected, bindings])
  return { message: lines.join('\n'), snapshot }
}

export function reviewMembership(acl: Permissions, address: string) {
  const { message, snapshot } = describe(acl, address)
  return {
    message,
    check(next: Permissions) {
      if (describe(next, address).snapshot !== snapshot)
        throw Error('Group membership, manager or permissions changed. Review again.')
    },
  }
}
