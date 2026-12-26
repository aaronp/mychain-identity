import { publicationControls, publicationDialog } from './group-publication'
import { Panel, style, type PodTarget } from '../platform/views'
import { keyLink, linkStyle, visualKey } from './key-link'
import { keyFilterPod, groupManagerPod, identityKeyPod, addressBookPod, type KeyDirectory, type KeyEntry } from './pods'
import { groupDetails } from './group-info'
import { contactPicker, pickerStyle } from './contact-picker'
import { parseCard } from './contact-card'

const api = identityKeyPod().interface
export function button(label: string, click: () => void) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'secondary'
  b.textContent = label
  b.onclick = click
  return b
}
function row(body: HTMLElement, ...values: (string | HTMLElement)[]) {
  const tr = document.createElement('tr')
  for (const value of values) tr.insertCell().append(value)
  body.append(tr)
  return tr
}
export const keyStyle = `<style>
  :host{--accent:#096454;height:100%;overflow:auto}
  main{max-width:960px;margin:auto;padding:clamp(16px,4vw,38px)}
  section{margin:18px 0;padding:clamp(12px,3vw,22px);background:Canvas;box-shadow:0 2px 4px #142c4508}
  tr:hover{background:#09645406}th,td{padding:12px 6px}td:first-child{font-weight:600}
  td code,td details{font-weight:400}td details{margin-top:6px}
  [role=status]:not(:empty){padding:10px 12px;background:#09645412;border-radius:10px;margin:12px 0 0}
  button:hover{filter:brightness(.94)}button.secondary:hover{background:#8995aa38}
  @container(max-width:550px){
    table,tbody,tr,td{display:block}thead{display:none}
    td{padding:3px;border:0}tr{padding:10px 0;border-top:1px solid #8995aa44}
    td:first-child{font-size:16px;font-weight:650}
  }
  header,footer,.choice{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  header{justify-content:space-between;margin-bottom:10px}header h1,header h2{margin:0}
  h1{font-size:32px}th{text-transform:uppercase;letter-spacing:.05em;font-size:11px}
  dialog{color:CanvasText;background:Canvas;border:1px solid #8995aa55;border-radius:16px;padding:20px;width:min(94vw,540px);overflow-wrap:anywhere}
  dialog::backdrop{background:#10182866}footer{justify-content:flex-end;margin-top:18px}
  [role=alert]{margin:8px 0}button{overflow-wrap:anywhere}
  td code,td small{display:block}td code{margin:4px 0}
  input[type=search]{width:100%;margin-top:6px}
  .choices{max-height:32vh;overflow:auto}.choice{padding:9px 0;border-bottom:1px solid #8995aa44;margin:0}
  .choice span{flex:1;min-width:0}.choice button{font-size:12px;padding:6px 10px}
  .candidate details{margin:3px 0 8px 26px;font-size:12px}
  .candidate .choice{border-bottom:0;padding-bottom:2px}
  .candidate{border-bottom:1px solid #8995aa44}
  .choice code{display:block}.choice:has(:checked){background:#09645412}
  .chips{display:flex;flex-wrap:wrap;gap:5px}.chips button{font-weight:500}
  [aria-pressed=true]{background:var(--accent);color:white}
</style>`

export function editor(dialog: HTMLDialogElement, submit: () => Promise<void>, refresh?: () => Promise<void>) {
  const form = dialog.querySelector('form')!
  const save = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  const cancel = form.querySelector<HTMLButtonElement>('button[type=button]')!
  cancel.onclick = () => dialog.close()
  dialog.oncancel = e => { if (save.disabled) e.preventDefault() }
  form.onsubmit = async event => {
    event.preventDefault()
    if (save.disabled) return
    save.disabled = cancel.disabled = true
    const error = form.querySelector('[role=alert]')!
    error.textContent = ''
    try { await submit(); dialog.close() }
    catch (e) { error.textContent = String(e) }
    finally { save.disabled = cancel.disabled = false; await refresh?.() }
  }
}

