import { Panel, style, type PodTarget } from '../platform/views'
import { visualKey } from './key-link'
import { groupManagerPod, identityKeyPod, keyFilterPod, type KeyEntry, type KeyDirectory } from './pods'
import { groupChoice, groupLabel, groupStyle } from './group-info'
import { button, editor, keyStyle } from './key-views'

const api = identityKeyPod().interface
const filters = keyFilterPod().interface
const compact = `<style>
  :host{container-type:inline-size}
  main{max-width:none;padding:16px}
  @container(max-width:330px){main{padding:8px}}
  @container(max-width:180px){main{padding:4px}}
  header{margin-bottom:16px}
  header small{display:block;margin-top:3px}
  button{border-radius:8px;padding:8px 12px;font-size:13px}
  small,.muted{font-weight:400;color:light-dark(#536477,#bdcbd8);opacity:1;font-size:12px}
  [role=status]:empty{display:none}
  @container(max-width:400px){header h2{font-size:16px}}
</style>`

customElements.define('identity-key-filter', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const host = app.runtime(runtime)
    const filter = host.get(filters, { pod })
    const keys = host.get(api, { pod: 'keys' })
    this.root.innerHTML = style + keyStyle + compact + groupStyle + `<style>
      nav{display:grid;gap:4px}
      small{display:block;margin:12px}
      @container(max-width:170px){
        header h2{display:none}
        nav button,header button{font-size:12px;padding:7px 4px;gap:3px}
        nav .count{padding:1px 4px;display:block;margin:4px auto;width:fit-content}
        nav button{display:block;text-align:center}
      }
    </style><main>
      <header><h2>Key groups</h2><button class="secondary">Manage</button></header>
      <p role="alert"></p><nav aria-label="Filter keys by group"></nav><small hidden>No key groups yet.</small>
    </main>`
    const groups = host.get(groupManagerPod().interface, { pod: 'keyGroups' })
    this.el('header button').onclick = async () => {
      const selected = await filter.selected()
      await groups.open(selected.startsWith('key:') ? '' : selected)
    }
    return { changed: () => filter.changed(), update: async () => {
      const error = this.el('[role=alert]')
      try {
        const [directory, selected] = await Promise.all([keys.list(), filter.selected()])
        const nav = this.el('nav')
        nav.replaceChildren()
        error.textContent = ''
        const choice = (name: string, address: string, count: number | string, origin?: string) => {
          const item = groupChoice(name, origin ?? '', count, selected === address, () => filter.select(address))
          item.title = address
          item.disabled = typeof count === 'string'
          nav.append(item)
        }
        const all = new Set(directory.keys.map(entry => entry.key))
        for (const group of directory.groups) for (const member of group.members ?? []) all.add(member)
        choice('All keys', '', all.size)
        for (const group of directory.groups)
          choice(group.name, group.address, group.everyone ? 'Everyone' : group.members?.length ?? 'Unavailable', groupLabel(group.origin))
        this.el('small').hidden = !!directory.groups.length
      } catch (e) { error.textContent = String(e) }
    } }
  }
})

