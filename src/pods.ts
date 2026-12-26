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
  members: Type.Optional(Type.Array(Type.String())),
  fields: Type.Optional(Type.Object({ name: Type.String(), kind: Type.Number(), details: Type.String() })),
})
export type ContactNetwork = Static<typeof network>
export type ContactEdit = Static<typeof editContact>
export type AddressBook = {
  lookup(handle: string): Promise<string | null>
  list(): Promise<ContactNetwork>
  edit(change: ContactEdit): Promise<void | string>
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
    .action('edit', editContact, Type.String(), async (change, { publish }) => {
      const warning = await current().edit(change)
      await publish('changed', null)
      return warning || ''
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

export type IdentityKey = { handle: string; chain: string; address: string }

const entry = Type.Object({ key: Type.String(), publicKey: Type.String(), name: Type.String(), walletId: Type.String() })
const origin = Type.Union([
  Type.Object({ kind: Type.Literal('direct'), manager: Type.String() }),
  Type.Object({ kind: Type.Literal('resolved'), manager: Type.String(),
    sources: Type.Union([Type.Null(), Type.Array(Type.Object({
      entity: Type.String(), group: Type.String(), role: Type.Optional(Type.String()), active: Type.Union([Type.Boolean(), Type.Null()]),
    }))]) }),
  Type.Object({ kind: Type.Union([Type.Literal('unknown'), Type.Literal('everyone')]) }),
])
export type GroupOrigin = Static<typeof origin>
const group = Type.Object({
  origin,
  name: Type.String(), address: Type.String(), everyone: Type.Boolean(), managedByAdmins: Type.Boolean(),
  kind: Type.Union([Type.Literal('admins'), Type.Literal('access'), Type.Literal('explicit')]),
  members: Type.Union([Type.Array(Type.String()), Type.Null()]),
})
const listedEntry = Type.Object({ ...entry.properties, source: Type.Union([Type.Literal('root'), Type.Literal('personal')]) })
const directory = Type.Object({ rootAvailable: Type.Boolean(), keys: Type.Array(listedEntry), groups: Type.Array(group) })
const associations = Type.Object({
  bindings: Type.Array(Type.Object({ entity: Type.String(), keys: Type.Array(Type.String()) })),
  sets: Type.Array(Type.Object({ name: Type.String(), entities: Type.Array(Type.String()), members: Type.Array(Type.String()) })),
})
const groupRef = Type.Object({ kind: Type.Literal('explicit'), name: Type.String() })
const disclosure = Type.Union([Type.Literal('metadata'), Type.Literal('addresses'), Type.Literal('publicKeys')])
export type Disclosure = Static<typeof disclosure>
const profileFields = Type.Object({ name: Type.String(), description: Type.String(), disclose: disclosure })
const publication = Type.Object({
  available: Type.Boolean(), hasDirectory: Type.Boolean(),
  ...profileFields.properties, keys: Type.Array(Type.Object({ address: Type.String(), publicKey: Type.String() })),
  revision: Type.String(), published: Type.Boolean(), url: Type.String() })
const links = Type.Array(Type.Object({ ...groupRef.properties, url: Type.String() }))
export type GroupRef = Static<typeof groupRef>
const edit = Type.Union([
  Type.Object({ action: Type.Literal('publish'), group: groupRef, revision: Type.String(),
    card: Type.Union([profileFields, Type.Null()]) }),
  Type.Object({ action: Type.Literal('assign'), entity: Type.String(), keys: Type.Array(Type.String()) }),
  Type.Object({ action: Type.Literal('entities'), name: Type.String(), entities: Type.Array(Type.String()), create: Type.Boolean() }),
  Type.Object({ action: Type.Literal('deleteGroup'), name: Type.String() }),
  Type.Object({ action: Type.Literal('create'), name: Type.String(), members: Type.Array(Type.String()) }),
  Type.Object({ action: Type.Literal('member'), name: Type.String(), address: Type.String(), key: Type.String(), remove: Type.Boolean() }),
  Type.Object({ action: Type.Literal('save'), entry, update: Type.Boolean() }),
  Type.Object({ action: Type.Literal('remove'), key: Type.String() }),
])
export type KeyEntry = Static<typeof entry>
export type KeyDirectory = Static<typeof directory>
export type KeyManager = {
  published(groups: GroupRef[]): Promise<Static<typeof links>>
  profile(group: GroupRef): Promise<Static<typeof publication>>
  list(): Promise<KeyDirectory>
  edit(change: Static<typeof edit>): Promise<void>
  resolve(entity: string): Promise<KeyEntry[]>
  associations(): Promise<Static<typeof associations>>
  fromSeed(): Promise<KeyEntry>
  generate(): Promise<KeyEntry>
  local(): Promise<string[]>
  passkey(key: string): Promise<KeyEntry>
}

export function identityKeyPod(key?: IdentityKey, manager?: KeyManager) {
  return Nano.create('mychain.IdentityKey')
    .emit('changed', Type.Null())
    .action('profile', groupRef, publication, ref => manager!.profile(ref))
    .action('published', Type.Array(groupRef), links, refs => manager!.published(refs))
    .action('list', directory, () => manager!.list())
    .action('resolve', Type.String(), Type.Array(entry), entity => manager!.resolve(entity))
    .action('associations', associations, () => manager!.associations())
    .action('local', Type.Array(Type.String()), () => manager!.local())
    .action('passkey', Type.String(), entry, key => manager!.passkey(key))
    .action('fromSeed', entry, () => manager!.fromSeed())
    .action('generate', entry, () => manager!.generate())
    .action('edit', edit, Type.Null(), async (change, { publish }) => {
      await manager!.edit(change)
      await publish('changed', null)
      return null
    })
    .action('current', Type.Object({
      handle: Type.String(), chain: Type.String(), address: Type.String(),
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
  origin, groups: Type.Array(Type.Object({ address: Type.String(), origin })),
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

// Only the selection lives in Nano. Both panels read the same chain directory.
export function keyFilterPod(open?: () => void) {
  return Nano.create('mychain.KeyFilter')
    .state(() => ({ address: '' }))
    .emit('changed', Type.Null())
    .action('selected', Type.String(), ({ state }) => state.address)
    .action('select', Type.String(), Type.Null(), async (address, { state, publish }) => {
      state.address = address
      await publish('changed', null)
      return null
    })
    .action('refresh', Type.Null(), Type.Null(), async (_, { publish }) => {
      await publish('changed', null)
      return null
    })
    .action('open', Type.String(), Type.Null(), async (key, { state, publish }) => {
      state.address = 'key:' + key
      await publish('changed', null)
      open!()
      return null
    })
}

export function groupManagerPod(open?: () => void) {
  return Nano.create('mychain.GroupManager')
    .emit('changed', Type.Null())
    .state(() => ({ address: '' }))
    .action('selected', Type.String(), ({ state }) => state.address)
    .action('open', Type.String(), Type.Null(), async (address, { state, publish }) => {
      state.address = address
      await publish('changed', null)
      open!()
      return null
    })
    .action('refresh', Type.Null(), Type.Null(), async (_, { publish }) => {
      await publish('changed', null)
      return null
    })
}
