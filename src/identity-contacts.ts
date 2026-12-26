import { contactPicker, pickerStyle } from './contact-picker'
import { linkStyle } from './key-link'
import { contactKeys } from './contact-keys'
import { contactFilter } from './contact-filter'
import { actions, editor } from './contact-editor'
import { addressBookPod, type ContactEdit, type ContactNetwork } from './pods'
import { type PodTarget, zeroAddress, Panel, style, mountNetwork, type NetworkData } from '../platform/views'

import { kinds, parseCard, webDID, type Card } from './contact-card'

const api = addressBookPod().interface
type Person = ContactNetwork['self']
function card(row: Person) {
  try { return parseCard(row.details) } catch { return {} }
}
function label(row: Person) {
  const { handle, nickname, profileURL } = card(row)
  const title = nickname ? row.name + ' (' + nickname + ')' : row.name
  return handle ? title + ' · @' + handle + (profileURL ? ' · ' + new URL(profileURL).host : '') : title
}

function graph({ self, contacts, links }: ContactNetwork): NetworkData {
  const entries = [self, ...contacts]
  const edges: NetworkData['edges'][number][] = links.map(({ a, b }) => ({ from: a, to: b, kind: 'association' }))
  for (const row of entries) {
    for (const child of row.children)
      edges.push({ from: row.entity, to: child, kind: row.kind === 1 ? 'membership' : 'association' })
  }
  return {
    rootId: self.entity, edges,
    nodes: entries.map(row => ({
      id: row.entity, name: label(row) + (row === self ? ' (you)' : ''), kind: kinds[row.kind]!,
      parentId: row === self ? null : row.parent === zeroAddress ? self.entity : row.parent,
      avatar: card(row).pictureURL || undefined,
    })),
  }
}

const fields = ['profileURL', 'pictureURL', 'didURL', 'handle', 'nickname', 'notes'] as const
function readFields(form: HTMLFormElement) {
  const data = new FormData(form)
  const value = (key: string) => String(data.get(key) ?? '').trim()
  const details: Card = {}
  for (const key of fields) if (value(key)) details[key] = value(key)
  if (value('extra')) {
    try { details.extra = JSON.parse(value('extra')) }
    catch { throw Error('Enter a valid JSON object in Additional details.') }
  }
  return { name: value('name'), kind: form.querySelector<HTMLSelectElement>('select[name=kind]')!.selectedIndex, details: JSON.stringify(details) }
}