const entries = `<style>
  .add{position:relative}
  .split #register{padding:9px 16px}
  .split #options{width:35px;flex-basis:35px}
  .split button:focus-visible{outline-color:#4ea397}
  #choices{position:absolute;right:0;z-index:3;background:Canvas;width:165px;box-shadow:0 6px 20px #142c4522}
  #choices button:focus-visible{background:#8995aa20}
  #filter{margin:0 0 10px}
  table{table-layout:fixed}thead{display:none}
  tbody tr{border-top:1px solid #8995aa44}
  tbody td{padding:14px 0;border:0;vertical-align:top}
  .entry{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:start;gap:4px 12px}
  visual-key{display:flex;justify-content:center;grid-row:1/4;margin-top:4px}
  .memberships{display:flex;flex-wrap:wrap;gap:5px;grid-column:2/-1}
  .memberships button{font-size:12px;padding:4px 9px;color:light-dark(#096454,#a6efd9);background:#09846915}
  #local article{border-top:1px solid #8995aa44;padding:14px 0}
  .heading,.actions,.values{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .heading{min-height:29px;font-size:15px;gap:6px 10px}
  .badge{border-radius:20px;padding:2px 8px;font-size:11px;font-weight:600;background:light-dark(#def5ed,#123e34);color:light-dark(#096454,#a6efd9)}
  .actions{justify-content:flex-end}
  .values{grid-column:2/-1;font-weight:400;min-width:0;flex-wrap:nowrap}
  .values small{width:83px;flex:none}
  .values button{font-weight:400;background:transparent;color:inherit;padding:2px 4px;border-radius:5px}
  .values button:hover{background:#8995aa22}
  .values code{font-size:12px;margin:0;overflow-wrap:anywhere}
  .values .copy{opacity:.65;display:flex;flex:none;padding:4px}
  .edit{grid-column:2/-1;display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .edit label,.edit input{margin:0;font-size:13px;min-width:0}
  .edit input{margin-top:4px;padding:7px 9px;font-weight:400}
  .edit small,.edit .actions{grid-column:1/-1}
  .remove{background:transparent;color:light-dark(#a53935,#ffa89e);margin-right:auto}
  main>small{display:block;margin-top:12px}
  @container(max-width:550px){
    tbody tr{padding:0}
    .entry{grid-template-columns:32px minmax(0,1fr) auto;gap:5px 7px}
    .values{grid-column:2/-1}
    .values small{width:76px}
    .edit{grid-template-columns:1fr}
    .actions button{padding:6px 8px}
    .entry>.actions{max-width:90px}
    .heading{gap:3px 6px}
  }
  @container(max-width:380px){
    .values{display:grid;grid-template-columns:1fr auto;gap:0}
    .values small{grid-column:1/-1;width:auto}
    .values button{padding-left:0;text-align:left}
  }
  @container(max-width:305px){
    .entry>.actions{grid-column:2/-1;justify-content:start}
    .values{grid-column:1/-1}
    visual-key{grid-row:1/3}
    .edit{grid-column:1/-1}
  }
</style><main>
  <header><div><h2>Key entries</h2><small id="identity"></small></div>
    <div class="add">
      <div class="split">
        <button id="register" title="Add an address or public key">Add</button>
        <button id="options" aria-label="More ways to add a key" aria-expanded="false" aria-controls="choices">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" stroke="currentColor" fill="none" stroke-width="1.8"/></svg>
        </button>
      </div>
      <div id="choices" hidden>
        <button id="seed">From seed</button>
        <button id="generate">Generate</button>
        <button id="passkey">Passkey</button>
      </div>
    </div>
  </header>
  <button class="secondary" id="filter" hidden></button>
  <p id="rootNotice" hidden>This host only supports personal entries. Update the chain service to see the root entry.</p>
  <p role="alert"></p><p role="status"></p>
  <table aria-label="Key entries"><tbody></tbody></table>
  <p id="empty" hidden>No key entries yet.</p>
  <div id="local"></div>
  <small>Chain readers can see names and wallet IDs. Adding an entry doesn’t grant access.</small>
  <small>Anyone with your invitation and access code can use the current signing key.</small>
  <dialog aria-labelledby="editor"><form>
    <h2 id="editor">Add key</h2>
    <label>Key name<input type="text" id="label" required maxlength="64"></label>
    <label>Wallet ID<input type="text" id="wallet" maxlength="128"></label>
    <label>Signing address or public key<input type="text" id="material" required autocomplete="off" spellcheck="false"></label>
    <small>Use a 0x address or an uncompressed 0x04 public key. Never enter a private key.</small>
    <p id="browser" hidden>Clearing site data removes browser keys. Your passkey cannot restore them.</p>
    <p role="alert"></p>
    <footer><button type="button" class="secondary">Cancel</button><button type="submit">Save key</button></footer>
  </form></dialog>
</main>`

