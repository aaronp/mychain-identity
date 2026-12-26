import './key-entries'
import 'visual-icons/elements'
import './chains-view'
import './explorer-view'
import './identity-contacts'
import { AvatarInput, avatarSource, type PodTarget, tablePod, tablePanel, Panel, style } from '../platform/views'
import { groupChoice, groupStyle } from './group-info'
import { button, keyStyle } from './key-views'
import { keyLink, linkStyle } from './key-link'
import { groupManagerPod, identityKeyPod, keyFilterPod, personalProfilePod } from './pods'

customElements.define('identity-permissions', tablePanel('Permissions', 'Chain Access',
  'Select a group to see which keys can read, write or deploy on your chain.'))
// Keep permission filtering on the table pod's block snapshot. Key entries only supply labels and icons.
customElements.define('identity-groups', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const host = app.runtime(runtime)
    const groups = host.get(tablePod('Groups').interface, { pod })
    const directory = host.get(identityKeyPod().interface, { pod: 'keys' })
    const keys = host.get(keyFilterPod().interface, { pod: 'keyFilter' })
    const manager = host.get(groupManagerPod().interface, { pod: 'keyGroups' })
    this.root.innerHTML = style + keyStyle + linkStyle + groupStyle + `<style>
      main{padding:16px}article{border-top:1px solid #8995aa44;padding:12px 0}
      button{font-size:13px;padding:6px 10px}header{flex-wrap:nowrap}
    </style><main><header><h2>Key groups</h2><button class="secondary" hidden>Clear selection ×</button></header>
      <p role="status"></p><div id="groups"></div></main>`
    const clear = this.el('button')
    clear.onclick = () => groups.select('')
    let revision = 0
    return { changed: () => groups.changed(), update: async () => {
      const ticket = ++revision
      const state = await groups.status()
      const { keys: entries } = await directory.list().catch(() => ({ keys: [] }))
      if (ticket !== revision) return
      clear.hidden = !state.filter
      this.el('[role=status]').textContent = state.error || (state.busy ? 'Loading…' :
        !state.table.rows.length ? 'No matching groups.' : '')
      const body = this.el('#groups')
      body.replaceChildren()
      for (const [names, members, kind] of state.table.rows) {
        const group = names?.find(n => n.ref?.startsWith('group:'))
        const ref = group?.ref
        if (!ref || !group) continue
        const row = document.createElement('article')
        const header = document.createElement('header')
        const active = state.filter === ref
        const count = members?.filter(m => m.ref?.startsWith('key:')).length
        const select = groupChoice(group.text, kind?.[0]?.text ?? '', count || undefined, active,
          () => groups.select(active ? '' : ref))
        select.title = 'Filter permissions'
        header.append(select, button('Manage', () => manager.open(ref.slice(6))))
        const chips = document.createElement('div')
        chips.className = 'chips'
        for (const member of members ?? []) chips.append(member.ref?.startsWith('key:')
          ? keyLink(entries, member.text, key => keys.open(key)) : member.text)
        row.append(header, chips)
        body.append(row)
      }
    } }
  }
})

// AvatarInput commits every completed upload, capture, URL or removal through value.
// Loading a saved photo must never start another write.
class ProfilePhoto extends AvatarInput {
  loadSaved(value: string) { super.value = value }
  override get value() { return super.value }
  override set value(value: string) {
    super.value = value
    this.dispatchEvent(new Event('change'))
  }
}
customElements.define('identity-profile-photo', ProfilePhoto)

