import type { AddressBook } from './pods'
import { importCard, kinds, parseCard, profilePath } from './contact-card'
import {
  directoryProfile, getAddress, zeroAddress, Contacts, EntityContacts, NodeError,
  directoryUser, service, type verifyInvitation, keccak256, toBytes,
} from '../platform/host'

export function entityBook({ account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>): AddressBook {
  const { id } = welcome
  const base = new URL(welcome.uri).origin
  const connect = () => service.connectChain({ base, account }, id)
  const resolve = async (handle: string) => {
    const ref = directoryProfile(await directoryUser(base, handle).catch(error => {
      if (error instanceof NodeError && error.status === 404) throw Error('Username not found on this host.')
      throw error
    }))
    if (ref.chain !== welcome.root) throw Error('Contact belongs to another directory.')
    if (ref.owner === welcome.entity) throw Error('You are already at the centre of your network.')
    return ref.owner
  }
  return {
    async list() {
      const chain = await connect()
      const legacy = (await chain.registry.list()).some(entry => entry.name === 'contacts')
        ? (await (await Contacts.read(chain)).list()).map(row => row.label) : []
      const { contacts, links } = await EntityContacts.read(chain)
      return { legacy, links, contacts: contacts.map(row => ({
        ...row, children: [...row.children],
        // The previous contract recorded only a directory handle.
        details: row.details || JSON.stringify({ handle: row.name, profileURL: base + '/u/' + row.name + '/profile.json' }),
      })), self: { entity: welcome.entity, name: '@' + welcome.handle, kind: 0, details: '{}', parent: zeroAddress,
        children: contacts.filter(row => row.parent === zeroAddress).map(row => row.entity) } }
    },
    async edit({ action, target, other, fields }) {
      const chain = await connect()
      if (action === 'removeLegacy') return (await Contacts.open(chain)).unfollow(target)
      if (action !== 'add' && action !== 'update') return EntityContacts.edit(chain, action, getAddress(target), getAddress(other))
      if (!fields || !kinds[fields.kind]) throw Error('Choose an entity type.')
      let name = fields.name.trim()
      const card = parseCard(fields.details)
      // Ordinary names have no directory semantics. Only explicit references perform a lookup.
      let entity = action === 'update' ? getAddress(target) : getAddress('0x' + keccak256(toBytes(crypto.randomUUID())).slice(-40))
      if (action === 'add' && (name.startsWith('@') || /^https?:\/\//i.test(name))) {
        const local = name.startsWith('@')
        const { origin, path, handle } = profilePath(local ? base + '/u/' + name.slice(1).toLowerCase() : name)
        entity = origin === base ? await resolve(handle) : getAddress('0x' + keccak256(toBytes(path)).slice(-40))
        const imported = await importCard(path, handle, !local)
        name = imported.name
        Object.assign(card, imported.card)
        parseCard(JSON.stringify(card))
      }
      await EntityContacts.save(chain, action === 'add' ? 'create' : 'update', entity,
        name, fields.kind, JSON.stringify(card), getAddress(other))
    },
  }
}
