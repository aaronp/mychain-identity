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

export const groupStyle = `<style>
  .group-choice{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;background:transparent;color:inherit}
  .group-choice:disabled{cursor:default}
  .group-choice:hover{background:#8995aa15}
  .group-choice[aria-pressed=true]{background:light-dark(#def5ed,#123e34);color:light-dark(#096454,#a6efd9)}
  .group-choice em{display:block;line-height:1.4;font-style:normal;font-size:12px;font-weight:400;opacity:.8}
  .group-choice .count{font-size:12px;font-variant-numeric:tabular-nums;padding:2px 7px;background:#8995aa22;border-radius:12px}
  .group-choice{flex:1;min-width:0}
</style>`

export function groupChoice(name: string, origin: string, count: number | string | undefined,
  active: boolean, select: () => void) {
  const item = document.createElement('button')
  item.className = 'group-choice'
  item.type = 'button'
  item.onclick = select
  item.setAttribute('aria-label', name)
  item.setAttribute('aria-pressed', String(active))
  const text = document.createElement('span')
  const label = document.createElement('span')
  label.textContent = name
  text.append(label)
  if (origin) {
    const kind = document.createElement('em')
    kind.textContent = origin
    text.append(kind)
  }
  item.append(text)
  if (count !== undefined) {
    const total = document.createElement('span')
    total.className = 'count'
    total.textContent = String(count)
    item.append(total)
  }
  item.setAttribute('aria-description', [origin, count].filter(v => v !== undefined).join(' · '))
  return item
}
