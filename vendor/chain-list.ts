// Shared by the Admin drawer and the Identity workspace. Only the caller
// decides which inventory to supply. Never put a signing key into a URL.
export type ChainRow = { id: string; alias: string; welcome: boolean; ready: boolean }

export function chainList(container: HTMLElement, base: string, chains: ChainRow[], action?: (chain: ChainRow, url: string) => HTMLElement | undefined) {
  container.replaceChildren()
  for (const chain of chains) {
    const row = document.createElement('article')
    row.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid #8995aa55;padding:14px 0'
    const label = document.createElement('div')
    label.style.cssText = 'flex:1 1 160px;overflow-wrap:anywhere'
    const title = document.createElement('strong')
    title.textContent = chain.alias || chain.id
    const kind = document.createElement('small')
    kind.style.cssText = 'display:block;opacity:.75;margin-top:3px'
    kind.textContent = chain.ready ? '' : 'Reserved'
    label.append(title, kind)
    const icon = document.createElement('visual-polygon')
    icon.setAttribute('aria-hidden', 'true')
    icon.setAttribute('size', '34')
    icon.setAttribute('value', chain.id)
    icon.style.cssText = 'display:flex;flex:none;width:34px;height:34px'
    row.append(icon, label)
    if (chain.ready) {
      const url = base + '/chains/' + chain.id
      const copy = document.createElement('button')
      copy.type = 'button'
      copy.className = 'secondary'
      copy.textContent = 'Copy URL'
      copy.setAttribute('aria-label', 'Copy URL for ' + title.textContent)
      copy.title = url
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(url)
          copy.textContent = 'Copied'
          setTimeout(() => { copy.textContent = 'Copy URL' }, 1600)
        } catch {
          const field = document.createElement('input')
          field.readOnly = true
          field.value = url
          field.setAttribute('aria-label', 'Permanent chain URL')
          copy.replaceWith(field)
          field.select()
        }
      }
      const extra = action?.(chain, url)
      if (extra) row.append(extra)
      row.append(copy)
    }
    container.append(row)
  }
  if (!chains.length) container.textContent = 'No chains yet.'
}
