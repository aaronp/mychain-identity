import { ChainAccess, KeyGroup, hostingAbi, contract, getAddress, zeroAddress, service, deploymentAccess, deploymentSlot, validChainAlias, type verifyInvitation } from '../platform/host'
import type { MyChains } from './pods'

export function myChains({ access, account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>): MyChains {
  const { handle, entity, root, id } = welcome
  const base = new URL(welcome.uri).origin
  const known = new Map<string, string>()
  type Grant = typeof fetch & { close(): void }
  let grant: { id: string; request: Grant } | undefined
  let generation = 0
  function closeAccess() {
    generation++
    grant?.request.close()
    grant = undefined
  }
  window.addEventListener('pagehide', closeAccess, { once: true })
  const list = async () => {
    const state = await access.personalChains(id)
    if (state.handle !== handle || state.entity !== entity) throw Error('The selected identity changed. Sign in again.')
    known.clear()
    for (const chain of state.chains) if (chain.ready && chain.id !== root) known.set(chain.id, chain.alias || chain.id)
    return { base, handle, balance: state.balance, chains: state.chains }
  }
  async function registry(target: string) {
    if (!known.has(target)) throw Error('Refresh your chain list.')
    const local = base.endsWith('.browser.invalid') && target !== id
    if (local && grant?.id !== target) {
      const { approveChainAccess } = window as Window & { approveChainAccess?: (uri: string) => Promise<Grant> }
      if (!approveChainAccess) throw Error('Update the Local connector to open this chain.')
      closeAccess()
      const pending = generation
      const request = await approveChainAccess(base + '/chains/' + target)
      if (pending !== generation) { request.close(); throw Error('Chain Access closed.') }
      grant = { id: target, request }
    }
    const chain = await service.connectChain({ base, account, fetch: local ? grant!.request : window.fetch.bind(window) }, target)
    if (!chain.access) throw Error('ChainAccess is unavailable on this chain.')
    const acl = { abi: ChainAccess.abi, address: chain.access }
    const admins = await chain.public.readContract({ ...acl, functionName: 'admins' })
    return { chain, acl, admins }
  }
  return {
    list, closeAccess,
    async permissions(target) {
      try {
        const { chain, acl, admins } = await registry(target)
        const [members, defaults, entries] = await Promise.all([
          chain.public.readContract({ address: admins, abi: hostingAbi.KeyGroup, functionName: 'members' }),
          chain.public.readContract({ ...acl, functionName: 'defaults' }),
          chain.public.readContract({ ...acl, functionName: 'all' }),
        ])
        return { signer: account.address, admins, members: [...members], defaults: [...defaults],
          entries: entries.map(({ name, target, readers, writers }) => ({ name, target, readers, writers })) }
      } catch (e) {
        if (grant?.id === target) closeAccess()
        throw e
      }
    },
    async changeAdmin(target, input, remove) {
      const key = getAddress(input.trim())
      if (key === zeroAddress || key === account.address) throw Error('Choose a different, nonzero wallet address.')
      const { chain, admins } = await registry(target)
      const runtime = await chain.public.getCode({ address: admins })
      if (!runtime || runtime === '0x') throw Error('Missing admin group.')
      const group = await chain.at(contract({ name: 'KeyGroup', ...KeyGroup, abi: hostingAbi.KeyGroup, runtime }), admins)
      if (!confirm((remove ? 'Remove ' : 'Grant ') + 'administrator access for ' + key + ' on ' +
          known.get(target) + ' only?\n' + chain.uri + '\nAdministrators can change permissions and deploy contracts.'))
        throw Error('Access change cancelled.')
      const result = remove ? await group.remove(key) : await group.add(key)
      if (result.status !== 'mined') throw Error('reason' in result ? result.reason : result.status)
    },
    async deploy(name) {
      const alias = handle + ':' + name
      if (!validChainAlias(alias)) throw Error('Choose a valid chain name.')
      const state = await list()
      const existing = state.chains.find(c => c.alias === alias)
      if (existing?.ready) throw Error('This chain already exists.')
      const writer = await deploymentAccess(base, account, async () =>
        new Uint8Array(await (await fetch('/app/revm.wasm')).arrayBuffer()))
      const { tokens } = await writer.status()
      if (!tokens || writer.root !== root) throw Error('The host changed. Sign in again.')
      type Plan = { chain: Awaited<ReturnType<typeof writer.prepare>>; root: string; ledger: string }
      const slot = deploymentSlot<Plan>(['personal', base, account.address.toLowerCase(), entity, handle, alias])
      const pending = await slot.load()
      if (pending && (pending.root !== root || pending.ledger !== tokens)) throw Error('The original deployment belongs to another root.')
      if (existing && existing.id !== pending?.chain.id) throw Error('Resume this reservation in the original browser.')
      if (!existing && !state.balance) throw Error('No deploy tokens available. Ask your administrator for more.')
      if (!confirm('Create ' + alias + '? ' + (existing ? 'This resumes the existing reservation.' : 'This costs one deploy token.') +
          ' The current signing key will administer this chain. Anyone with your access code can use it.')) throw Error('Deployment cancelled.')
      const plan = pending ?? { chain: await writer.prepare(crypto.randomUUID()), root, ledger: tokens }
      if (!pending) await slot.save(plan)
      await writer.install(plan.chain, entity, alias)
      await slot.remove(plan)
    },
  }
}
