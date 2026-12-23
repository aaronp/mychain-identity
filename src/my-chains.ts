import { deploymentAccess, deploymentSlot, validChainAlias, type verifyInvitation } from '../platform/host'
import type { MyChains } from './pods'

export function myChains({ access, account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>): MyChains {
  const { handle, entity, root, id } = welcome
  const base = new URL(welcome.uri).origin
  const list = async () => {
    const state = await access.personalChains(id)
    if (state.handle !== handle || state.entity !== entity) throw Error('The selected identity changed. Sign in again.')
    return { base, handle, balance: state.balance, chains: state.chains }
  }
  return {
    list,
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
