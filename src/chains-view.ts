import 'visual-icons/elements'
import { zeroAddress, Panel, style, type PodTarget } from '../platform/views'
import { chainList } from '../vendor/chain-list'
import { groupDetails } from './group-info'
import { myChainsPod } from './pods'

const api = myChainsPod().interface
customElements.define('identity-chains', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const client = app.runtime(runtime).get(api, { pod })
    this.root.innerHTML = style + `<style>
      :host{--accent:#096454}
      main{max-width:760px;margin:auto;padding:clamp(16px,4vw,38px)}
      dialog details{overflow-wrap:anywhere}dialog details small{display:block;margin:2px 0}dialog summary{cursor:pointer}
      form.entry[hidden]{display:none}
      header,.entry{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      header{justify-content:space-between;margin-bottom:20px}
      header strong{font-size:20px}section{margin-bottom:26px;background:#09645408}
      .entry label{display:flex;align-items:center;gap:4px;flex:1 1 220px;margin:0}
      .entry span{font:600 15px monospace;overflow-wrap:anywhere;max-width:50%}
      .entry input{min-width:90px;flex:1;margin:0;font:15px monospace}
      button{padding:11px 16px}button:disabled{cursor:default}
      small{display:block;margin-top:12px}
      dialog{width:min(92vw,660px);padding:22px;border:1px solid #8995aa55;border-radius:16px;color:CanvasText;background:Canvas}
      dialog::backdrop{background:#10182866}dialog h2{margin:0}dialog code{font-size:12px;flex:1;min-width:0}
      dialog table{width:100%;text-align:left;table-layout:fixed;font-size:13px}
      dialog td,dialog th{padding:6px;border-bottom:1px solid #8995aa55}
      dialog fieldset{border:none;padding:0;min-width:0}dialog .entry{margin:10px 0}
    </style><main>
      <header><strong id="balance">Checking deploy tokens…</strong><button class="secondary" id="refresh">Refresh</button></header>
      <section>
        <h2>Create a chain</h2>
        <p>Each new chain costs one deploy token. Each chain has independent permissions. Your signing key is its first administrator.</p>
        <form><div class="entry"><label><span></span><input type="text" aria-label="Chain name" placeholder="data"
          maxlength="32" required autocomplete="off" spellcheck="false" autocapitalize="none"></label>
          <button disabled>Create chain</button></div>
        <small>Use lowercase letters, numbers, hyphens and dots. The name is public.</small></form>
        <p role="status"></p><p role="alert"></p>
      </section>
      <h2>Your chains</h2><div id="list"></div>
      <section hidden id="launch">
        <header><h2></h2><button class="secondary">Close</button></header>
        <p>Credentials is prefilled. Change the URL to open another app.</p>
        <label>App URL<input type="text" autocomplete="off" spellcheck="false"></label>
        <label><input type="checkbox"> Include signing key hint</label>
        <p>Shares the chain URL and, if checked, the ID of your original chain. Only enter your code in a trusted app.</p>
        <p role="alert"></p>
        <a target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Open app ↗</a>
      </section>
    </main>
    <dialog aria-labelledby="accessTitle">
      <header><h2 id="accessTitle"></h2><button class="secondary" id="close">Close</button></header>
      <p id="accessStatus" role="status"></p><p id="accessError" role="alert"></p>
      <fieldset hidden>
        <h3>Administrators</h3><div id="adminGroup"></div><div id="members"></div>
        <form class="entry"><input required pattern="0x[a-fA-F0-9]{40}" aria-label="Wallet address" placeholder="Wallet address (0x…)" />
          <button>Add admin</button></form>
        <p>Changes apply to this chain only. Administrators can change permissions.</p>
        <h3>Default groups</h3><div id="defaults"></div>
        <h3>Contract permissions</h3><table><thead><tr><th>Contract</th><th>Read</th><th>Write</th></tr></thead><tbody></tbody></table>
      </fieldset>
    </dialog>`
    const form = this.el<HTMLFormElement>('form')
    const input = this.el<HTMLInputElement>('input')
    const create = this.el<HTMLButtonElement>('form button')
    const refresh = this.el<HTMLButtonElement>('#refresh')
    const status = this.el('[role=status]')
    const error = this.el('[role=alert]')
    let state: Awaited<ReturnType<typeof client.list>> | undefined
    let busy = false
    const sync = () => {
      if (!state) return
      const name = input.value.trim()
      const existing = state.chains.find(c => c.alias === state!.handle + ':' + name)
      const invalid = name && !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(name)
      create.textContent = existing && !existing.ready ? 'Resume' : 'Create chain'
      create.disabled = busy || !!invalid || !name || !!existing?.ready || (!existing && !state.balance)
      status.textContent = busy ? 'Deploying…' : existing?.ready ? 'This chain already exists.' :
        invalid ? 'Enter a valid chain name.' : !state.balance && !existing ? 'Ask your administrator for more deploy tokens.' : ''
    }
    const dialog = this.el<HTMLDialogElement>('dialog')
    const controls = this.el<HTMLFieldSetElement>('dialog fieldset')
    const wallet = this.el<HTMLInputElement>('dialog input')
    const problem = this.el('#accessError')
    const message = this.el('#accessStatus')
    this.el('#close').onclick = () => dialog.close()
    let request = 0
    dialog.onclose = () => {
      request++
      void client.closeAccess()
    }
    const openAccess = async (id: string, title: string) => {
      const current = ++request
      this.el('#accessTitle').textContent = 'Chain Access · ' + title
      controls.hidden = true
      wallet.value = problem.textContent = ''
      message.textContent = 'Loading permissions…'
      dialog.showModal()
      const change = async (key: string, remove: boolean) => {
        problem.textContent = ''
        controls.disabled = true
        try {
          await client.changeAdmin({ id, key, remove })
          if (request === current) {
            wallet.value = ''
            await load()
          }
        } catch (e) { if (request === current) problem.textContent = String(e) }
        finally { if (request === current) controls.disabled = false }
      }
      this.el<HTMLFormElement>('dialog form').onsubmit = event => {
        event.preventDefault()
        void change(wallet.value, false)
      }
      const load = async () => {
        const acl = await client.permissions(id)
        if (request !== current) return
        const group = (key: string) => key === zeroAddress ? 'Nobody' : key === acl.admins ? 'Administrators' :
          acl.entries.find(entry => entry.target === key)?.name || key
        this.el('#adminGroup').replaceChildren(groupDetails('Admin group', acl.admins, acl.origin))
        this.el('dialog form').hidden = acl.origin.kind !== 'direct'
        this.el('#members').replaceChildren(...acl.members.map(key => {
          const row = document.createElement('div')
          row.className = 'entry'
          const code = document.createElement('code')
          code.textContent = key
          row.append(code)
          if (key.toLowerCase() === acl.signer.toLowerCase()) row.append(Object.assign(document.createElement('span'), { textContent: 'You' }))
          else if (acl.origin.kind === 'direct') {
            const remove = document.createElement('button')
            remove.className = 'secondary'
            remove.textContent = 'Remove'
            remove.onclick = () => change(key, true)
            row.append(remove)
          }
          return row
        }))
        this.el('#defaults').textContent = acl.defaults.map((key, i) => ['Submit', 'Deploy', 'Read'][i] + ' · ' + group(key)).join(' / ')
        this.el('tbody').replaceChildren(...acl.entries.map(entry => {
          const row = document.createElement('tr')
          row.insertCell().textContent = entry.name
          for (const address of [entry.readers, entry.writers]) {
            const binding = acl.groups.find(g => g.address === address)
            row.insertCell().append(binding ? groupDetails(group(address), address, binding.origin) : group(address))
          }
          return row
        }))
        controls.disabled = controls.hidden = false
        message.textContent = id
      }
      try { await load() }
      catch (e) { if (request === current) { message.textContent = ''; problem.textContent = String(e) } }
    }
    const launch = this.el('#launch')
    const appURL = this.el<HTMLInputElement>('#launch input[type=text]')
    const hint = this.el<HTMLInputElement>('#launch input[type=checkbox]')
    const link = this.el<HTMLAnchorElement>('#launch a')
    this.el('#launch button').onclick = () => { launch.hidden = true }
    const update = async () => {
      launch.hidden = true
      refresh.disabled = true
      try {
        state = await client.list()
        this.el('#balance').textContent = state.balance + (state.balance === 1 ? ' deploy token' : ' deploy tokens') + ' available'
        this.el('label span').textContent = state.handle + ':'
        const welcome = state.chains.find(c => c.welcome && c.ready)
        chainList(this.el('#list'), state.base, state.chains, (chain, uri) => {
          const button = document.createElement('button')
          button.className = 'secondary'
          button.textContent = 'Chain Access'
          button.onclick = () => openAccess(chain.id, chain.alias || chain.id)
          const open = document.createElement('button')
          open.textContent = 'Open in app'
          open.onclick = () => {
            launch.hidden = false
            this.el('#launch h2').textContent = 'Open ' + (chain.alias || chain.id)
            appURL.value = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
              ? 'http://127.0.0.1:5197/' : 'https://aaronp.github.io/credentials/'
            hint.disabled = !welcome || chain.welcome
            hint.checked = !hint.disabled
            const updateLink = () => {
              const target = URL.parse(appURL.value.trim())
              const local = target && ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
              const invalid = !target || !(target.protocol === 'https:' || local && target.protocol === 'http:') ||
                target.username || target.password || target.search || target.hash
              this.el('#launch [role=alert]').textContent = invalid ? 'Enter an HTTPS or local app URL without parameters.' : ''
              link.hidden = !!invalid
              link.removeAttribute('href')
              if (invalid || !target) return
              target.searchParams.set('chainURL', uri)
              if (hint.checked && welcome) target.searchParams.set('identityId', welcome.id)
              link.href = target.href
            }
            appURL.oninput = () => { hint.checked = false; updateLink() }
            hint.onchange = updateLink
            updateLink()
            appURL.focus()
            appURL.select()
          }
          const actions = document.createElement('div')
          actions.className = 'entry'
          actions.append(open, button)
          return actions
        })
        sync()
      } catch (e) {
        error.textContent = String(e)
        this.el('#balance').textContent = 'Balance unavailable'
        create.disabled = true
        state = undefined
      } finally { refresh.disabled = false }
    }
    input.oninput = () => { error.textContent = ''; sync() }
    refresh.onclick = () => { error.textContent = ''; void update() }
    form.onsubmit = async event => {
      event.preventDefault()
      if (create.disabled || busy) return
      busy = input.disabled = refresh.disabled = true
      error.textContent = ''
      sync()
      try {
        await client.deploy(input.value.trim())
        input.value = ''
      } catch (e) { error.textContent = String(e) }
      finally {
        busy = input.disabled = false
        await update()
      }
    }
    return { async *changed() {}, update }
  }
})
