import type { PodTarget } from '../platform/views'
import { keyLink } from './key-link'
import { keyFilterPod, identityKeyPod, type ContactNetwork } from './pods'

// A separate commit keeps editing a card from inadvertently rotating a signing key.
export function contactKeys({ app, runtime }: PodTarget, root: HTMLElement, leave: () => boolean) {
  const filter = app.runtime(runtime).get(keyFilterPod().interface, { pod: 'keyFilter' })
  const client = app.runtime(runtime).get(identityKeyPod().interface, { pod: 'keys' })
  return async (person?: ContactNetwork['self']) => {
    root.hidden = !person
    const panel = document.createElement('div')
    root.replaceChildren(panel)
    if (!person) return
    panel.innerHTML = `<h2>Signing keys</h2>
      <p>Assigning an address updates this contact’s contact lists. It stays fixed even if the contact changes keys.</p>
      <div class="assigned"></div>
      <label>Saved key<select disabled><option>Loading…</option></select></label>
      <label>Other address or public key<input type="text" autocomplete="off" placeholder="0x…"></label>
      <div class="tools"><button type="button">Assign key</button>
        <button type="button" class="secondary">Find published keys</button></div>
      <small role="status"></small>`
    panel.oninput = e => e.stopPropagation()
    const list = panel.querySelector('.assigned')!
    const status = panel.querySelector('small')!
    const select = panel.querySelector('select')!
    const manual = panel.querySelector('input')!
    const [add, lookup] = panel.querySelectorAll('button')
    panel.inert = true
    try {
      const [directory, { bindings }] = await Promise.all([client.list(), client.associations()])
      let current = bindings.find(b => b.entity === person.entity)?.keys ?? []
      const saved = new Map(directory.keys.map(k => [k.key, k.name]))
      let choices = new Map(saved)
      const save = async (keys: string[]) => {
        panel.inert = true
        status.textContent = 'Saving…'
        try {
          await client.edit({ action: 'assign', entity: person.entity, keys })
          const { bindings } = await client.associations()
          current = bindings.find(b => b.entity === person.entity)?.keys ?? []
          manual.value = ''
          render()
          status.textContent = 'Signing keys saved'
        } catch (e) { status.textContent = String(e) }
        finally { panel.inert = false }
      }
      function render() {
        list.replaceChildren()
        if (!current.length) list.textContent = 'No keys assigned'
        for (const key of current) {
          const line = document.createElement('article')
          const code = document.createElement('code')
          code.textContent = key
          const remove = document.createElement('button')
          remove.type = 'button'
          remove.className = 'secondary'
          remove.textContent = 'Unassign'
          remove.onclick = () => save(current.filter(k => k !== key))
          line.append(keyLink(directory.keys, key, address => { if (leave()) void filter.open(address) }), code, remove)
          list.append(line)
        }
        select.replaceChildren(new Option('Choose a key', ''))
        for (const [key, name] of choices) if (!current.includes(key))
          select.add(new Option(name + ' · ' + key, key))
        select.disabled = select.length < 2
      }
      render()
      panel.inert = false
      lookup!.onclick = async () => {
        panel.inert = true
        choices = new Map(saved)
        render()
        try {
          const published = await client.resolve(person.entity)
          for (const item of published) choices.set(item.key, 'Published · ' + item.walletId)
          render()
          status.textContent = 'Choose a published address to copy. Future key changes won’t be imported.'
        } catch { status.textContent = 'No verified public keys available for this contact.' }
        finally { panel.inert = false }
      }
      add!.onclick = () => {
        const input = manual.value.trim() || select.value
        if (!input) { status.textContent = 'Choose a key or enter a signing address.'; return }
        void save([...current, input])
      }
      manual.oninput = () => { select.value = '' }
      select.onchange = () => { manual.value = '' }
      manual.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); add!.click() }
      }
    } catch (e) { panel.inert = false; panel.textContent = String(e) }
  }
}
