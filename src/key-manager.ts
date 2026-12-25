import { GroupProfile, EntityGroups, IndexedDbKeyPersistence, KeyVault, UnlockProvider, english, generateMnemonic, mnemonicToAccount, getAddress, keyDirectory, signingAddress,
  service, workerJson, type verifyInvitation } from '../platform/host'
import { parseCard } from './contact-card'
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
    published: async refs => GroupProfile.published(await connect(), refs, prefix),
    profile: async ref => GroupProfile.read(await connect(), ref, prefix),
    associations: async () => EntityGroups.read(await connect()),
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
    list: async () => (await open()).list(),
    async resolve(entity) {
      const contact = (await book.list()).contacts.find(c => c.entity === entity)
      if (!contact) throw Error('Refresh your contacts.')
      const { handle } = parseCard(contact.details)
      if (!handle || !/^[a-z0-9-]{1,32}$/.test(handle)) throw Error('No local directory handle.')
      const data = await workerJson<{ owner: string; keys: { address: string; publicKey: string }[] }>(
        base, 'GET', '/u/' + handle + '/keys')
      if (getAddress(data.owner) !== getAddress(entity)) throw Error('Directory owner does not match this contact.')
      return data.keys.map(({ address, publicKey }) => {
        if (!/^0x04[0-9a-f]{128}$/i.test(publicKey) || signingAddress(publicKey) !== getAddress(address))
          throw Error('Invalid published key.')
        return { key: getAddress(address), name: contact.name, publicKey, walletId: '@' + handle }
      })
    },
    async edit(change) {
      const dir = await open()
      const confirmWrite = (text: string) => {
        if (!confirm(text + '\n' + welcome.uri)) throw Error('Cancelled.')
      }
      switch (change.action) {
        case 'publish': {
          const { group, revision, card } = change
          const kind = group.kind === 'entity' ? 'entity group' : 'key group'
          confirmWrite(card ? 'Publish ' + kind + ' “' + group.name + '” as “' + card.name + '”?\n' + card.description +
            '\nAnyone can see the profile, current and future signing addresses and their registered public keys.' :
            'Withdraw the public profile and keys for ' + kind + ' “' + group.name + '”?')
          await GroupProfile.save(await connect(), group, revision, card, prefix)
          break
        }
        case 'assign': {
          const contact = (await book.list()).contacts.find(c => c.entity === change.entity)
          if (!contact) throw Error('Unknown contact')
          const addresses = change.keys.map(signingAddress)
          confirmWrite('Replace signing addresses for ' + contact.name + '?\n' + contact.entity + '\n' +
            (addresses.join('\n') || 'Clear all keys') + '\nEvery entity group containing this contact will change, including public groups.')
          await EntityGroups.assign(await connect(), getAddress(contact.entity), addresses)
          break
        }
        case 'entities': {
          const ids = change.entities.map(id => getAddress(id))
          const { contacts } = await book.list()
          const names = ids.map(id => (contacts.find(c => c.entity === id)?.name || 'Unknown') + ' · ' + id)
          const published = !change.create && (await GroupProfile.read(await connect(), { kind: 'entity', name: change.name }, prefix)).published
          confirmWrite('Save entity group ' + change.name + '?\n' + names.join('\n') +
            (published ? '\nThis updates the public signing keys immediately.' : ''))
          await EntityGroups.save(await connect(), change.name, ids, change.create)
          break
        }
        case 'deleteGroup':
          confirmWrite('Delete entity group ' + change.name + '?')
          await EntityGroups.remove(await connect(), change.name)
          break
        case 'create':
          confirmWrite('Create group ' + change.name + ' with these signing addresses?\n' + change.members.map(signingAddress).join('\n'))
          await dir.create(change.name, change.members)
          break
        case 'member': {
          const published = (await GroupProfile.read(await connect(), { kind: 'explicit', name: change.name }, prefix)).published
          confirmWrite((change.remove ? 'Remove from ' : 'Add to ') + change.name + '?\n' + signingAddress(change.key) + '\nGroup ' + change.address +
            (published ? '\nThis updates the public signing keys immediately.' : ''))
          await dir.change(change.name, getAddress(change.address), change.key, change.remove)
          break
        }
        case 'remove':
          confirmWrite('Remove the directory entry only?\n' + change.key)
          await dir.remove(getAddress(change.key))
          break
        case 'save': {
          const { entry } = change
          const key = signingAddress(entry.key)
          confirmWrite('Save key metadata on this chain?\n' + entry.name + '\n' + key + '\n' + entry.walletId)
          await dir.save({ ...entry, key, publicKey: entry.publicKey as `0x${string}` }, change.update)
        }
      }
    },
  }
}
