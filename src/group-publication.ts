import type { PodTarget } from '../platform/views'
import { identityKeyPod, type Disclosure, type GroupRef } from './pods'

export const publicationDialog = `<style>
  #publication select{display:block;width:100%;margin-top:6px;font:inherit}
  #publication textarea{width:100%;resize:vertical;display:block;padding:10px 14px;border-radius:10px;
    border:1px solid #8995aa88;margin-top:6px;font:inherit;background:Canvas;color:inherit}
  #publication aside{border-radius:12px;background:#0964540d;padding:14px;margin:16px 0}
  #publication aside p{margin:6px 0}#publication code{padding:4px 0;font-size:12px}
  #publication details{max-height:170px;overflow:auto}
  #publication a,.publicLink{color:light-dark(#096454,#70dac4);font-weight:600;text-underline-offset:3px}
  #publication .row{margin-top:8px;justify-content:space-between}
  #publication .row button{font-size:13px;padding:6px 10px}
  #publication #withdraw{color:light-dark(#ae2338,#ff9eab);margin-right:auto}
</style><dialog id="publication" aria-labelledby="publication-title"><form>
  <h2 id="publication-title"></h2><p id="subject"></p>
  <label>Public display name<input type="text" required maxlength="80"></label>
  <label>Public description<textarea rows="3" maxlength="320" placeholder="What is this group for?"></textarea></label>
  <aside>
    <strong>Anyone with the link can read this profile</strong>
    <label>Share signing keys<select>
      <option value="metadata">Keep keys private</option>
      <option value="addresses">Live addresses only</option>
      <option value="publicKeys">Live addresses and public keys</option>
    </select></label>
    <p id="scope"></p>
    <p>Contact cards, key labels and wallet IDs stay private.</p>
    <details><summary></summary><div></div></details>
  </aside>
  <div id="links"></div><p role="alert"></p>
  <footer><button id="withdraw" class="secondary" type="button">Unpublish</button>
    <button id="cancel" class="secondary" type="button">Cancel</button><button type="submit">Publish</button></footer>
</form></dialog>`

function link(url: string, text: string) {
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.textContent = text
  a.className = 'publicLink'
  return a
}

export function publicationControls(root: ShadowRoot, { app, runtime }: PodTarget) {
  const client = app.runtime(runtime).get(identityKeyPod().interface, { pod: 'keys' })
  const dialog = root.querySelector<HTMLDialogElement>('#publication')!
  const form = dialog.querySelector('form')!
  const name = form.querySelector('input')!
  const description = form.querySelector('textarea')!
  const cancel = form.querySelector<HTMLButtonElement>('#cancel')!
  const withdraw = form.querySelector<HTMLButtonElement>('#withdraw')!
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  const error = form.querySelector('[role=alert]')!
  cancel.onclick = () => dialog.close()
  dialog.oncancel = event => { if (form.inert) event.preventDefault() }
  const open = async (group: GroupRef) => {
    const state = await client.profile(group)
    error.textContent = ''
    form.querySelector('h2')!.textContent = state.published ? 'Public group profile' : 'Publish group'
    form.querySelector('#subject')!.textContent = (group.kind === 'entity' ? 'Entity group · ' : 'Key group · ') + group.name
    name.value = state.name
    description.value = state.description
    withdraw.hidden = !state.published
    const action = state.published ? 'Save profile' : 'Publish'
    submit.textContent = action
    const share = form.querySelector('select')!
    share.value = state.disclose
    share.disabled = state.legacy
    share.options[1]!.disabled = !state.available
    share.options[2]!.disabled = !state.available || !state.hasDirectory
    const links = form.querySelector('#links')!
    links.replaceChildren()
    if (state.published) {
      for (const [path, label] of [['profile.json', 'Group profile'], ['keys', 'Signing keys']] as const) {
        if (path === 'keys' && state.disclose === 'metadata') continue
        const row = document.createElement('div')
        row.className = 'row'
        const url = state.url + '/' + path
        const copy = document.createElement('button')
        copy.type = 'button'
        copy.className = 'secondary'
        copy.textContent = 'Copy link'
        copy.setAttribute('aria-label', 'Copy ' + label.toLowerCase() + ' link')
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(url); copy.textContent = 'Copied' }
          catch {
            const field = document.createElement('input')
            field.readOnly = true
            field.value = url
            copy.replaceWith(field)
            field.select()
          }
        }
        row.append(link(url, label + ' ↗'), copy)
        links.append(row)
      }
    }
    const update = () => {
      const live = share.value !== 'metadata'
      const material = share.value === 'publicKeys'
      form.querySelector('#scope')!.textContent = !live ? 'Only the display name and description will be public.' :
        !state.available ? 'Signing keys unavailable. You can still withdraw this profile.' :
        'The link follows current and future signing addresses' + (material ? ' and their saved public keys.' : '.')
      const details = form.querySelector('details')!
      details.hidden = !live || !state.available
      details.querySelector('summary')!.textContent = state.keys.length + ' signing ' + (state.keys.length === 1 ? 'address' : 'addresses')
      const preview = details.querySelector('div')!
      preview.replaceChildren()
      if (live) for (const { address, publicKey } of state.keys) {
        const item = document.createElement('code')
        item.textContent = address + (material && publicKey !== '0x' ? ' · public key available' : ' · address only')
        preview.append(item)
      }
    }
    share.onchange = update
    update()
    const save = async (remove: boolean) => {
      if (form.inert) return
      form.inert = true
      error.textContent = ''
      submit.textContent = remove ? 'Withdrawing…' : 'Saving…'
      try {
        const card = remove ? null : { name: name.value, description: description.value, disclose: share.value as Disclosure }
        await client.edit({ action: 'publish', group, revision: state.revision, card })
        dialog.close()
      } catch (e) { error.textContent = String(e) }
      finally { form.inert = false; submit.textContent = action }
    }
    form.onsubmit = event => { event.preventDefault(); void save(false) }
    withdraw.onclick = () => save(true)
    dialog.showModal()
  }
  return (group: GroupRef, url?: string) => {
    const controls = document.createElement('div')
    controls.className = 'chips'
    if (url) controls.append(link(url + '/profile.json', 'Public ↗'))
    const edit = document.createElement('button')
    edit.type = 'button'
    edit.className = 'secondary'
    edit.textContent = url ? 'Manage profile' : 'Publish'
    edit.onclick = async () => {
      edit.disabled = true
      try { await open(group) }
      catch (e) { root.querySelector('main > [role=alert]')!.textContent = String(e) }
      finally { edit.disabled = false }
    }
    controls.append(edit)
    return controls
  }
}
