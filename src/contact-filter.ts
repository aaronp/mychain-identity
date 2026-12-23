// Extend the network sidebar inside its shadow root so the graph keeps owning its filter.
export function contactFilter(root: ShadowRoot, lookup: (handle: string) => Promise<string | null>,
  add: (name: string) => Promise<boolean>) {
  const result = document.createElement('div')
  result.innerHTML = `<style>
    .quick-add{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:13px}
    .quick-add span{flex:1;overflow-wrap:anywhere}
    .quick-add button{background:#096454;color:white;border-radius:8px;padding:6px 10px;cursor:pointer}
    .quick-add button:disabled{opacity:.6}
  </style><div class="quick-add"><span role="status"></span><button type="button" hidden>+ Add</button></div>`
  const status = result.querySelector('span')!
  const button = result.querySelector('button')!
  let timer: ReturnType<typeof setTimeout>
  let generation = 0
  let names: string[] = []

  function refresh() {
    const version = ++generation
    clearTimeout(timer)
    result.remove()
    const field = root.querySelector<HTMLInputElement>('aside input[type=search]')
    const value = field?.value.trim()
    if (!field || !value) return
    const needle = value.toLowerCase()
    const missing = !names.some(name => name.includes(needle))
    const username = needle.startsWith('@')
    if (!username && !missing) return
    field.after(result)
    button.hidden = username
    button.disabled = false
    button.setAttribute('aria-label', 'Add ' + value)
    status.textContent = 'No matching contacts'
    if (!username) return
    if (!/^@[a-z0-9-]{1,32}$/.test(needle)) {
      status.textContent = 'Enter a valid @username'
      return
    }
    status.textContent = 'Looking up…'
    timer = setTimeout(async () => {
      try {
        const display = await lookup(needle.slice(1))
        if (version !== generation) return
        status.textContent = display ?? 'Username not found'
        button.hidden = !missing || !display
      } catch {
        if (version === generation) status.textContent = 'Could not check username'
      }
    }, 300)
  }

  button.onclick = async () => {
    const field = root.querySelector<HTMLInputElement>('aside input[type=search]')!
    button.disabled = true
    const value = field.value
    if (await add(value.trim()) && field.isConnected && field.value === value) {
      // Dispatch a native edit so React clears the graph and list filters together.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '')
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.focus()
    }
    button.disabled = false
  }
  root.addEventListener('input', event => {
    if (event.target instanceof HTMLInputElement && event.target.type === 'search') refresh()
  })
  root.addEventListener('keydown', event => {
    if (event instanceof KeyboardEvent && event.key === 'Enter' && !event.isComposing &&
        event.target instanceof HTMLInputElement && event.target.type === 'search' && result.isConnected && !button.hidden) {
      event.preventDefault()
      button.click()
    }
  })
  return {
    update(labels: string[]) {
      names = labels.map(name => name.toLowerCase())
      refresh()
    },
    close() {
      ++generation
      clearTimeout(timer)
    },
  }
}
