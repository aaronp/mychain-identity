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
      main{max-width:680px;margin:auto;padding:clamp(16px,4vw,36px)}
      h1{font-size:30px;margin:0}h2{margin-top:24px}
      #handle{margin:2px 0 20px;color:var(--accent,#096454)}
      form{border:1px solid #8995aa44;border-radius:18px;padding:clamp(14px,4vw,26px)}
      label{font-weight:550}input[type=checkbox]{accent-color:#096454;margin:0 6px 0 0}
      code{margin:4px 0 16px}a{color:inherit;text-underline-offset:3px}
      #share{margin-top:20px}#copyProfile{color:inherit}button{background:#096454}#links{display:flex;flex-wrap:wrap;gap:16px;margin-top:16px}
    </style><main><h1>My profile</h1><p id="handle">Loading…</p>
      <form hidden><div id="photo"></div>
        <label>Display name<input type="text" required maxlength="64" autocomplete="off"></label>
        <label><input type="checkbox" id="display">Publish my display name</label>
        <label><input type="checkbox" id="sharePhoto">Include my avatar on my public profile</label>
        <h2>Signing key</h2><small>Current wallet address</small><code></code>
        <label><input type="checkbox" id="public">Publish my public key</label>
        <p>This lets others verify signatures using your public DID document.</p>
        <p>Your profile and contacts are saved on your identity chain.</p>
        <div class="row"><button>Save profile</button><span role="status"></span></div>
        <p role="alert"></p>
        <div id="share" hidden>
          <p>Share your public profile with someone so they can add you in Contacts.</p>
          <button type="button" id="copyProfile" class="secondary">Copy profile URL</button>
          <input aria-label="Public profile URL" type="text" readonly>
        </div>
        <div id="links"><a id="avatar" target="_blank" rel="noreferrer">Public avatar ↗</a>
        <a id="did" target="_blank" rel="noreferrer">DID document ↗</a></div>
      </form></main>`
    const avatar = new AvatarInput(avatarSource)
    this.el('#photo').append(avatar)
    const form = this.el<HTMLFormElement>('form')
    const name = this.el<HTMLInputElement>('input[type=text]')
    const display = this.el<HTMLInputElement>('#display')
    const sharePhoto = this.el<HTMLInputElement>('#sharePhoto')
    display.onchange = () => {
      sharePhoto.disabled = !display.checked
      if (!display.checked) sharePhoto.checked = false
    }
    const key = this.el<HTMLInputElement>('#public')
    const status = this.el('[role=status]')
    let revision = ''
    const render = (record: Awaited<ReturnType<typeof client.read>>) => {
      revision = record.revision
      this.el('#handle').textContent = '@' + record.handle
      name.value = record.name
      avatar.initials = record.name
      avatar.value = record.avatar
      display.checked = record.publishDisplay
      sharePhoto.disabled = !display.checked
      sharePhoto.checked = record.publishAvatar
      key.checked = record.publishKey
      this.el('code').textContent = record.address
      const path = record.base + '/u/' + record.handle
      const share = this.el('#share')
      share.hidden = !record.publishDisplay
      const url = this.el<HTMLInputElement>('#share input')
      url.value = record.publishDisplay ? path + '/profile.json' : ''
      this.el('#copyProfile').onclick = async () => {
        try {
          await navigator.clipboard.writeText(url.value)
          status.textContent = 'Profile URL copied'
        } catch {
          url.select()
          status.textContent = 'Copy the selected profile URL.'
        }
      }
      const photo = this.el<HTMLAnchorElement>('#avatar')
      photo.hidden = !sharePhoto.checked || !record.avatar.startsWith('data:image/jpeg;')
      photo.href = path + '/avatar/pic.jpg'
      const did = this.el<HTMLAnchorElement>('#did')
      did.hidden = !key.checked
      did.href = path + '/id/did.json'
      form.hidden = false
    }
    form.oninput = () => { status.textContent = ''; avatar.initials = name.value }
    form.onsubmit = event => {
      event.preventDefault()
      status.textContent = ''
      void this.perform(this.el('button'), async () => {
        render(await client.save({ revision, change: {
          name: name.value, avatar: avatar.value, publishDisplay: display.checked,
          publishAvatar: sharePhoto.checked, publishKey: key.checked,
        } }))
        status.textContent = 'Profile saved'
      })
    }
    return { async *changed() {}, update: async () => render(await client.read()) }
  }
})
