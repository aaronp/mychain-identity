import 'visual-icons/elements'
import './chains-view'
import './explorer-view'
import './identity-contacts'
import { AvatarInput, avatarSource, type PodTarget, tablePanel, Panel, style } from '../platform/views'
import { identityKeyPod, personalProfilePod } from './pods'

customElements.define('identity-permissions', tablePanel('Permissions', 'Chain Access',
  'Select a group to see which keys can read, write or deploy on your chain.'))
customElements.define('identity-groups', tablePanel('Groups', 'Key groups',
  'These keys belong to the groups listed in Permissions.', { rowKind: 'group' }))

const keyApi = identityKeyPod().interface
customElements.define('identity-key', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const client = app.runtime(runtime).get(keyApi, { pod })
    this.root.innerHTML = style + `<style>
      main{max-width:660px;margin:auto;padding:clamp(16px,4vw,38px)}
      section{margin:20px 0}code{margin-top:6px;font-size:14px}
      a{display:inline-block;padding:11px 16px;border-radius:10px;background:#096454;color:white;text-decoration:none;font-weight:600}
    </style><main>
      <h1>Key management</h1>
      <p id="identity"></p>
      <section><h2>Seed wallet</h2>
        <p>Anyone with your invitation and access code can use this key.</p>
        <small>Signing address</small><code></code>
      </section>
      <h2>Switch to a personal wallet</h2>
      <p>In MyChain, enter your access code again, choose your wallet and select <b>Replace shared key</b>.</p>
      <p>After replacement, your code will stop working here. Use your personal wallet in MyChain.
        Existing Contacts stay tied to the old key. Save any names you need before switching.</p>
      <a target="_blank" rel="noopener noreferrer">Continue to MyChain ↗</a>
    </main>`
    return { async *changed() {}, update: async () => {
      const key = await client.current()
      this.el('#identity').textContent = '@' + key.handle + ' · ' + key.chain
      this.el('code').textContent = key.address
      this.el<HTMLAnchorElement>('a').href = key.handoff
    } }
  }
})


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
      .key{padding:12px;background:var(--soft);border:1px solid var(--line);border-radius:9px}
      visual-key{display:flex}.key div{min-width:0;flex:1}
      small{font-size:11px;text-transform:uppercase;letter-spacing:.065em;font-weight:650}
      code{font-size:13px;margin-top:3px}
      label,details{font-weight:600;margin:0}details>*:not(summary){font-weight:400;margin-top:12px}
      input[type=text]{font-weight:400;border-radius:8px}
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
            <option value="public">Public</option><option value="private">Private</option>
          </select>
          <button type="submit">Save profile</button>
        </div></header>
        <div class="body">
          <div class="person"><visual-circle size="58" aria-hidden="true"></visual-circle>
            <img id="portrait" alt="" referrerpolicy="no-referrer" hidden>
            <div><strong id="name"></strong><span id="handle"></span></div>
          </div>
          <label>Display name<input id="display-name" type="text" required maxlength="64" autocomplete="off"></label>
          <details id="photo"><summary>Change photo</summary></details>
          <div class="key"><visual-key size="36" aria-hidden="true"></visual-key>
            <div><small>Current public key</small><code id="key"></code></div>
            <button type="button" class="secondary" id="copy-key">Copy key</button>
          </div>
          <details><summary>Wallet address</summary><code id="address"></code></details>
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
    const avatar = new AvatarInput(avatarSource)
    this.el('#photo').append(avatar)
    const form = this.el<HTMLFormElement>('form')
    const name = this.el<HTMLInputElement>('#display-name')
    const visibility = this.el<HTMLSelectElement>('#visibility')
    const status = this.el('#status')
    const url = this.el<HTMLInputElement>('#share input')
    let record: Awaited<ReturnType<typeof client.read>>
    const explain = () => {
      visibility.classList.toggle('public', visibility.value === 'public')
      this.el('#explain').textContent = visibility.value === 'public'
        ? 'Saving makes your display name, photo and current public key visible to everyone.'
        : visibility.value === 'private'
        ? 'Saving unlists your name, photo and current key. Chain readers and past copies may still have access.'
        : 'Your existing publication choices will be preserved. Choose Public or Private to change them together.'
    }
    visibility.onchange = explain
    const render = (data: typeof record) => {
      record = data
      this.el('#loading').hidden = true
      this.el('#handle').textContent = '@' + data.handle
      this.el('#name').textContent = name.value = data.name
      avatar.initials = data.name
      avatar.value = data.avatar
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
      // Older profiles could publish each field independently. Preserve those choices on unrelated edits.
      visibility.querySelector('[value=custom]')?.remove()
      if (data.firstSave || (data.publishDisplay && data.publishKey && data.publishAvatar)) visibility.value = 'public'
      else if (!data.publishDisplay && !data.publishKey) visibility.value = 'private'
      else visibility.add(new Option('Custom', 'custom', true, true))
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
    form.onsubmit = event => {
      event.preventDefault()
      status.textContent = ''
      void this.perform(this.el('button[type=submit]'), async () => {
        const publish = visibility.value === 'public'
        const options = visibility.value === 'custom'
          ? { publishDisplay: record.publishDisplay, publishAvatar: record.publishAvatar, publishKey: record.publishKey }
          : { publishDisplay: publish, publishAvatar: publish, publishKey: publish }
        render(await client.save({ revision: record.revision, change: { name: name.value, avatar: avatar.value, ...options } }))
        status.textContent = 'Profile saved'
      })
    }
    return { async *changed() {}, update: async () => render(await client.read()) }
  }
})
