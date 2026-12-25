import { keyManager } from './key-manager'
import { standaloneRoute, credentialRoute } from '../vendor/credential-route'
import 'visual-icons/elements'
import { historyReader } from './history'
import { myChains } from './my-chains'
import {
  type HostUI, openWorkspace, selectionPods, temporaryProvider, CHAIN_ID_RE, NodeError, workerJson,
  welcomeLink, connectionHints, verifyInvitation, notify, chainWorkspace, tutorialStore, openChain,
} from '../platform/host'
import { invitation } from './invitation'
import { participantApp } from './participant'
import { entityBook } from './entity-book'
import { personalProfile } from './personal-profile'

const form = document.querySelector('form')!
const field = document.querySelector<HTMLInputElement>('#chain')!
const code = document.querySelector<HTMLInputElement>('#code')!
const button = form.querySelector('button')!
const error = form.querySelector('[role=alert]')!
const session = document.querySelector<HTMLElement>('#session')!
const root = document.querySelector<HTMLElement>('#workspace')!
const clean = new URL(location.href)
function readInvitation(url: URL) {
  const link = invitation(url)
  if (!link) return
  const { chainURL } = connectionHints(new URLSearchParams({ chainURL: link.chainURL }))
  if (chainURL) return { chainURL, code: link.code }
}

// A supplied code is held once in the host, never in an input or a panel.
let supplied = ''
function method(value = '') {
  supplied = value
  code.value = ''
  code.required = !value
  code.closest('label')!.hidden = !!value
  button.textContent = value ? 'Continue with shared access' : 'Sign in'
  form.querySelector('h1')!.textContent = value ? 'This invitation supplied the access code' : 'Sign in with access code'
}
function applyLink(url: URL) {
  const route = credentialRoute(url.searchParams, new URLSearchParams(url.hash.slice(1)))
  if (route.wallet || route.seed) throw Error('Use an Identity invitation or enter your access code.')
  const link = readInvitation(url)
  if (!link) throw Error('Invalid identity invitation.')
  field.value = link.chainURL
  method(link.code)
}
try {
  const initial = new URL(clean)
  standaloneRoute(clean, ['invitation'])
  method()
  if (initial.searchParams.has('chainURL')) applyLink(initial)
} catch (reason) {
  error.textContent = (reason as Error).message
  method()
}
field.oninput = () => {
  method()
  error.textContent = ''
  const url = URL.parse(field.value)
  if (!url || !url.searchParams.has('chainURL')) return
  field.value = ''
  try { applyLink(url) }
  catch (reason) { error.textContent = (reason as Error).message }
}
const page = clean.searchParams.get('page')
clean.search = clean.hash = ''
if (field.value) clean.searchParams.set('chainURL', field.value)
if (page && ['profile', 'contacts', 'chains', 'explorer', 'access', 'keys', 'groups'].includes(page)) clean.searchParams.set('page', page)
history.replaceState(null, '', clean)
if (supplied) button.focus()
else if (field.value) code.focus()
else field.focus()

async function signIn(secret: string) {
  const { chainURL } = connectionHints(new URLSearchParams({ chainURL: field.value }))
  if (!chainURL) throw Error('Paste an invitation link or a chain URL starting with HTTPS or local HTTP.')
  const { origin: base, pathname } = new URL(chainURL)
  if (base.endsWith('.browser.invalid') && !document.querySelector('meta[name="mychain-browser-host"]'))
    throw Error('This chain lives in your browser. Open Identity from the Local manager in the same browser profile.')
  let id = pathname.split('/')[2]!
  if (pathname.startsWith('/c/') && !CHAIN_ID_RE.test(id))
    id = (await workerJson<{ id: string }>(base, 'GET', pathname)).id
  if (!CHAIN_ID_RE.test(id)) throw Error('Use a welcome chain URL from your invitation.')
  const invitation = await verifyInvitation(base, id, secret)
  const { keys, address, welcome } = invitation
  code.value = ''
  const workspace = chainWorkspace(tutorialStore, '/app/revm.wasm', openChain, undefined, keys)
  workspace.wallets.initial = { id: address, address, provider: temporaryProvider }
  const ui: HostUI = { notify, signIn: () => location.reload() }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const handoff = welcomeLink(base, id, local ? 'http://localhost:5174' : 'https://mychain.dev')
  let profileTx = ''
  const book = entityBook(invitation)
  const app = participantApp(workspace, book, ui, {
    handle: welcome.handle, chain: welcome.alias || id, address, handoff: handoff.href,
  }, personalProfile(invitation, hash => { profileTx = hash }), myChains(invitation), historyReader(invitation, () => profileTx), keyManager(invitation, book))
  const main = document.querySelector('main')!
  main.hidden = true
  session.hidden = false
  clean.searchParams.set('chainURL', welcome.uri)
  history.replaceState(null, '', clean)
  const user = session.querySelector<HTMLElement>('#current-user')!
  user.textContent = '@' + welcome.handle
  user.title = user.textContent + ' · ' + address
  session.querySelector('visual-polygon')!.setAttribute('value', welcome.id)
  const urlField = session.querySelector<HTMLInputElement>('#chain-url')!
  urlField.value = urlField.title = welcome.uri
  urlField.onclick = () => urlField.select()
  const status = session.querySelector('#copy-status')!
  let timer: ReturnType<typeof setTimeout>
  session.querySelector<HTMLButtonElement>('#copy-url')!.onclick = async () => {
    try {
      await navigator.clipboard.writeText(welcome.uri)
      status.textContent = 'Copied'
    } catch {
      urlField.select()
      status.textContent = 'Copy manually'
    }
    clearTimeout(timer)
    timer = setTimeout(() => { status.textContent = '' }, 2000)
  }
  const link = session.querySelector('a')!
  const keysURL = new URL(clean)
  keysURL.searchParams.set('page', 'keys')
  link.href = keysURL.href
  link.onclick = event => {
    if (!ui.navigation || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    ui.navigation.open('keys')
  }
  try {
    const stop = await openWorkspace(root, app, null, action => {
      if (action === 'logout') location.reload()
    }, ui, async host => {
      const chain = host.runtime('main').get(selectionPods().chain.interface, { pod: 'chain' })
      await chain.run({ action: 'service', value: welcome.uri })
    })
    window.addEventListener('pagehide', () => { void stop(); workspace.close() }, { once: true })
    window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
  } catch (e) {
    workspace.close()
    session.hidden = true
    main.hidden = false
    throw e
  }
}

form.onsubmit = async event => {
  event.preventDefault()
  if (button.disabled) return
  error.textContent = ''
  field.disabled = code.disabled = button.disabled = true
  button.textContent = 'Opening your identity…'
  const secret = supplied || code.value
  supplied = code.value = ''
  try { await signIn(secret) }
  catch (e) {
    error.textContent = e instanceof NodeError && e.status === 403
      ? 'Check your access code and invitation link. The signing key may have changed.'
      : e instanceof TypeError && e.message.includes('fetch') ? 'Could not reach this chain. Check the URL and try again.'
      : e instanceof Error ? e.message : 'Unable to open this identity.'
  }
  finally {
    code.value = ''
    field.disabled = code.disabled = button.disabled = false
    method()
    if (session.hidden) code.focus()
  }
}
