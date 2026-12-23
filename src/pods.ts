import { Nano } from '@pritzlaff/nano-core'
import { Type, type Static } from 'typebox'

const contact = Type.Object({ handle: Type.String(), entity: Type.String(), parent: Type.String() })
const network = Type.Object({
  self: contact, contacts: Type.Array(contact), links: Type.Array(Type.Object({ a: Type.String(), b: Type.String() })),
  legacy: Type.Array(Type.String()),
})
const editContact = Type.Object({
  action: Type.Union([Type.Literal('add'), Type.Literal('move'), Type.Literal('connect'),
    Type.Literal('disconnect'), Type.Literal('remove'), Type.Literal('removeLegacy')]),
  target: Type.String(), other: Type.String(),
})
const resources = Type.Object({ avatar: Type.String(), did: Type.String() })
export type ContactNetwork = Static<typeof network>
export type ContactEdit = Static<typeof editContact>
export type AddressBook = {
  list(): Promise<ContactNetwork>
  edit(change: ContactEdit): Promise<void>
  resources(handle: string, entity: string): Promise<Static<typeof resources>>
}

export function addressBookPod(book?: AddressBook) {
  const current = () => {
    if (!book) throw Error('Missing address book')
    return book
  }
  return Nano.create('mychain.AddressBook')
    .emit('changed', Type.Null())
    .action('list', network, () => current().list())
    .action('resources', Type.Object({ handle: Type.String(), entity: Type.String() }), resources,
      ({ handle, entity }) => current().resources(handle, entity))
    .action('edit', editContact, Type.Null(), async (change, { publish }) => {
      await current().edit(change)
      await publish('changed', null)
      return null
    })
}

const settings = Type.Object({
  name: Type.String(), avatar: Type.String(), publishDisplay: Type.Boolean(), publishAvatar: Type.Boolean(), publishKey: Type.Boolean(),
})
const self = Type.Object({
  ...settings.properties, handle: Type.String(), address: Type.String(), base: Type.String(), revision: Type.String(),
})
export type PersonalProfile = {
  read(): Promise<Static<typeof self>>
  save(change: Static<typeof settings>, revision: string): Promise<Static<typeof self>>
}

// No handle, chain or contract selector crosses the frame boundary.
export function personalProfilePod(port?: PersonalProfile) {
  return Nano.create('mychain.PersonalProfile')
    .action('read', self, () => {
      if (!port) throw Error('Missing profile')
      return port.read()
    })
    .action('save', Type.Object({ change: settings, revision: Type.String() }), self, ({ change, revision }) => {
      if (!port) throw Error('Missing profile')
      return port.save(change, revision)
    })
}

export type IdentityKey = { handle: string; chain: string; address: string; handoff: string }

export function identityKeyPod(key?: IdentityKey) {
  return Nano.create('mychain.IdentityKey')
    .action('current', Type.Object({
      handle: Type.String(), chain: Type.String(), address: Type.String(), handoff: Type.String(),
    }), () => {
      if (!key) throw Error('Missing identity')
      return key
    })
}
