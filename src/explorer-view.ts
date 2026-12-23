import { Panel, style, type PodTarget } from '../platform/views'
import { historyPod } from './pods'

const api = historyPod().interface
customElements.define('identity-explorer', class extends Panel {
  private stop?: () => void
  disconnectedCallback() {
    this.stop?.()
    this.stop = undefined
    super.disconnectedCallback()
  }

  bind({ app, runtime, pod }: PodTarget) {
    const client = app.runtime(runtime).get(api, { pod })
    this.root.innerHTML = style + `<style>
      :host{display:flex;flex-direction:column;height:100%;min-height:520px}
      header{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:10px 18px}
      visual-polygon{display:flex}strong{flex:1;min-width:110px}
      button{padding:7px 12px}p{margin:0 18px 10px;font-size:13px}
      code{user-select:all}iframe{width:100%;flex:1;border:none;min-height:410px}
    </style>
    <header><visual-polygon size="28" aria-hidden="true"></visual-polygon>
    <strong>Identity chain</strong><span role="status">Loading blocks…</span>
    <button class="secondary">Refresh</button></header>
    <p>Profile and contact changes are recorded here.
      <span hidden>Latest profile transaction this session · <code></code></span></p>
    <p role="alert"></p>`
    const button = this.el<HTMLButtonElement>('button')
    const status = this.el('[role=status]')
    const error = this.el('[role=alert]')
    const frame = document.createElement('iframe')
    frame.title = 'Chain Explorer'
    frame.sandbox.add('allow-scripts')
    let port: MessagePort | undefined
    let snapshot: { id: string; height: number; records: unknown[] } | undefined
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const ready = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.data !== 'local-explorer-ready' || !event.ports[0]) return
      port?.close()
      port = event.ports[0]
      if (snapshot) port.postMessage(snapshot)
    }
    window.addEventListener('message', ready)
    frame.src = '/explorer.html'
    this.root.append(frame)
    const visible = () => {
      if (!document.hidden && this.getClientRects().length) void update()
    }
    // Nano keeps visited pages mounted. Check the head immediately on return.
    const observer = new ResizeObserver(visible)
    observer.observe(this)
    document.addEventListener('visibilitychange', visible)
    this.stop = () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', visible)
      stopped = true
      clearTimeout(timer)
      window.removeEventListener('message', ready)
      port?.close()
      frame.remove()
    }

    const update = async () => {
      if (stopped || button.disabled) return
      clearTimeout(timer)
      button.disabled = true
      try {
        if (document.hidden || !this.getClientRects().length) return
        const { id, name, height, records, profileTx } = await client.window(snapshot?.height ?? 0)
        if (stopped) return
        error.textContent = ''
        if (!snapshot || snapshot.height !== height) {
          const previous = snapshot && height > snapshot.height ? snapshot.records : []
          snapshot = { id, height, records: previous.concat(records).slice(-100) }
          port?.postMessage(snapshot)
          this.el('strong').textContent = name
          this.el('visual-polygon').setAttribute('value', id)
          status.textContent = 'Block #' + height
        }
        this.el('code').parentElement!.hidden = !profileTx
        this.el('code').textContent = profileTx
      } catch (reason) {
        if (stopped) return
        error.textContent = String(reason)
        status.textContent = 'Updates paused'
        snapshot = undefined
        frame.hidden = true
        port?.close()
        port = undefined
        frame.remove()
      } finally {
        button.disabled = false
        if (!stopped && !error.textContent) {
          if (!frame.isConnected && snapshot) this.root.append(frame)
          frame.hidden = false
          timer = setTimeout(update, 3000)
        }
      }
    }
    button.onclick = update
    return { async *changed() {}, update }
  }
})