type Listed = KeyDirectory['keys'][number]
customElements.define('identity-key', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const host = app.runtime(runtime)
    const client = host.get(api, { pod })
    const manager = host.get(groupManagerPod().interface, { pod: 'keyGroups' })
    const filter = host.get(filters, { pod: 'keyFilter' })
    this.root.innerHTML = style + keyStyle + compact + entries
    const dialog = this.el<HTMLDialogElement>('dialog')
    const field = (id: string) => this.el<HTMLInputElement>('#' + id)
    const error = this.el('[role=alert]')
    const status = this.el('[role=status]')
    const add = (entry?: KeyEntry) => {
      field('label').value = entry?.name ?? ''
      field('wallet').value = entry?.walletId ?? ''
      field('material').value = entry ? (entry.publicKey === '0x' ? entry.key : entry.publicKey) : ''
      field('material').readOnly = !!entry
      this.el('#browser').hidden = entry?.walletId !== 'Passkey'
      this.el('dialog [role=alert]').textContent = ''
      dialog.showModal()
    }
    const toggle = this.el<HTMLButtonElement>('#options')
    const menu = this.el('#choices')
    const showMenu = (open: boolean) => {
      toggle.setAttribute('aria-expanded', String(open))
      menu.hidden = !open
      if (open) this.el('#seed').focus()
    }
    toggle.onclick = () => showMenu(menu.hidden)
    // Keep focus within the disclosure even in browsers that don't focus clicked buttons.
    menu.onmousedown = event => event.preventDefault()
    this.el('.add').addEventListener('focusout', event => {
      if (!this.el('.add').contains(event.relatedTarget as Node | null)) showMenu(false)
    })
    this.el('.add').onkeydown = event => {
      if (event.key === 'Escape') { showMenu(false); toggle.focus() }
    }
    this.el('#register').onclick = () => { showMenu(false); add() }
    for (const [id, create] of [
      ['seed', () => client.fromSeed()], ['generate', () => client.generate()], ['passkey', () => client.passkey('')],
    ] as const) this.el('#' + id).onclick = () => {
      showMenu(false)
      void this.perform(toggle, async () => add(await create()))
    }
    this.el('#filter').onclick = () => filter.select('')
    const values = (label: string, value: string) => {
      const line = document.createElement('div')
      line.className = 'values'
      const title = document.createElement('small')
      title.textContent = label
      line.append(title)
      if (value === '0x') { line.append('—'); return line }
      const code = document.createElement('code')
      const reveal = button('', () => display(!expanded))
      let expanded = false
      const display = (open: boolean) => {
        expanded = open
        code.textContent = open ? value : value.slice(0, 12) + '…' + value.slice(-10)
        reveal.setAttribute('aria-expanded', String(open))
        reveal.setAttribute('aria-label', (open ? 'Shorten ' : 'Show full ') + label.toLowerCase())
      }
      display(false)
      reveal.title = value
      reveal.append(code)
      const copy = button('', () => this.perform(copy, async () => {
        try { await navigator.clipboard.writeText(value); status.textContent = label + ' copied' }
        catch { display(true); status.textContent = 'Select the full value to copy it.' }
      }))
      copy.className = 'copy'
      copy.title = 'Copy ' + label.toLowerCase()
      copy.setAttribute('aria-label', copy.title)
      copy.innerHTML = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" fill="none"><rect x="5" y="5" width="9" height="10" rx="2"/><path d="M3 11H2V1h9v2"/></svg>'
      line.append(reveal, copy)
      return line
    }
    const render = (entry: Listed, signer: string, held: boolean) => {
      const cell = this.el<HTMLTableSectionElement>('tbody').insertRow().insertCell()
      cell.innerHTML = `<div class="entry">
        <div class="heading"><strong></strong><small></small></div><div class="actions"></div></div>`
      const line = cell.querySelector<HTMLElement>('.entry')!
      const heading = line.querySelector<HTMLElement>('.heading')!
      const actions = line.querySelector<HTMLElement>('.actions')!
      const root = entry.source === 'root'
      line.prepend(visualKey(entry.key, entry.publicKey, 36))
      heading.querySelector('strong')!.textContent = entry.name
      heading.querySelector('small')!.textContent = [root ? 'Service root' : '', entry.walletId].filter(Boolean).join(' · ')
      if (entry.key.toLowerCase() === signer.toLowerCase()) {
        const badge = document.createElement('span')
        badge.className = 'badge'
        badge.textContent = 'Current'
        badge.title = 'Current signing key'
        heading.append(badge)
      }
      line.append(values('Public key', entry.publicKey), values('ETH address', entry.key))
      if (held) {
        const verify = button('Verify passkey', () => this.perform(verify, async () => {
          status.textContent = 'Unlocked and verified ' + (await client.passkey(entry.key)).key
        }))
        actions.append(verify)
      }
      const edit = button('Edit', () => {
        error.textContent = status.textContent = ''
        heading.hidden = actions.hidden = true
        const form = document.createElement('form')
        form.className = 'edit'
        form.innerHTML = `<label>Key name<input type="text" name="label" required maxlength="64"></label>
          <label>Wallet ID<input type="text" name="wallet" maxlength="128"></label>
          <div class="actions"><button type="button" class="secondary">Cancel</button><button type="submit">Save</button></div>`
        const name = form.querySelector<HTMLInputElement>('[name=label]')!
        const wallet = form.querySelector<HTMLInputElement>('[name=wallet]')!
        const controls = form.querySelector('.actions')!
        const save = form.querySelector<HTMLButtonElement>('[type=submit]')!
        const cancel = () => {
          form.remove()
          heading.hidden = actions.hidden = false
          edit.focus()
        }
        form.querySelector('button')!.onclick = cancel
        form.onkeydown = e => { if (e.key === 'Escape' && !save.disabled) cancel() }
        name.value = entry.name
        wallet.value = entry.walletId
        if (root) {
          const hint = document.createElement('small')
          hint.textContent = 'The service root stays unchanged. Save this entry on your personal chain.'
          controls.before(hint)
          save.textContent = 'Save to personal chain'
        } else {
          const remove = button('Remove', () => this.perform(remove, () => client.edit({ action: 'remove', key: entry.key })))
          remove.className = 'remove'
          controls.prepend(remove)
        }
        form.onsubmit = event => {
          event.preventDefault()
          if (save.disabled) return
          lastDirectory = ''
          void this.perform(save, () => client.edit({ action: 'save', update: !root, entry: {
            name: name.value, walletId: wallet.value, key: entry.key, publicKey: entry.publicKey,
          } }))
        }
        actions.after(form)
        name.focus()
      })
      actions.append(edit)
      return line
    }
    let revision = 0
    let lastDirectory = ''
    const load = async () => {
      const ticket = ++revision
      try {
        const [identity, directory, selected, held] = await Promise.all([
          client.current(), client.list(), filter.selected(), client.local().catch(() => [] as string[]),
        ])
        if (ticket !== revision) return
        // Chain Access also refreshes on unrelated blocks. Keep in-progress edits intact.
        const signature = JSON.stringify([directory, selected, held])
        if (lastDirectory === signature && this.root.querySelector('.edit')) return
        lastDirectory = signature
        const { keys, groups, rootAvailable } = directory
        const group = groups.find(g => g.address === selected && g.members && !g.everyone)
        const focus = selected.startsWith('key:') ? selected.slice(4).toLowerCase() : ''
        const matches = (key: string) => !focus || key.toLowerCase() === focus
        const members = new Set((group?.members ?? groups.flatMap(g => g.members ?? [])).map(k => k.toLowerCase()))
        const visible = (key: string) => matches(key) && (!group || members.has(key.toLowerCase()))
        const memberships = (line: HTMLElement, key: string) => {
          const links = document.createElement('div')
          links.className = 'memberships'
          for (const g of groups) {
            if (!g.everyone && !g.members?.some(m => m.toLowerCase() === key.toLowerCase())) continue
            const link = button(g.name, () => manager.open(g.address))
            link.title = 'Open group ' + g.name
            links.append(link)
          }
          if (links.childElementCount) line.append(links)
          if (focus) line.setAttribute('aria-current', 'true')
        }
        this.el('#identity').textContent = '@' + identity.handle + ' · ' + identity.chain
        this.el('#rootNotice').hidden = rootAvailable
        this.el('#filter').hidden = !group && !focus
        this.el('#filter').textContent = group ? group.name + ' ×' : focus ? 'Show all keys ×' : ''
        const local = this.el('#local')
        local.replaceChildren()
        const body = this.el('tbody')
        body.replaceChildren()
        const saved = new Set(keys.map(k => k.key.toLowerCase()))
        for (const entry of keys)
          if (visible(entry.key)) memberships(render(entry, identity.address, held.includes(entry.key)), entry.key)
        const other = new Map([...held, ...groups.flatMap(g => g.members ?? [])].map(key => [key.toLowerCase(), key]))
        if (focus && !other.has(focus)) other.set(focus, selected.slice(4))
        for (const [id, key] of other) {
          if (saved.has(id) || !visible(key)) continue
          const member = document.createElement('article')
          member.className = 'entry'
          const browser = held.includes(key)
          const register = button('Register key', () => this.perform(register, async () => add(await client.passkey(key))))
          member.append(visualKey(key, undefined, 36), browser ? 'Browser key' : 'No saved entry',
            browser ? register : button('Add entry', () => add({ key, publicKey: '0x', name: '', walletId: '' })),
            values('ETH address', key))
          memberships(member, key)
          local.append(member)
        }
        this.el('#empty').hidden = !!(body.children.length || local.children.length)
        this.el('#empty').textContent = group ? 'No keys in this group.' : 'No key entries yet.'
      } catch (e) { error.textContent = String(e) }
    }
    editor(dialog, async () => {
      const value = field('material').value.trim()
      await client.edit({ action: 'save', update: false, entry: {
        key: value, publicKey: value.length === 132 ? value : '0x',
        name: field('label').value, walletId: field('wallet').value,
      } })
      if (!this.el('#filter').hidden) await filter.select('')
    })
    dialog.onclose = () => { if (!this.el('#browser').hidden) void load() }
    return { changed: () => filter.changed(), update: load }
  }
})
