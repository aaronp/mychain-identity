// Dependency-free so standalone apps can ship the same link rules as the launcher.
export function credentialRoute(params: URLSearchParams, fragment: URLSearchParams) {
  for (const field of ['chainURL', 'walletURL', 'wallets', 'sign-in', 'signing', 'connect', 'join', 'seed', 'identityId', 'src', 'page']) {
    const values = params.getAll(field)
    if (values.length > 1 || values.some(value => !value.trim())) throw Error('Expected one non-empty ' + field)
  }
  const timing = params.get('sign-in')
  const signing = params.get('signing')
  if (timing && timing !== 'eager' && timing !== 'lazy') throw Error('Unknown sign-in timing.')
  if (signing && signing !== 'wallet' && signing !== 'browser-session') throw Error('Unknown signing method.')
  for (const flag of ['connect', 'join']) {
    if (params.has(flag) && params.get(flag) !== '1') throw Error('Expected ' + flag + '=1')
  }
  if (params.has('code')) throw Error('Access codes cannot be supplied in the query string.')
  const invitation = params.has('join')
  const seed = params.has('seed')
  const codes = fragment.getAll('code')
  if (fragment.has('seed') || (codes.length && (!invitation || codes.length !== 1 || !codes[0]!.trim())))
    throw Error('Expected one access code on an invitation.')
  if (invitation && !params.has('chainURL')) throw Error('An invitation needs a chain URL.')
  const intent = params.has('key') || params.has('allowedKey')
  const wallet = !!(intent || signing || params.has('walletURL') || params.has('connect'))
  if ((invitation && seed) || ((invitation || seed) && (wallet || timing === 'lazy')))
    throw Error('This link asks for two sign-in methods.')
  return { invitation, timing, signing, wallet, seed, supplied: codes.length === 1 } as const
}

/** Read before mounting an app. Scrub secrets even if validation fails. */
export function standaloneRoute(url: URL, supported: readonly ('wallet' | 'invitation' | 'seed')[]) {
  const fragment = new URLSearchParams(url.hash.slice(1))
  const params = new URLSearchParams(url.search)
  if (params.has('seed') || params.has('code') || fragment.has('code') || fragment.has('seed')) {
    url.searchParams.delete('seed')
    url.searchParams.delete('code')
    url.hash = ''
    history.replaceState(null, '', url)
  }
  const route = credentialRoute(params, fragment)
  if (route.signing === 'browser-session') throw Error('This app requires the account itself to sign. Browser sessions are unavailable.')
  if (route.wallet && !supported.includes('wallet')) throw Error('Wallet sign-in is unavailable in this app.')
  if (route.invitation && !supported.includes('invitation')) throw Error('Open this invitation in Identity.')
  if (route.seed && !supported.includes('seed')) throw Error('This app does not accept a seed in a link.')
  return route
}
