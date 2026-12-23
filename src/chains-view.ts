import 'visual-icons/elements'
import { Panel, style, type PodTarget } from '../platform/views'
import { chainList } from '../vendor/chain-list'
import { myChainsPod } from './pods'

declare const CREDENTIALS_URL: string
const api = myChainsPod().interface
customElements.define('identity-chains', class extends Panel {
  bind({ app, runtime, pod }: PodTarget) {
    const client = app.runtime(runtime).get(api, { pod })
    this.root.innerHTML = style + `<style>
      :host{--accent:#096454}
      main{max-width:760px;margin:auto;padding:clamp(16px,4vw,38px)}
      header,.entry{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      header{justify-content:space-between;margin-bottom:20px}
      header strong{font-size:20px}section{margin-bottom:26px;background:#09645408}
      .entry label{display:flex;align-items:center;gap:4px;flex:1 1 220px;margin:0}
      .entry span{font:600 15px monospace;overflow-wrap:anywhere;max-width:50%}
      .entry input{min-width:90px;flex:1;margin:0;font:15px monospace}
      button{padding:11px 16px}button:disabled{cursor:default}
      small{display:block;margin-top:12px}
    </style><main>
      <header><strong id="balance">Checking deploy tokens…</strong><button class="secondary" id="refresh">Refresh</button></header>
      <section>
        <h2>Create a chain</h2>
        <p>Each new chain costs one deploy token. Your current signing key will be its administrator.</p>
        <form><div class="entry"><label><span></span><input type="text" aria-label="Chain name" placeholder="credentials"
          maxlength="32" required autocomplete="off" spellcheck="false" autocapitalize="none"></label>
          <button disabled>Create chain</button></div>
        <small>Use lowercase letters, numbers, hyphens and dots. The name is public.</small></form>
        <p role="status"></p><p role="alert"></p>
      </section>
      <h2>Your chains</h2><div id="list"></div>
    </main>`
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
    const update = async () => {
      refresh.disabled = true
      try {
        state = await client.list()
        this.el('#balance').textContent = state.balance + (state.balance === 1 ? ' deploy token' : ' deploy tokens') + ' available'
        this.el('label span').textContent = state.handle + ':'
        const identity = state.chains.find(chain => chain.welcome)
        chainList(this.el('#list'), state.base, state.chains, (chain, uri) => {
          if (!CREDENTIALS_URL) return
          const url = new URL(CREDENTIALS_URL)
          url.searchParams.set('chainURL', uri)
          if (identity && identity.id !== chain.id) url.searchParams.set('identityId', identity.id)
          const link = document.createElement('a')
          link.href = url.href
          link.target = '_blank'
          link.rel = 'noreferrer'
          link.textContent = 'Open Credentials ↗'
          return link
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