customElements.define('mychain-address-book', class extends Panel {
  private network?: ReturnType<typeof mountNetwork>
  private filter?: ReturnType<typeof contactFilter>
  disconnectedCallback() {
    this.filter?.close()
    this.filter = undefined
    this.network?.close()
    this.network = undefined
    super.disconnectedCallback()
  }

  bind({ app, runtime, pod, appBar }: PodTarget) {
    const client = app.runtime(runtime).get(api, { pod })
    this.root.innerHTML = style + linkStyle + pickerStyle + editor
    const dialog = this.el<HTMLDialogElement>('dialog')
    const form = this.el<HTMLFormElement>('form')
    const signing = contactKeys({ app, runtime, pod }, this.el('#signing'), () => {
      if (!discard()) return false
      dialog.close()
      return true
    })
    const stage = this.el('#graph')
    const toolbar = document.createElement('div')
    const bar = toolbar.attachShadow({ mode: 'open' })
    bar.innerHTML = actions
    if (appBar) appBar.replaceChildren(toolbar)
    else this.el('main').prepend(toolbar)
    const action = (id: string) => bar.querySelector<HTMLElement>('#' + id)!
    const error = this.el('dialog [role=alert]')
    const message = this.el('#message')
    const name = this.el<HTMLInputElement>('[name=name]')
    const kind = this.el<HTMLSelectElement>('[name=kind]')
    const parents = this.el<HTMLSelectElement>('#parent')
    const related = this.el<HTMLSelectElement>('#related')
    const save = this.el<HTMLButtonElement>('#save')
    const edit = action('edit')
    const tabs = [...form.querySelectorAll<HTMLButtonElement>('nav button')]
    let rows: ContactNetwork
    let data: NetworkData
    let focus = ''
    let current: Person | undefined
    let selectedMembers: () => string[] = () => []
    let busy = false
    let dirty = false
    toolbar.inert = true

    let keysLoaded = false
    function section(id: string) {
      if (id === 'profile' && !keysLoaded) {
        keysLoaded = true
        void signing(current)
      }
      for (const tab of tabs) {
        const target = tab.getAttribute('aria-controls')!
        tab.setAttribute('aria-pressed', String(id === target))
        form.querySelector<HTMLElement>('#' + target)!.hidden = id !== target
        if (id === target) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    }
    for (const tab of tabs) tab.onclick = () => section(tab.getAttribute('aria-controls')!)
    const discard = () => !busy && (!dirty || confirm('Discard your unsaved changes?'))
    dialog.oncancel = event => { if (!discard()) event.preventDefault() }
    this.el('#close').onclick = () => { if (discard()) dialog.close() }
    this.el('#focus').onclick = () => {
      if (!discard()) return
      dialog.close()
      this.network?.focusGraph()
    }
    form.oninput = event => {
      if (event.target !== related) dirty = true
      error.textContent = ''
    }
    const select = (id: string) => {
      const person = rows.contacts.find(row => row.entity === id)
      focus = person?.entity ?? rows.self.entity
      edit.hidden = !person
      this.network?.render(data, focus)
      return person
    }
    const option = (row: Person) => new Option(label(row), row.entity)
    const open = (person?: Person, type = 0, parent: string = zeroAddress) => {
      if (busy) return
      keysLoaded = false
      current = person
      form.reset()
      error.textContent = message.textContent = ''
      dirty = false
      const creating = !person
      const info = person ? card(person) : {}
      const title = person?.name ?? (type === 1 ? 'New group' : 'New contact')
      this.el('#title').textContent = title
      name.value = person?.name ?? ''
      name.placeholder = creating ? 'Name, @username or profile URL' : 'Name'
      kind.selectedIndex = person?.kind ?? type
      const members = this.el('#members')
      const people = this.el('#people')
      people.replaceChildren()
      const updateKind = () => {
        this.el('#kind').textContent = kind.value
        members.hidden = !creating || kind.selectedIndex !== 1
        if (members.hidden || people.childElementCount) return
        const byId = new Map(rows.contacts.map(row => [row.entity, row]))
        const ancestors = new Set<string>()
        for (let id = parent; byId.has(id) && !ancestors.has(id); id = byId.get(id)!.parent) ancestors.add(id)
        selectedMembers = contactPicker(people, rows.contacts.filter(c => !ancestors.has(c.entity)), [],
          id => byId.get(byId.get(id)!.parent)?.name ?? '',
          ids => { this.el('#selected').textContent = ids.length + ' selected' })
      }
      kind.onchange = updateKind
      updateKind()
      const badge = this.el('#badge')
      badge.textContent = creating ? '+' : title.split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase()
      if (info.pictureURL) {
        const image = new Image()
        image.referrerPolicy = 'no-referrer'
        image.alt = ''
        image.onload = () => { if (current === person) badge.replaceChildren(image) }
        image.src = info.pictureURL
      }
      for (const key of fields) this.el<HTMLInputElement>('[name=' + key + ']').value = info[key] ?? ''
      this.el<HTMLTextAreaElement>('#extra').value = info.extra ? JSON.stringify(info.extra, null, 2) : ''
      this.el('#hint').hidden = !creating
      this.el('#identifier').textContent = person?.entity ?? ''
      for (const selector of ['#remove','#focus','#family','#identifier','[aria-controls=connections]'])
        this.el(selector).hidden = creating
      save.textContent = creating ? 'Create' : 'Save changes'
      const resources = this.el('#resources')
      resources.replaceChildren()
      for (const [title, href] of [['Profile', info.profileURL], ['Avatar', info.pictureURL], ['DID & public keys', info.didURL]] as const) {
        if (!href) continue
        const link = document.createElement('a')
        link.textContent = title + ' ↗'
        link.href = href
        link.target = '_blank'
        link.rel = 'noreferrer'
        resources.append(link)
      }
      if (info.didURL && webDID(info.didURL)) {
        const did = document.createElement('code')
        did.textContent = webDID(info.didURL)
        resources.append(did)
      }
      const others = rows.contacts.filter(row => row.entity !== person?.entity)
      const descendants = new Set(person ? [person.entity] : [])
      const children = new Map(rows.contacts.map(row => [row.entity, row.children]))
      for (const id of descendants) for (const child of children.get(id) ?? []) descendants.add(child)
      parents.replaceChildren(new Option('You', zeroAddress), ...others.filter(row => !descendants.has(row.entity)).map(option))
      parents.value = person?.parent ?? parent
      if (person) {
        this.el('#children').replaceChildren(...others.filter(row => row.parent === person.entity).map(row => {
          const button = document.createElement('button')
          button.type = 'button'
          button.className = 'secondary'
          button.textContent = label(row)
          button.onclick = () => { if (discard()) open(select(row.entity)) }
          return button
        }))
        if (!person.children.length) this.el('#children').textContent = 'No children yet.'
        this.el('#child').onclick = () => { if (discard()) open(undefined, 0, person.entity) }
        relationships(person)
      }
      section('overview')
      if (!dialog.open) dialog.showModal()
      if (creating) name.focus()
      else this.el('#close').focus()
    }
    const relationships = (person: Person) => {
      const connected = (id: string) => rows.links.some(({ a, b }) =>
        (a === person.entity && b === id) || (b === person.entity && a === id))
      const peers = rows.contacts.filter(row => row.entity !== person.entity &&
        ((row.parent !== person.entity && row.entity !== person.parent) || connected(row.entity)))
      this.el('#relationships').hidden = !peers.length
      this.el('#empty').hidden = !!peers.length
      const last = related.value
      related.replaceChildren(...peers.map(option))
      if (peers.some(row => row.entity === last)) related.value = last
      const relate = this.el('#relate')
      const sync = () => {
        const linked = connected(related.value)
        relate.textContent = linked ? 'Unlink contacts' : 'Link contacts'
        relate.onclick = () => void write({ action: linked ? 'disconnect' : 'connect', target: person.entity, other: related.value })
      }
      related.onchange = sync
      sync()
    }
    const write = async (change: ContactEdit) => {
      if (busy) return false
      busy = toolbar.inert = form.inert = stage.inert = this.el('#legacy').inert = true
      error.textContent = message.textContent = ''
      const text = save.textContent
      save.textContent = 'Saving…'
      try {
        const warning = await client.edit(change)
        if (warning) message.textContent = warning
        if (['add','update','remove'].includes(change.action)) dialog.close()
        return true
      } catch (e) {
        const alert = dialog.open ? error : message
        alert.textContent = e instanceof Error ? e.message : String(e)
        return false
      } finally {
        busy = toolbar.inert = form.inert = stage.inert = this.el('#legacy').inert = false
        save.textContent = text
      }
    }
    form.onsubmit = event => {
      event.preventDefault()
      const invalid = form.querySelector<HTMLInputElement>('input:invalid')
      if (invalid || !name.value.trim()) {
        const input = invalid ?? name
        section(input.closest('section')!.id)
        input.focus()
        error.textContent = invalid?.validationMessage || 'Enter a name.'
        return
      }
      try {
        void write({ action: current ? 'update' : 'add', target: current?.entity ?? '', other: parents.value, fields: readFields(form),
          members: !current && kind.selectedIndex === 1 ? selectedMembers() : [] })
      } catch (e) {
        section('details')
        error.textContent = e instanceof Error ? e.message : String(e)
      }
    }
    this.el('#remove').onclick = () => {
      if (!current) return
      if (current.children.length) {
        section('hierarchy')
        error.textContent = 'Move the children before deleting this contact.'
        return
      }
      if (confirm('Delete ' + label(current) + ' and their links from your contacts?'))
        void write({ action: 'remove', target: current.entity, other: zeroAddress })
    }
    action('group').onclick = () => open(undefined, 1)
    action('add').onclick = () => open()
    edit.onclick = () => open(select(focus))
    this.network = mountNetwork(stage, (id, browse) => {
      const person = select(id)
      if (person && !browse) open(person)
    })
    this.filter = contactFilter(stage.shadowRoot!, handle => client.lookup(handle), name =>
      write({ action: 'add', target: '', other: zeroAddress, fields: { name, kind: 0, details: '{}' } }))
    return { changed: () => client.changed(), update: async () => {
      const next = await client.list()
      if (!stage.isConnected) return
      const added = rows && next.contacts.find(row => !rows.contacts.some(old => old.entity === row.entity))
      rows = next
      data = graph(rows)
      this.filter?.update(data.nodes.map(node => node.name))
      const count = rows.contacts.length
      const groups = rows.contacts.filter(row => row.kind === 1).length
      action('count').textContent = count + (count === 1 ? ' contact' : ' contacts') + ' · ' + groups + (groups === 1 ? ' group' : ' groups')
      toolbar.inert = busy
      select(added?.entity ?? focus)
      if (dialog.open && current) relationships(current)
      this.el('#legacy').hidden = !rows.legacy.length
      this.el('#legacy div').replaceChildren(...rows.legacy.map(name => {
        const row = document.createElement('article')
        row.textContent = name
        const remove = document.createElement('button')
        remove.className = 'secondary'
        remove.textContent = 'Remove'
        remove.onclick = () => { if (confirm('Remove ' + name + '?')) void write({action:'removeLegacy', target:name, other:zeroAddress}) }
        row.append(remove)
        return row
      }))
    } }
  }
})
