import { Nano } from '@pritzlaff/nano-core'
import { Type, type Static } from 'typebox'

const contact = Type.Object({
  entity: Type.String(), name: Type.String(), kind: Type.Number(), details: Type.String(),
  parent: Type.String(), children: Type.Array(Type.String()),
})
const network = Type.Object({
  self: contact, contacts: Type.Array(contact), links: Type.Array(Type.Object({ a: Type.String(), b: Type.String() })),
  legacy: Type.Array(Type.String()),
})
const editContact = Type.Object({
  action: Type.Union([Type.Literal('add'), Type.Literal('update'), Type.Literal('move'), Type.Literal('connect'),
    Type.Literal('disconnect'), Type.Literal('remove'), Type.Literal('removeLegacy')]),
  target: Type.String(), other: Type.String(),
  fields: Type.Optional(Type.Object({ name: Type.String(), kind: Type.Number(), details: Type.String() })),
})
export type ContactNetwork = Static<typeof network>
export type ContactEdit = Static<typeof editContact>
export type AddressBook = {
  lookup(handle: string): Promise<string | null>
  list(): Promise<ContactNetwork>
  edit(change: ContactEdit): Promise<void>
}

export function addressBookPod(book?: AddressBook) {
  const current = () => {
    if (!book) throw Error('Missing address book')
    return book
  }
  return Nano.create('mychain.AddressBook')
    .emit('changed', Type.Null())
    .action('lookup', Type.String(), Type.Union([Type.String(), Type.Null()]), handle => current().lookup(handle))
    .action('list', network, () => current().list())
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
  ...settings.properties, publicKey: Type.String(), firstSave: Type.Boolean(), handle: Type.String(), address: Type.String(), base: Type.String(), revision: Type.String(),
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

const inventory = Type.Object({
  handle: Type.String(), base: Type.String(), balance: Type.Number(),
  chains: Type.Array(Type.Object({ id: Type.String(), alias: Type.String(), welcome: Type.Boolean(), ready: Type.Boolean() })),
})
const permissions = Type.Object({
  signer: Type.String(), admins: Type.String(), members: Type.Array(Type.String()),
  defaults: Type.Array(Type.String()),
  entries: Type.Array(Type.Object({ name: Type.String(), readers: Type.String(), writers: Type.String(), target: Type.String() })),
})
export type MyChains = {
  closeAccess(): void
  permissions(id: string): Promise<Static<typeof permissions>>
  changeAdmin(id: string, key: string, remove: boolean): Promise<void>
  list(): Promise<Static<typeof inventory>>
  deploy(name: string): Promise<void>
}

export function myChainsPod(chains?: MyChains) {
  return Nano.create('mychain.MyChains')
    .action('closeAccess', Type.Null(), () => { chains!.closeAccess(); return null })
    .action('permissions', Type.String(), permissions, id => chains!.permissions(id))
    .action('changeAdmin', Type.Object({ id: Type.String(), key: Type.String(), remove: Type.Boolean() }), Type.Null(),
      async ({ id, key, remove }) => { await chains!.changeAdmin(id, key, remove); return null })
    .action('list', inventory, () => chains!.list())
    .action('deploy', Type.String(), Type.Null(), async name => {
      await chains!.deploy(name)
      return null
    })
}

// The frame can request a window of the signed-in chain only.
const historyWindow = Type.Object({
  id: Type.String(), name: Type.String(), height: Type.Number(), records: Type.Array(Type.Unknown()),
  profileTx: Type.String(),
})
export type HistoryReader = (after: number) => Promise<Static<typeof historyWindow>>
export function historyPod(read?: HistoryReader) {
  return Nano.create('mychain.IdentityHistory')
    .action('window', Type.Integer({ minimum: 0 }), historyWindow, after => read!(after))
}
