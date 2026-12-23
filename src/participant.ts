import { Nano } from '@pritzlaff/nano-core'
import { defineApp, directoryPod, hostPod, tablePod, type HostUI, selectionPods, type ChainWorkspace } from '../platform/host'
import { type AddressBook, type PersonalProfile, type IdentityKey, personalProfilePod, identityKeyPod, addressBookPod } from './pods'

/** One verified invitation, one selected chain, no root administration or chain picker. */
export function participantApp(workspace: ChainWorkspace, book: AddressBook, ui: HostUI, key: IdentityKey, personal: PersonalProfile) {
  const appHost = hostPod(ui)
  const { chain, wallet } = selectionPods(workspace, appHost, false, false)
  const profile = personalProfilePod(personal)
  const keys = identityKeyPod(key)
  const contacts = addressBookPod(book)
  const directory = directoryPod(undefined, workspace.tables)
  const permissions = tablePod('Permissions', {}, ['group'])
  const groups = tablePod('Groups', {}, ['group', 'key'])
  const nano = Nano.app('mychain').use({ appHost, chain, wallet, profile, contacts, directory, permissions, groups, keys })
    .subscribe(
      wallet.events.chosen.andThen(chain.actions.walletChanged),
      chain.events.selected.andThen(wallet.actions.select),
      chain.events.point.andThen(directory.actions.follow),
      ...[permissions, groups].flatMap(panel => [
        directory.events.updated.andThen(panel.actions.load),
        panel.events.selected.andThen(appHost.actions.select),
        appHost.events.selection.andThen(panel.actions.filter),
      ]),
    )
  return defineApp({
    id: 'participant', title: 'MyChain', theme: { accent: '#096454' }, nano, home: 'profile', workspaceControls: false,
    profileMenu: { name: key.handle, actions: [{ id: 'logout', label: 'Sign out' }] },
    pages: [
      { id: 'profile', title: 'Profile', icon: 'user', pod: 'profile' },
      { id: 'contacts', title: 'Contacts', icon: 'book', pod: 'contacts', fullPage: true },
      { id: 'access', title: 'Chain Access', icon: 'shield', pod: 'permissions',
        panels: { members: { pod: 'groups' } },
        dock: [[{ slot: 'main', title: 'Permissions', width: 55 }, { slot: 'members', title: 'Key groups', width: 45 }]] },
      { id: 'keys', title: 'Key management', icon: 'key', pod: 'keys' },
    ],
    podViews: { 'mychain/identityKey': 'identity-key', 'mychain/personalProfile': 'identity-profile', 'mychain/addressBook': 'mychain-address-book',
      'mychain/permissions': 'identity-permissions', 'mychain/groups': 'identity-groups' },
  })
}
