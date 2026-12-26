import { zeroAddress } from '../platform/views'
import type { GroupOrigin } from './pods'

export function groupLabel(origin: GroupOrigin) {
  switch (origin.kind) {
    case 'direct': return origin.manager === zeroAddress ? 'Direct · Self-managed' : 'Direct'
    case 'resolved': return 'Resolved'
    case 'everyone': return 'Everyone'
    case 'unknown': return 'Group type unavailable'
  }
}

export function groupDetails(name: string, address: string, origin: GroupOrigin) {
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  const title = document.createElement('strong')
  title.textContent = name
  const caption = document.createElement('small')
  caption.textContent = groupLabel(origin)
  summary.append(title, caption)
  details.append(summary)
  function line(text: string) {
    const row = document.createElement('div')
    row.textContent = text
    details.append(row)
  }
  line(address)
  if ('manager' in origin && origin.manager !== zeroAddress) line('Managed by ' + origin.manager)
  if (origin.kind === 'resolved') {
    line('Access follows key changes in each active signing group. The manager can change the sources.')
    if (!origin.sources) line('Sources unavailable')
    else if (!origin.sources.length) line('No sources')
    else for (const source of origin.sources) {
      const state = source.active === null ? 'Status unavailable' : source.active ? 'Active' : 'Inactive'
      line(state + ' · Entity ' + source.entity)
      line((source.role ? 'Pinned role ' + source.role + ' · ' : 'Signing group ') + source.group)
    }
  }
  return details
}
