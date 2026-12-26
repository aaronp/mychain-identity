import { GroupProfile, EntityGroups, IndexedDbKeyPersistence, KeyVault, UnlockProvider, english, generateMnemonic, mnemonicToAccount, getAddress, keyDirectory, reviewPermissions, signingAddress,
  requestSeed, simpleWalletKey, privateKeyToAccount, service, workerJson, type verifyInvitation } from '../platform/host'
import { reviewMembership } from './membership-review'
import { remoteContactId } from './entity-book'
import { parseCard, profilePath, remoteSigningKeys } from './contact-card'
import type { AddressBook, KeyManager } from './pods'

// Keep recovery words in the top-level host. Only public material crosses the pod boundary.
async function generate() {
  if (!window.isSecureContext || document.querySelector('dialog[open]')) throw Error('Open Identity securely and close other dialogs.')
  const words = generateMnemonic(english)
  const account = mnemonicToAccount(words)
  const dialog = document.createElement('dialog')
  dialog.style.cssText = 'max-width:min(440px,90vw);border:0;border-radius:16px;padding:24px'
  dialog.innerHTML = `<h2>Back up your new key</h2>
    <p>Write these 12 recovery words down in order. Anyone with them can sign. Identity cannot recover them.</p>
    <p>Use an Ethereum wallet with the standard first account to sign. Only the public key will be saved.</p>
    <strong style="text-transform:none;letter-spacing:normal;font-size:18px"></strong><p style="overflow-wrap:anywhere"></p>
    <button>Cancel</button> <button>I saved the words</button>`
  dialog.querySelector('strong')!.textContent = words
  dialog.querySelector('p:last-of-type')!.textContent = account.address
  const closed = new Promise<void>(resolve => { dialog.onclose = () => resolve() })
  dialog.querySelector('button')!.onclick = () => dialog.close()
  dialog.querySelector<HTMLButtonElement>('button:last-child')!.onclick = () => dialog.close('saved')
  document.body.append(dialog)
  try {
    dialog.showModal()
    await closed
    if (dialog.returnValue !== 'saved') throw Error('Key creation cancelled.')
    return { key: account.address, publicKey: account.publicKey, name: '', walletId: '' }
  } finally { dialog.remove() }
}

