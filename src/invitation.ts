// Only unwrap Identity entry points. The caller validates the chain with connectionHints.
export function invitation(url: URL) {
  if (!['/', '/app', '/app/'].includes(url.pathname) || url.username || url.password) return
  if (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return
  const chains = url.searchParams.getAll('chainURL')
  if (chains.length !== 1 || !chains[0]) return
  const joins = url.searchParams.getAll('join')
  const codes = new URLSearchParams(url.hash.slice(1)).getAll('code')
  return {
    chainURL: chains[0],
    code: joins.length === 1 && joins[0] === '1' && codes.length === 1 ? codes[0] : '',
  }
}
