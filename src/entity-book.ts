import type { AddressBook } from './pods'
import { importCard, kinds, parseCard, profilePath, publicProfile } from './contact-card'
import {
  directoryProfile, getAddress, zeroAddress, Contacts, EntityContacts, NodeError,
  directoryUser, service, type verifyInvitation, keccak256, toBytes,
} from '../platform/host'

// Remote directory addresses are scoped to the imported origin and handle.
export const remoteContactId = (path: string) => getAddress('0x' + keccak256(toBytes(path)).slice(-40))

export function entityBook({ account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>): AddressBook {
  const { id } = welcome
  const base = new URL(welcome.uri).origin
  const connect = () => service.connectChain({ base, account }, id)
  const lookup = async (handle: string) => {
    if (!/^[a-z0-9-]{1,32}$/.test(handle)) return null
    try {
      const ref = directoryProfile(await directoryUser(base, handle))
      if (ref.chain !== welcome.root) throw Error('Contact belongs to another directory.')
      return ref.owner
    } catch (error) {
      if (error instanceof NodeError && error.status === 404) return null
      throw error
    }
  }
  return {
    async lookup(handle) {
      if (!await lookup(handle)) return null
      return (await publicProfile(base + '/u/' + handle))?.name ?? '@' + handle
    },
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
    async edit({ action, target, other, fields, members = [] }) {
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
        if (origin === base) {
          const owner = await lookup(handle)
          if (!owner) throw Error('Username not found on this host.')
          if (owner === welcome.entity) throw Error('You are already at the centre of your network.')
          entity = owner
        } else entity = remoteContactId(path)
        const imported = await importCard(path, handle, !local)
        name = imported.name
        Object.assign(card, imported.card)
        parseCard(JSON.stringify(card))
      }
      if (members.length && (action !== 'add' || fields.kind !== 1)) throw Error('Choose a new group.')
      const children = [...new Set(members.map(id => getAddress(id)))]
      await EntityContacts.save(chain, action === 'add' ? 'create' : 'update', entity,
        name, fields.kind, JSON.stringify(card), getAddress(other))
      // Each move commits independently. Report partial completion without retrying creation.
      for (const [index, child] of children.entries()) {
        try { await EntityContacts.edit(chain, 'move', child, entity) }
        catch (error) {
          return 'Group created. Moved ' + index + ' of ' + children.length + ' contacts. Check Hierarchy. ' + String(error)
        }
      }
    },
  }
}