export function keyManager({ welcome, account, access }: Awaited<ReturnType<typeof verifyInvitation>>, book: AddressBook): KeyManager {
  const base = new URL(welcome.uri).origin
  const prefix = access.root === 'root' ? 'chains' : 'c'
  const connect = () => service.connectChain({ base, account }, welcome.id)
  const open = async () => keyDirectory(await connect())
  const store = new IndexedDbKeyPersistence('identity-keys-' + welcome.id + '-' + account.address)
  const vault = KeyVault.create(store, UnlockProvider.passkey(store, { rp: { name: 'MyChain Identity' } }))
  window.addEventListener('pagehide', () => vault.lock(), { once: true })
  return {
    generate,
    async fromSeed() {
      if (!window.isSecureContext || document.querySelector('dialog[open]')) throw Error('Open Identity securely and close other dialogs.')
      const signer = privateKeyToAccount(await simpleWalletKey(await requestSeed()))
      return { key: signer.address, publicKey: signer.publicKey, name: '', walletId: '' }
    },
    published: async refs => GroupProfile.published(await connect(), refs, prefix),
    profile: async ref => GroupProfile.preview(await connect(), ref, prefix),
    async associations() {
      const chain = await connect()
      const { bindings, sets } = await EntityGroups.read(chain)
      return { bindings, sets: await Promise.all(sets.map(async set => ({
        ...set, members: await EntityGroups.keys(chain, set.name),
      }))) }
    },
    local: () => vault.list(),
    async passkey(key) {
      if (!window.isSecureContext) throw Error('Open Identity securely to use passkeys.')
      if (['127.0.0.1', '[::1]'].includes(location.hostname)) throw Error('Open Identity on localhost instead of the loopback IP to use a passkey.')
      try {
        const address = key ? getAddress(key) : await vault.generate()
        const scope = await vault.resolve(address, 'Verify signing key')
        return await scope.withSigner(async signer => ({
          key: address, publicKey: signer.publicKey, name: '', walletId: 'Passkey',
        }))
      } finally { vault.lock() }
    },
    async list() {
      const [dir, current] = await Promise.all([open(), access.welcome(welcome.id)])
      if (current.entity !== welcome.entity || current.keys !== welcome.keys) throw Error('Identity changed. Sign in again.')
      const directory = await dir.listForIdentity(current.entry ?? null)
      return { ...directory, rootAvailable: current.entry !== undefined }
    },
    async resolve(entity) {
      const contact = (await book.list()).contacts.find(c => c.entity === entity)
      if (!contact) throw Error('Refresh your contacts.')
      const { handle, profileURL } = parseCard(contact.details)
      if (!handle || !/^[a-z0-9-]{1,32}$/.test(handle)) throw Error('No directory handle.')
      const link = profilePath(profileURL || base + '/u/' + handle)
      if (link.handle !== handle) throw Error('Profile handle changed.')
      let keys: { address: string; publicKey: string }[]
      if (link.origin !== base) {
        if (remoteContactId(link.path) !== getAddress(entity)) throw Error('Remote profile link changed.')
        keys = await remoteSigningKeys(link.path)
      } else {
        const data = await workerJson<{ owner: string; keys: typeof keys }>(base, 'GET', '/u/' + handle + '/keys')
        if (getAddress(data.owner) !== getAddress(entity)) throw Error('Directory owner does not match this contact.')
        keys = data.keys
      }
      return keys.map(({ address, publicKey }) => {
        if (!/^0x04[0-9a-f]{128}$/i.test(publicKey) || signingAddress(publicKey) !== getAddress(address))
          throw Error('Invalid published key.')
        return { key: getAddress(address), name: contact.name, publicKey, walletId: '@' + handle + ' · ' + link.origin }
      })
    },
    async edit(change) {
      const chain = await connect()
      const dir = keyDirectory(chain)
      const confirmWrite = (text: string) => {
        if (!confirm(text + '\n' + welcome.uri)) throw Error('Cancelled.')
      }
      switch (change.action) {
        case 'publish': {
          const { group, revision, card } = change
          const kind = group.kind === 'entity' ? 'entity group' : 'key group'
          confirmWrite(card ? 'Publish ' + kind + ' “' + group.name + '” as “' + card.name + '”?\n' + card.description +
            (card.disclose === 'metadata' ? '\nOnly the display name and description will be public.' :
              '\nAnyone can see current and future signing addresses' +
              (card.disclose === 'publicKeys' ? ' and their saved public keys.' : '.')) :
            'Withdraw the public profile and keys for ' + kind + ' “' + group.name + '”?')
          await GroupProfile.save(chain, group, revision, card, prefix)
          break
        }
        case 'assign': {
          const contact = (await book.list()).contacts.find(c => c.entity === change.entity)
          if (!contact) throw Error('Unknown contact')
          const addresses = change.keys.map(signingAddress)
          const { profileURL } = parseCard(contact.details)
          confirmWrite('Replace signing addresses for ' + contact.name + '?\n' + contact.entity + '\n' +
            (profileURL ? profileURL + '\n' : '') + 'These addresses stay fixed until you change them.\n' +
            (addresses.join('\n') || 'Clear all keys') + '\nEvery entity group containing this contact will change, including public groups.')
          await EntityGroups.assign(chain, getAddress(contact.entity), addresses)
          break
        }
        case 'entities': {
          const ids = change.entities.map(id => getAddress(id))
          const { contacts } = await book.list()
          const names = ids.map(id => (contacts.find(c => c.entity === id)?.name || 'Unknown') + ' · ' + id)
          const published = !change.create && (await GroupProfile.read(chain, { kind: 'entity', name: change.name }, prefix)).published
          confirmWrite('Save entity group ' + change.name + '?\n' + names.join('\n') +
            (published ? '\nThis updates the public signing keys immediately.' : ''))
          await EntityGroups.save(chain, change.name, ids, change.create)
          break
        }
        case 'deleteGroup':
          confirmWrite('Delete entity group ' + change.name + '?')
          await EntityGroups.remove(chain, change.name)
          break
        case 'create':
          confirmWrite('Create group ' + change.name + ' with these signing addresses?\n' + change.members.map(signingAddress).join('\n'))
          await dir.create(change.name, change.members)
          break
        case 'member': {
          const profile = await GroupProfile.read(chain, { kind: 'explicit', name: change.name }, prefix)
          const review = reviewMembership(await reviewPermissions(chain), getAddress(change.address))
          const published = profile.published && profile.disclose !== 'metadata'
          confirmWrite((change.remove ? 'Remove from ' : 'Add to ') + change.name + '?\n' + signingAddress(change.key) + '\n' + review.message +
            (published ? '\nThis updates the public signing keys immediately.' : ''))
          review.check(await reviewPermissions(chain))
          await dir.change(change.name, getAddress(change.address), change.key, change.remove)
          break
        }
        case 'remove':
          confirmWrite('Remove the directory entry? Membership stays the same. Public group profiles will lose any public key stored here.\n' + change.key)
          await dir.remove(getAddress(change.key))
          break
        case 'save': {
          const { entry } = change
          const key = signingAddress(entry.key)
          confirmWrite('Save key metadata on this chain?\n' + entry.name + '\n' + key + '\n' + entry.walletId +
            (!change.update && entry.publicKey !== '0x' ? '\nPublic groups containing this address will also show its public key.' : ''))
          await dir.save({ ...entry, key, publicKey: entry.publicKey as `0x${string}` }, change.update)
        }
      }
    },
  }
}