customElements.define('identity-directory', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const host = app.runtime(runtime)
    const changes = host.get(groupManagerPod().interface, { pod })

    const client = host.get(api, { pod: 'keys' })
    const filterKeys = host.get(keyFilterPod().interface, { pod: 'keyFilter' })
    const contacts = host.get(addressBookPod().interface, { pod: 'contacts' })
    this.root.innerHTML = style + keyStyle + linkStyle + pickerStyle + `<style>
      summary{font-weight:650;cursor:pointer}
      summary small{font-size:12px;opacity:.78}
      td details{overflow-wrap:anywhere}td details div{font-size:12px;margin-top:6px}
      .chips{margin:3px 0}
      .chips button{font-size:13px;padding:6px 10px}
    </style><main>
      <h1>Groups</h1>
      <p role="alert"></p>
      <section>
      <header><h2>Key groups</h2><button id="add">Add group</button></header>
      <p>Creating a group grants no access. Expand a group to see who manages it.</p>

      <table><thead><tr><th>Group</th><th>Members</th><th>Profile</th><th></th></tr></thead><tbody id="groups"></tbody></table>
      <small id="noKeys" hidden>No key groups yet.</small></section>
      <section><header><h2>Contact lists</h2><button id="newSet">Add contact list</button></header>
        <p>Private to this chain. Contact lists grant no access.</p>
        <table><thead><tr><th>Group</th><th>Contacts</th><th>Assigned keys</th><th></th></tr></thead><tbody id="sets"></tbody></table>
        <small id="noSets" hidden>No contact lists yet.</small>
      </section>
      ${publicationDialog}
      <dialog id="entities" aria-labelledby="setTitle"><form>
        <h2 id="setTitle"></h2>
        <label>Contact list name<input type="text" required maxlength="40"></label>
        <div id="people"></div>
        <h3>Assigned addresses</h3><p>These follow your local contact assignments. Remote key changes won’t update this set.</p><div class="chips"></div>
        <small id="preview"></small><p role="alert"></p>
        <footer><button type="button" class="secondary">Cancel</button><button type="submit">Save group</button></footer>
      </form></dialog>
      <dialog id="explicit" aria-labelledby="title"><form>
        <h2 id="title"></h2>
        <label>Group name<input type="text" required maxlength="40" pattern="[a-z0-9][a-z0-9\\-]*" placeholder="reviewers"></label>
        <p>Choose published contact keys or saved keys. Changes to a contact’s keys won’t update this group.</p>
        <label>Find contacts or keys<input type="search" placeholder="Name, @handle or address"></label>
        <div class="choices"></div>
        <label>Other address or public key<input type="text" id="manual" placeholder="0x…" autocomplete="off"></label>
        <small id="count"></small><p role="alert"></p>
        <footer><button type="button" class="secondary">Cancel</button><button type="submit">Create group</button></footer>
      </form></dialog></main>`
    const profile = publicationControls(this.root, { app, runtime, pod })
    const dialog = this.el<HTMLDialogElement>('#explicit')
    const search = this.el<HTMLInputElement>('#explicit input[type=search]')
    const name = this.el<HTMLInputElement>('#explicit input[required]')
    const manual = this.el<HTMLInputElement>('#manual')
    const error = this.el('[role=alert]')
    type Group = KeyDirectory['groups'][number]
    let target: Group | undefined
    let directory: KeyDirectory = { rootAvailable: false, keys: [], groups: [] }
    let revision = 0
    let generation = 0
    const open = async (group?: Group) => {
      const ticket = ++generation
      target = group
      name.value = group?.name ?? ''
      name.disabled = !!group
      search.value = manual.value = ''
      this.el('#title').textContent = group ? 'Add to ' + group.name : 'Add group'
      this.el('#explicit button[type=submit]').textContent = group ? 'Add member' : 'Create group'
      this.el('#explicit [role=alert]').textContent = ''
      const choices = this.el('#explicit .choices')
      choices.replaceChildren()
      const filter = () => {
        const query = search.value.trim().toLowerCase()
        for (const child of Array.from(choices.children) as HTMLElement[])
          child.hidden = !child.textContent?.toLowerCase().includes(query)
        this.el('#count').textContent = choices.querySelectorAll(':checked').length + ' selected'
          + (choices.querySelector(':scope > :not([hidden])') ? '' : ' · No matches')
      }
      search.oninput = filter
      choices.onchange = filter
      const option = (key: KeyEntry) => {
        const label = document.createElement('label')
        label.className = 'choice'
        const input = document.createElement('input')
        input.type = group ? 'radio' : 'checkbox'
        input.name = 'member'
        input.value = key.key
        input.disabled = !!group?.members?.includes(key.key)
        const title = document.createElement('span')
        title.textContent = key.name + ' ' + key.walletId + (input.disabled ? ' · Already added' : '')
        const code = document.createElement('code')
        code.textContent = key.key
        title.append(code)
        label.append(input, visualKey(key.key, key.publicKey), title)
        const item = document.createElement('div')
        item.className = 'candidate'
        item.append(label)
        if (key.publicKey !== '0x') {
          const details = document.createElement('details')
          const summary = document.createElement('summary')
          summary.textContent = 'Public key'
          const material = document.createElement('code')
          material.textContent = key.publicKey
          details.append(summary, material)
          item.append(details)
        }
        choices.append(item)
      }
      for (const entry of directory.keys) option(entry)
      filter()
      dialog.showModal()
      try {
        const [network, local] = await Promise.all([contacts.list(), client.associations()])
        if (ticket !== generation) return
        for (const contact of network.contacts) {
          const card = parseCard(contact.details)
          const item = document.createElement('div')
          item.className = 'choice'
          const title = document.createElement('span')
          title.textContent = [contact.name, card.nickname, card.handle && '@' + card.handle, card.profileURL && new URL(card.profileURL).host].filter(Boolean).join(' · ')
          item.append(title)
          const assigned = local.bindings.find(b => b.entity === contact.entity)?.keys ?? []
          for (const key of assigned) option({ key, publicKey: '0x', name: title.textContent, walletId: 'Local' })
          if (assigned.length && !card.handle) continue
          if (card.handle) {
            const resolve = button('Find keys', async () => {
              resolve.disabled = true
              try {
                const keys = await client.resolve(contact.entity)
                if (ticket !== generation) return
                if (!keys.length) throw Error('No published keys')
                this.el('#explicit [role=alert]').textContent = ''
                for (const key of keys) option({ ...key, name: contact.name + ' ' + (card.nickname || '') })
                item.remove()
                filter()
              } catch (e) {
                resolve.textContent = String(e).includes('404') ? 'No published keys' : 'Retry'
                resolve.title = String(e)
                resolve.disabled = false
                this.el('#explicit [role=alert]').textContent = 'No verified published keys available for ' + contact.name + '.'
              }
            })
            item.append(resolve)
          } else item.append('No directory handle')
          choices.append(item)
        }
        filter()
      } catch (e) { this.el('#explicit [role=alert]').textContent = String(e) }
    }
    this.el('#add').onclick = () => open()
    const load = async () => {
      const ticket = ++revision
      error.textContent = ''
      const [data, network, associations, selectedGroup] = await Promise.all([client.list(), contacts.list(), client.associations(), changes.selected()])
      const published = await client.published([
        ...data.groups.filter(g => g.kind === 'explicit').map(g => ({ kind: 'explicit' as const, name: g.name })),
      ])
      if (ticket !== revision) return
      directory = data
      const body = this.el('#groups')
      body.replaceChildren()
      this.el('#noKeys').hidden = !!data.groups.length
      this.el('#noSets').hidden = !!associations.sets.length
      const link = (key: string) => keyLink(data.keys, key, address => filterKeys.open(address))
      const sets = this.el('#sets')
      sets.replaceChildren()
      const assigned = new Map(associations.bindings.map(b => [b.entity, b.keys]))
      const renderKeys = (container: HTMLElement, members: string[]) => {
        container.replaceChildren()
        for (const key of members) container.append(link(key))
        if (!container.childElementCount) container.append('No assigned keys')
      }
      const setDialog = this.el<HTMLDialogElement>('#entities')
      const groupName = this.el<HTMLInputElement>('#entities input[type=text]')
      const editSet = (existing?: typeof associations.sets[number]) => {
        this.el('#setTitle').textContent = existing ? 'Edit contact list' : 'Add contact list'
        this.el('#entities [role=alert]').textContent = ''
        groupName.value = existing?.name ?? ''
        groupName.disabled = !!existing
        const selected = contactPicker(this.el('#people'), network.contacts, existing?.entities ?? [],
          id => (assigned.get(id)?.length || 0) + ' keys', ids => {
            // Only an unsaved selection needs a local preview.
            const draft = [...new Set(ids.flatMap(id => assigned.get(id) ?? []))]
            renderKeys(this.el('#entities .chips'), draft)
            const missing = ids.filter(id => !assigned.get(id)?.length).length
            this.el('#preview').textContent = ids.length + ' selected · ' + draft.length + ' distinct keys' +
              (missing ? ' · ' + missing + ' without keys' : '')
          })
        editor(setDialog, async () => {
          const entities = selected()
          if (!entities.length || entities.length > 32 || !groupName.value.trim()) throw Error('Enter a name and select 1–32 contacts.')
          await client.edit({ action: 'entities', name: groupName.value.trim(), entities, create: !existing })
        }, load)
        setDialog.showModal()
      }
      this.el('#newSet').onclick = () => editSet()
      for (const set of associations.sets) {
        const keys = document.createElement('div')
        keys.className = 'chips'
        renderKeys(keys, set.members)
        const actions = document.createElement('div')
        actions.className = 'chips'
        actions.append(button('Edit', () => editSet(set)))
        actions.append(button('Delete', async () => {
          try { await client.edit({ action: 'deleteGroup', name: set.name }); await load() }
          catch (e) { error.textContent = String(e) }
        }))
        row(sets, set.name, set.entities.map(id => network.contacts.find(c => c.entity === id)?.name ?? 'Removed contact').join(', '), keys,
          actions)
      }
      for (const g of data.groups) {
        const title = groupDetails(g.name, g.address, g.origin)
        const showGroup = (tr: HTMLElement) => {
          if (selectedGroup.toLowerCase() !== g.address.toLowerCase()) return
          tr.dataset.selected = ''
          title.open = true
          requestAnimationFrame(() => tr.scrollIntoView({ block: 'nearest' }))
        }
        const chips = document.createElement('div')
        chips.className = 'chips'
        if (g.kind !== 'explicit' || !g.members || g.everyone) {
          if (g.everyone) chips.append('Everyone')
          else if (!g.members) chips.append('Member list unavailable')
          else renderKeys(chips, g.members)
          showGroup(row(body, title, chips, '—', g.kind === 'admins' ? 'Manage in My chains' : 'Chain Access'))
          continue
        }
        for (const key of g.members) {
          const entry = document.createElement('div')
          entry.className = 'chips'
          entry.append(link(key))
          if (g.managedByAdmins && g.members.length > 1) {
            const remove = button('×', async () => {
              try { await client.edit({ action: 'member', name: g.name, address: g.address, key, remove: true }); await load() }
              catch (e) { error.textContent = String(e) }
            })
            remove.setAttribute('aria-label', 'Remove ' + key)
            entry.append(remove)
          }
          chips.append(entry)
        }
        const url = published.find(p => p.kind === 'explicit' && p.name === g.name)?.url
        showGroup(row(body, title, chips, profile({ kind: 'explicit', name: g.name }, url),
          g.managedByAdmins ? button('Add member', () => open(g)) : 'Managed elsewhere'))
      }
    }
    editor(dialog, async () => {
      const members = Array.from(dialog.querySelectorAll<HTMLInputElement>('input:checked'), input => input.value)
      if (manual.value.trim()) members.push(manual.value.trim())
      if (!members.length || (target && members.length !== 1)) throw Error(target ? 'Select one member.' : 'Choose at least one member.')
      if (target) await client.edit({ action: 'member', name: target.name, address: target.address, key: members[0]!, remove: false })
      else await client.edit({ action: 'create', name: name.value, members })
    }, load)
    return { changed: () => changes.changed(), update: async () => {
      try { await load() } catch (e) { error.textContent = String(e) }
    } }
  }
})
