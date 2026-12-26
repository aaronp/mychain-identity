import { Nano } from '@pritzlaff/nano-core'
import { defineApp, directoryPod, hostPod, tablePod, type HostUI, selectionPods, type ChainWorkspace } from '../platform/host'
import { keyFilterPod, groupManagerPod, historyPod, type HistoryReader, myChainsPod, type MyChains, type AddressBook, type PersonalProfile, type IdentityKey, type KeyManager, personalProfilePod, identityKeyPod, addressBookPod } from './pods'

/** One verified invitation, one selected chain, no root administration or chain picker. */
export function participantApp(workspace: ChainWorkspace, book: AddressBook, ui: HostUI, key: IdentityKey, personal: PersonalProfile, deployments: MyChains, history: HistoryReader, manager: KeyManager) {
  const appHost = hostPod(ui)
  const { chain, wallet } = selectionPods(workspace, appHost, false, false)
  const profile = personalProfilePod(personal)
  const keys = identityKeyPod(key, manager)
  const myChains = myChainsPod(deployments)
  const contacts = addressBookPod(book)
  const directory = directoryPod(undefined, workspace.tables)
  const permissions = tablePod('Permissions', {}, ['group'])
  const groups = tablePod('Groups', {}, ['group', 'key'])
  const keyGroups = groupManagerPod(() => ui.navigation?.open('groups'))
  const keyFilter = keyFilterPod(() => ui.navigation?.open('keys'))
  const nano = Nano.app('mychain').use({ appHost, chain, wallet, profile, contacts, myChains, explorer: historyPod(history), directory, permissions, groups, keys, keyGroups, keyFilter })
    .subscribe(
      keys.events.changed.andThen(keyGroups.actions.refresh),
      keys.events.changed.andThen(keyFilter.actions.refresh),
      groups.events.changed.andThen(keyFilter.actions.refresh),
      groups.events.changed.andThen(keyGroups.actions.refresh),
      contacts.events.changed.andThen(keyGroups.actions.refresh),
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
      { id: 'profile', title: 'Profile', icon: 'user', pod: 'profile', fullPage: true },
      { id: 'contacts', title: 'Contacts', icon: 'book', pod: 'contacts', fullPage: true },
      { id: 'keys', title: 'Keys', icon: 'key', pod: 'keys',
        panels: { filter: { pod: 'keyFilter' } },
        dock: [[{ slot: 'main', title: 'Keys', width: 70 }, { slot: 'filter', title: 'Key groups', width: 30 }]] },
      { id: 'groups', title: 'Groups', icon: 'users', pod: 'keyGroups', fullPage: true },
      { id: 'chains', title: 'My chains', icon: 'database', pod: 'myChains', fullPage: true },
      { id: 'explorer', title: 'Explorer', icon: 'search', pod: 'explorer', fullPage: true },
      { id: 'access', title: 'Chain Access', icon: 'shield', pod: 'permissions',
        panels: { members: { pod: 'groups' } },
        dock: [[{ slot: 'main', title: 'Permissions', width: 55 }, { slot: 'members', title: 'Key groups', width: 45 }]] },
    ],
    podViews: { 'mychain/keyFilter': 'identity-key-filter', 'mychain/groupManager': 'identity-directory', 'mychain/identityHistory': 'identity-explorer', 'mychain/myChains': 'identity-chains', 'mychain/identityKey': 'identity-key', 'mychain/personalProfile': 'identity-profile', 'mychain/addressBook': 'mychain-address-book',
      'mychain/permissions': 'identity-permissions', 'mychain/groups': 'identity-groups' },
  })
}
