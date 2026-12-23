import type { AddressBook } from './pods'
import {
  directoryProfile, getAddress, zeroAddress, Contacts, EntityContacts, NodeError,
  directoryUser, service, type verifyInvitation,
} from '../platform/host'

export function entityBook({ account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>): AddressBook {
  const { id } = welcome
  const base = new URL(welcome.uri).origin
  const connect = () => service.connectChain({ base, account }, id)
  const resolve = async (handle: string) => {
    const ref = directoryProfile(await directoryUser(base, handle))
    if (ref.chain !== welcome.root) throw Error('Contact belongs to another directory.')
    return ref.owner
  }
  return {
    async list() {
      const chain = await connect()
      const legacy = (await chain.registry.list()).some(entry => entry.name === 'contacts')
        ? (await (await Contacts.read(chain)).list()).map(row => row.label) : []
      return { ...await EntityContacts.read(chain), legacy,
        self: { entity: welcome.entity, handle: welcome.handle, parent: zeroAddress } }
    },
    async edit({ action, target, other }) {
      const chain = await connect()
      if (action === 'removeLegacy') return (await Contacts.open(chain)).unfollow(target)
      if (action !== 'add') return EntityContacts.edit(chain, action, getAddress(target), getAddress(other))
      const handle = target.trim().replace(/^@/, '').toLowerCase()
      const entity = await resolve(handle).catch(error => {
        if (error instanceof NodeError && error.status === 404) throw Error('Username not found on this host.')
        throw error
      })
      if (entity === welcome.entity) throw Error('You are already at the centre of your network.')
      await EntityContacts.add(chain, entity, handle, getAddress(other))
    },
    async resources(handle, entity) {
      if (await resolve(handle) !== entity) throw Error('The directory entry has changed.')
      const path = base + '/u/' + handle
      const available = async (url: string) => (await fetch(url, { method: 'HEAD', credentials: 'omit', redirect: 'error' })).ok ? url : ''
      const [avatar, did] = await Promise.all([available(path + '/avatar/pic.jpg'), available(path + '/id/did.json')])
      return { avatar, did }
    },
  }
}