const selfApi = personalProfilePod().interface
customElements.define('identity-profile', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const client = app.runtime(runtime).get(selfApi, { pod })
    this.root.innerHTML = style + `<style>
      :host{--accent:#096454;--line:#8995aa44;--soft:light-dark(#f6f8fc,#ffffff09);height:100%;overflow:auto}
      main{padding:16px;max-width:792px}
      form{background:Canvas;border:1px solid var(--line);border-radius:14px;overflow:hidden;box-shadow:0 2px 4px #1027440d}
      header,.person,.key,.buttons,#links{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      header{justify-content:space-between;background:var(--soft);padding:12px 16px;border-bottom:1px solid var(--line)}
      h1{font-size:16px;letter-spacing:-.02em;margin:0}
      .buttons{gap:8px}button,select{border-radius:8px;font-size:13px;padding:8px 12px}
      .secondary,select{background:Canvas;color:CanvasText;border:1px solid var(--line);font-weight:600}
      .secondary:hover,select:hover{background:var(--soft)}
      #visibility{cursor:pointer;padding:6px 10px;border-radius:24px}
      #visibility.public{background:light-dark(#def5ed,#123e34);color:light-dark(#096454,#a6efd9);border-color:#389e7d44}
      .body{padding:18px;display:grid;gap:16px}
      .person{gap:14px}.person>div{min-width:0;flex:1}
      .person strong{font-size:21px;letter-spacing:-.03em;display:block}
      #handle{font-size:14px;color:light-dark(#43615c,#adcfc8)}
      #portrait,visual-circle{border-radius:50%;border:2px solid var(--line);width:62px;height:62px;object-fit:cover;display:flex;overflow:hidden}
      #edit-photo{position:relative;padding:0;border:0;border-radius:50%;background:transparent;color:CanvasText}
      #edit-photo > svg{position:absolute;bottom:0;right:0;padding:5px;border-radius:50%;background:var(--accent);color:white;border:2px solid Canvas;opacity:0}
      #edit-photo:is(:hover,:focus-visible,[aria-expanded=true]) > svg{opacity:1}
      @media(hover:none),(pointer:coarse){#edit-photo > svg{opacity:1}}
      #photo{padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}
      .key{padding:12px;background:var(--soft);border:1px solid var(--line);border-radius:9px}
      visual-key{display:flex}.key div{min-width:0;flex:1}
      small{font-size:11px;text-transform:uppercase;letter-spacing:.065em;font-weight:650}
      code{font-size:13px;margin-top:3px}
      label,details{font-weight:600;margin:0}details>*:not(summary){font-weight:400;margin-top:12px}
      input[type=text]{font-weight:400;border-radius:8px}
      #sharing{border:1px solid var(--line);border-radius:10px;padding:10px 14px}
      #sharing label{display:inline-flex;align-items:center;gap:6px;margin:4px 12px 4px 0;font-size:14px}
      #sharing input{width:auto;margin:0;accent-color:var(--accent)}
      #explain,#status,[role=alert]{margin:0;font-size:13px}#status:empty,#links:empty{display:none}
      #status,a,summary{color:light-dark(#096454,#96ead2)}summary{font-size:13px}
      #share{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px}
      #share input{margin:0;min-width:0;font:12px monospace;background:var(--soft)}
      #links{grid-column:1/-1;font-size:13px}#links:has(a[hidden]+a[hidden]){display:none}
      @container(max-width:440px){header,.body{padding:12px}.buttons{width:100%;justify-content:space-between}#share{grid-template-columns:1fr}.person strong{font-size:18px}}
    </style><main><p id="loading">Loading profile…</p>
      <form hidden>
        <header><h1>My profile</h1><div class="buttons">
          <select id="visibility" aria-label="Profile visibility" aria-describedby="explain">
            <option value="public">Public</option><option value="private">Private</option><option value="custom">Custom</option>
          </select>
          <button type="submit">Save profile</button>
        </div></header>
        <div class="body">
          <div class="person">
            <button id="edit-photo" type="button" aria-label="Change photo" title="Change photo" aria-controls="photo" aria-expanded="false">
              <visual-circle size="58" aria-hidden="true"></visual-circle>
              <img id="portrait" alt="" referrerpolicy="no-referrer" hidden>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>
              </svg>
            </button>
            <div><strong id="name"></strong><span id="handle"></span></div>
          </div>
          <div id="photo" hidden></div>
          <label>Display name<input id="display-name" type="text" required maxlength="64" autocomplete="off"></label>
          <div class="key"><visual-key size="36" aria-hidden="true"></visual-key>
            <div><small>Current public key</small><code id="key"></code></div>
            <button type="button" class="secondary" id="copy-key">Copy key</button>
          </div>
          <details><summary>Wallet address</summary><code id="address"></code></details>
          <fieldset id="sharing" hidden><legend>Public fields</legend>
            <label><input type="checkbox" id="showName"> Share display name</label>
            <label><input type="checkbox" id="showPhoto"> Profile photo</label>
            <label><input type="checkbox" id="showKey"> Current signing key</label>
          </fieldset>
          <p id="explain"></p>
          <div id="share" hidden>
            <input aria-label="Public profile URL" type="text" readonly>
            <button type="button" id="copyProfile" class="secondary">Copy profile URL</button>
            <div id="links"><a id="avatar" target="_blank" rel="noreferrer">Public avatar ↗</a>
            <a id="did" target="_blank" rel="noreferrer">DID document ↗</a></div>
          </div>
          <p id="status" role="status"></p><p role="alert"></p>
        </div>
      </form></main>`
    const avatar = new ProfilePhoto(avatarSource)
    const editor = this.el('#photo')
    const edit = this.el<HTMLButtonElement>('#edit-photo')
    editor.append(avatar)
    const togglePhoto = (open: boolean) => {
      editor.hidden = !open
      edit.setAttribute('aria-expanded', String(open))
      if (!open) avatar.loadSaved(record.avatar)
    }
    edit.onclick = () => togglePhoto(editor.hidden)
    editor.onkeydown = event => {
      if (event.key === 'Escape') { togglePhoto(false); edit.focus() }
    }
    const form = this.el<HTMLFormElement>('form')
    const name = this.el<HTMLInputElement>('#display-name')
    const visibility = this.el<HTMLSelectElement>('#visibility')
    const status = this.el('#status')
    const url = this.el<HTMLInputElement>('#share input')
    let record: Awaited<ReturnType<typeof client.read>>
    const showName = this.el<HTMLInputElement>('#showName')
    const showPhoto = this.el<HTMLInputElement>('#showPhoto')
    const showKey = this.el<HTMLInputElement>('#showKey')
    const explain = () => {
      this.el('#sharing').hidden = visibility.value !== 'custom'
      showPhoto.disabled = !showName.checked
      visibility.classList.toggle('public', visibility.value === 'public')
      this.el('#explain').textContent = visibility.value === 'public'
        ? 'Saving makes your display name, photo and current public key visible to everyone.'
        : visibility.value === 'private'
        ? 'Saving unlists your name, photo and current key. Chain readers and past copies may still have access.'
        : 'The photo requires a public display name. New signing keys stay private until you share them.'
    }
    visibility.onchange = explain
    showName.onchange = () => {
      if (!showName.checked) showPhoto.checked = false
      explain()
    }
    const render = (data: typeof record, draft = data.name) => {
      record = data
      this.el('#loading').hidden = true
      this.el('#handle').textContent = '@' + data.handle
      name.value = draft
      this.el('#name').textContent = avatar.initials = draft || data.handle
      togglePhoto(false)
      const portrait = this.el<HTMLImageElement>('#portrait')
      portrait.hidden = !data.avatar
      if (data.avatar) portrait.src = avatarSource(data.avatar)
      else portrait.removeAttribute('src')
      const circle = this.el('visual-circle')
      circle.hidden = !!data.avatar
      circle.setAttribute('value', data.publicKey)
      this.el('visual-key').setAttribute('value', data.publicKey)
      this.el('#key').textContent = data.publicKey.slice(0, 14) + '…' + data.publicKey.slice(-12)
      this.el('#key').title = data.publicKey
      this.el('#address').textContent = data.address
      showName.checked = data.firstSave || data.publishDisplay
      showPhoto.checked = data.publishAvatar
      showKey.checked = data.publishKey
      visibility.value = showName.checked && showPhoto.checked && showKey.checked ? 'public' :
        !showName.checked && !showKey.checked ? 'private' : 'custom'
      explain()
      const path = data.base + '/u/' + data.handle
      this.el('#share').hidden = !data.publishDisplay && !data.publishKey
      url.hidden = this.el('#copyProfile').hidden = !data.publishDisplay
      url.value = data.publishDisplay ? path + '/profile.json' : ''
      const photo = this.el<HTMLAnchorElement>('#avatar')
      photo.hidden = !data.publishAvatar || !data.avatar.startsWith('data:image/jpeg;')
      photo.href = path + '/avatar/pic.jpg'
      const did = this.el<HTMLAnchorElement>('#did')
      did.hidden = !data.publishKey
      did.href = path + '/id/did.json'
      form.hidden = false
    }
    this.el('#copy-key').onclick = async () => {
      try {
        await navigator.clipboard.writeText(record.publicKey)
        status.textContent = 'Public key copied'
      } catch {
        this.el('#key').textContent = record.publicKey
        status.textContent = 'Select the public key to copy it.'
      }
    }
    this.el('#copyProfile').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url.value)
        status.textContent = 'Profile URL copied'
      } catch {
        url.select()
        status.textContent = 'Copy the selected profile URL.'
      }
    }
    form.oninput = () => {
      status.textContent = ''
      avatar.initials = name.value || record.handle
      this.el('#name').textContent = name.value || record.handle
    }
    const save = (photoOnly: boolean) => {
      if (form.inert) return
      const draft = name.value
      form.inert = true
      status.textContent = ''
      void this.perform(this.el('button[type=submit]'), async () => {
        const publish = visibility.value === 'public'
        const options = visibility.value === 'custom'
          ? { publishDisplay: showName.checked, publishAvatar: showName.checked && showPhoto.checked, publishKey: showKey.checked }
          : { publishDisplay: publish, publishAvatar: publish, publishKey: publish }
        render(await client.save({ revision: record.revision, change: {
          name: photoOnly ? record.name : draft, avatar: avatar.value, ...options,
        } }), photoOnly ? draft : undefined)
        status.textContent = photoOnly ? 'Photo saved' : 'Profile saved'
      }).finally(() => {
        form.inert = false
        if (photoOnly) {
          if (!editor.hidden) togglePhoto(false)
          edit.focus()
        }
      })
    }
    avatar.onchange = () => {
      if (avatar.value !== record.avatar) save(true)
    }
    form.onsubmit = event => {
      event.preventDefault()
      save(false)
    }
    return { async *changed() {}, update: async () => render(await client.read()) }
  }
})
