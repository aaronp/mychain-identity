import { addressBookPod, type ContactEdit, type ContactNetwork } from './pods'
import { type PodTarget, zeroAddress, Panel, style, mountNetwork, type NetworkData } from '../platform/views'

const api = addressBookPod().interface
type Person = ContactNetwork['self']
const label = (row: Person) => '@' + row.handle
const parent = (row: Person, self: Person) => row.parent === zeroAddress ? self.entity : row.parent

function graph({ self, contacts, links }: ContactNetwork, photos: Map<string, string>): NetworkData {
  const edges = new Map<string, NetworkData['edges'][number]>()
  function connect(from: string, to: string) {
    edges.set([from, to].sort().join('/'), { from, to, kind: 'association' })
  }
  for (const row of contacts) connect(parent(row, self), row.entity)
  for (const { a, b } of links) connect(a, b)
  return {
    rootId: self.entity, edges: [...edges.values()],
    nodes: [self, ...contacts].map(row => ({
      id: row.entity, name: label(row) + (row === self ? ' (you)' : ''), kind: 'person',
      parentId: row === self ? null : parent(row, self), avatar: photos.get(row.entity),
    })),
  }
}

customElements.define('mychain-address-book', class extends Panel {
  private network?: ReturnType<typeof mountNetwork>
  disconnectedCallback() {
    this.network?.close()
    this.network = undefined
    super.disconnectedCallback()
  }

  bind({ app, runtime, pod }: PodTarget) {
    const client = app.runtime(runtime).get(api, { pod })
    this.root.innerHTML = style + `<style>
      main{max-width:1220px;margin:auto;padding:clamp(12px,2vw,26px)}
      header,form,#person,.actions,#resources,article{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
      header,article{justify-content:space-between}h1{font-size:28px;margin:0}
      button{background:#096454}button.secondary{color:inherit}button.remove{color:#ad3524}
      form{margin:12px 0}input{flex:1 1 140px;min-width:0}select{min-width:0;max-width:200px}
      #graph{height:clamp(515px,72dvh,760px);border:1px solid #8995aa44;border-radius:14px;overflow:hidden}
      #person{margin-top:12px}#person div{min-width:0}#person strong{font-size:18px}
      #person img{border-radius:50%;object-fit:cover}#resources{margin:6px 0}
      a{color:inherit;text-underline-offset:3px;font-weight:550}
      .actions{margin:8px 0}.actions label{margin:0}#legacy{margin-top:20px}
      @container(max-width:460px){
        form{display:grid;grid-template-columns:minmax(0,1fr) auto}
        input{grid-column:1/-1;width:100%}form select{width:100%;max-width:none}
      }
      #empty{padding:32px 16px;text-align:center;border:1px dashed #8995aa77;border-radius:14px}
    </style><main>
      <header><h1>Contacts</h1><small id="count"></small></header>
      <form><input aria-label="Username" placeholder="@username" required maxlength="33" autocapitalize="none" autocomplete="off">
        <select aria-label="Add under"></select><button>Add contact</button></form>
      <p>Use a username on this host. Relationships are saved on your chain and visible to its readers.</p>
      <p role="alert"></p><p id="empty">Loading contacts…</p>
      <div id="graph" hidden></div>
      <div id="selected" hidden>
        <div id="person"><img alt="" width="48" height="48" hidden><div><strong></strong><code></code></div></div>
        <div id="resources" aria-live="polite"></div>
        <div id="manage">
          <div class="actions"><label>Parent <select id="parent"></select></label><button id="move">Move</button>
            <button id="remove" class="secondary remove">Remove</button></div>
          <div class="actions" id="relationships"><select aria-label="Related contact"></select><button id="relate" class="secondary"></button></div>
        </div>
      </div>
      <section id="legacy" hidden><h2>Earlier contacts</h2><p>These names have no verified Entity. Add a username above to include someone in your network.</p><div></div></section>
    </main>`
    const form = this.el<HTMLFormElement>('form')
    const input = this.el<HTMLInputElement>('input')
    const under = this.el<HTMLSelectElement>('form select')
    const error = this.el('[role=alert]')
    const stage = this.el('#graph')
    const photos = new Map<string, string>()
    let rows: ContactNetwork
    let focus = ''
    let busy = false
    let selection = 0
    const edit = async (action: ContactEdit['action'], target: string, other: string = zeroAddress) => {
      if (busy) return
      busy = true
      error.textContent = ''
      form.inert = this.el('#manage').inert = this.el('#legacy').inert = true
      try {
        await client.edit({ action, target, other })
        if (action === 'add') input.value = ''
      } catch (e) { error.textContent = e instanceof Error ? e.message : String(e) }
      finally { busy = form.inert = this.el('#manage').inert = this.el('#legacy').inert = false }
    }
    form.onsubmit = event => { event.preventDefault(); void edit('add', input.value, under.value) }
    const render = () => this.network?.render(graph(rows, photos), focus)
    const show = (id: string) => {
      error.textContent = ''
      const { self, contacts, links } = rows
      const person = contacts.find(row => row.entity === id) ?? self
      focus = person.entity
      render()
      const version = ++selection
      this.el('#person strong').textContent = label(person)
      this.el('code').textContent = focus
      const image = this.el<HTMLImageElement>('img')
      image.hidden = true
      const resources = this.el('#resources')
      resources.textContent = 'Checking public links…'
      void client.resources({ handle: person.handle, entity: focus }).then(({ avatar, did }) => {
        if (version !== selection || !stage.isConnected) return
        resources.textContent = avatar || did ? '' : 'No public avatar or signing key.'
        for (const [title, href] of [['Avatar', avatar], ['DID & public keys', did]] as const) {
          if (!href) continue
          const link = document.createElement('a')
          link.textContent = title + ' ↗'
          link.href = href
          link.target = '_blank'
          link.rel = 'noreferrer'
          resources.append(link)
        }
        if (avatar) {
          image.referrerPolicy = 'no-referrer'
          image.src = avatar
          image.hidden = false
          photos.set(person.entity, avatar)
        } else photos.delete(person.entity)
        render()
      }).catch(() => { if (version === selection) resources.textContent = 'Directory links unavailable.' })
      this.el('#manage').hidden = person === self
      if (person === self) return
      const others = contacts.filter(row => row !== person)
      const parents = this.el<HTMLSelectElement>('#parent')
      const descendants = new Set([focus])
      let size = 0
      while (size !== descendants.size) {
        size = descendants.size
        for (const row of others) if (descendants.has(row.parent)) descendants.add(row.entity)
      }
      parents.replaceChildren(new Option('You', zeroAddress), ...others.filter(row => !descendants.has(row.entity)).map(option))
      parents.value = person.parent
      this.el('#move').onclick = () => void edit('move', person.entity, parents.value)
      this.el('#remove').onclick = () => {
        if (others.some(row => row.parent === person.entity)) {
          error.textContent = 'Move this person’s children before removing them.'
          return
        }
        if (confirm('Remove ' + label(person) + ' and their links from your contacts?')) void edit('remove', person.entity)
      }
      const related = this.el<HTMLSelectElement>('#relationships select')
      const relate = this.el<HTMLButtonElement>('#relate')
      const connected = (id: string) => links.some(({ a, b }) =>
        (a === person.entity && b === id) || (b === person.entity && a === id))
      const peers = others.filter(row =>
        (row.parent !== person.entity && row.entity !== person.parent) || connected(row.entity))
      this.el('#relationships').hidden = !peers.length
      related.replaceChildren(...peers.map(option))
      const sync = () => {
        const linked = connected(related.value)
        relate.textContent = linked ? 'Unlink contacts' : 'Link contacts'
        relate.onclick = () => void edit(linked ? 'disconnect' : 'connect', person.entity, related.value)
      }
      related.onchange = sync
      sync()
    }
    const option = (row: Person) => new Option(label(row), row.entity)
    this.network = mountNetwork(stage, show)
    form.inert = true
    return { changed: () => client.changed(), update: async () => {
      const next = await client.list()
      if (!stage.isConnected) return
      const added = rows && next.contacts.find(row => !rows.contacts.some(old => old.entity === row.entity))
      rows = next
      const count = rows.contacts.length
      this.el('#count').textContent = count + (count === 1 ? ' contact' : ' contacts')
      under.replaceChildren(new Option('Under you', zeroAddress), ...rows.contacts.map(option))
      form.inert = busy
      this.el('#empty').textContent = count ? '' : 'Your address book is empty. Add your first contact above.'
      this.el('#empty').hidden = !!count
      stage.hidden = this.el('#selected').hidden = !count
      if (count) show(added?.entity ?? focus)
      else { selection++; focus = '' }
      this.el('#legacy').hidden = !rows.legacy.length
      this.el('#legacy div').replaceChildren(...rows.legacy.map(name => {
        const row = document.createElement('article')
        row.textContent = name
        const remove = document.createElement('button')
        remove.className = 'secondary remove'
        remove.textContent = 'Remove'
        remove.onclick = () => { if (confirm('Remove ' + name + '?')) void edit('removeLegacy', name) }
        row.append(remove)
        return row
      }))
    } }
  }
})
