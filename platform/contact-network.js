import { createRoot } from 'react-dom/client'
import { createElement } from 'react'
import { App } from '../../.active/contacts/ui/App'
import css from '../../.active/contacts/dist/contacts.css' with { type: 'text' }

// Keep the standalone Contacts stylesheet inside its own shadow boundary.
export function mountNetwork(host, onSelect) {
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = css + '@container(max-width:420px){.subheader{padding:8px;gap:6px}.seg-btn{padding:5px 6px}}'
  const container = document.createElement('div')
  container.id = 'root'
  shadow.append(style, container)
  const root = createRoot(container)
  // Keep arrow-key navigation in the graph. Click or Enter opens the card.
  let browse = false
  container.addEventListener('keydown', event => {
    browse = event.key.startsWith('Arrow')
  }, true)
  container.addEventListener('click', () => { browse = false }, true)
  const select = id => onSelect(id, browse)
  return {
    focusGraph() {
      container.querySelector('[role=tab]')?.click()
      requestAnimationFrame(() => container.querySelector('.card:has(.focus)')?.focus({ preventScroll: true }))
    },
    render(data, focusId) { root.render(createElement(App, { data, focusId, onSelect: select })) },
    close() { root.unmount() },
  }
}
