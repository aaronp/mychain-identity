import type { KeyDirectory } from './pods'

export function visualKey(address: string, publicKey?: string, size = 22) {
  const icon = document.createElement('visual-key')
  icon.setAttribute('value', publicKey && publicKey !== '0x' ? publicKey : address)
  icon.setAttribute('size', String(size))
  icon.setAttribute('aria-hidden', 'true')
  return icon
}

export function keyLink(keys: KeyDirectory['keys'], address: string, open: (key: string) => void) {
  const entry = keys.find(k => k.key.toLowerCase() === address.toLowerCase())
  const link = document.createElement('button')
  link.type = 'button'
  link.className = 'secondary key-link'
  link.title = address
  link.append(visualKey(address, entry?.publicKey), entry?.name || address.slice(0, 8) + '…' + address.slice(-6))
  link.onclick = () => open(entry?.key ?? address)
  return link
}

export const linkStyle = '<style>.key-link{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;font-size:13px;overflow-wrap:anywhere}.key-link visual-key{display:flex;flex:none}.key-link:hover{text-decoration:underline}</style>'
