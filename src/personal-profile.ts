import type { PersonalProfile } from './pods'
import {
  setSigningAddressVisibility, ChainProfile, service, keccak256, toBytes,
  type verifyInvitation, encodeProfile, profileCard, profileFields,
} from '../platform/host'

/** A welcome chain identifies the account. Only its live signer group controls the Profile. */
export function personalProfile({ access, account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>, onSaved: (hash: string) => void): PersonalProfile {
  const { handle, id } = welcome
  const base = new URL(welcome.uri).origin
  async function load() {
    const profile = await access.profile(handle)
    if (profile.entity !== welcome.entity || profile.keys !== welcome.keys || !await profile.canEdit())
      throw Error('This key no longer controls your profile. Sign in again.')
    const chain = await service.connectChain({ base, account }, id)
    const state = await ChainProfile.identityState(chain)
    const saved = state.raw
    const fields = profileFields(saved || '{}')
    const publishDisplay = !!state.display
    const listed = state.listed
    const data = {
      handle, base, address: account.address, publicKey: account.publicKey,
      firstSave: !['publishDisplay', 'publishAvatar', 'publishSigningAddresses'].some(key => key in fields),
      name: typeof fields.name === 'string' ? fields.name : handle,
      avatar: typeof fields.avatar === 'string' ? fields.avatar : '',
      publishDisplay,
      publishAvatar: publishDisplay && fields.publishAvatar !== false,
      publishKey: listed.includes(account.address),
      revision: keccak256(toBytes(JSON.stringify([saved, state.revision]))),
    }
    return { data, saved, listed, fields, chain, version: state.revision }
  }
  return {
    async read() { return (await load()).data },
    async save(change, revision) {
      const card = profileCard(change)
      const { saved, data, fields, listed, chain, version } = await load()
      if (revision !== data.revision) throw Error('Profile changed. Reopen it before saving.')
      const publishAvatar = change.publishDisplay && change.publishAvatar
      const updated = {
        ...(saved ? fields : {}), publishSigningAddresses: listed,
        ...card, publishDisplay: change.publishDisplay, publishAvatar,
      }
      const next = setSigningAddressVisibility(encodeProfile(updated), account.address, change.publishKey)
      if (next === saved && data.publishDisplay === change.publishDisplay && data.publishKey === change.publishKey) return data
      if (!confirm(['Save @' + handle + ' on your identity chain at ' + welcome.uri + '?',
        change.publishDisplay ? 'Display name will be public.' : 'Display name will be unlisted.',
        ...(card.avatar ? [publishAvatar ? 'Avatar will be public.' : 'Avatar will be unlisted.'] : []),
        change.publishKey ? 'Your signing key will be public.' : 'Your signing key will be unlisted.',
        'Previous versions remain in chain history.'].join('\n'))) throw Error('Cancelled')
      if ((await load()).data.revision !== revision) throw Error('Profile changed. Reopen it before saving.')
      onSaved(await ChainProfile.saveIdentity(chain, saved, next, version))
      return (await load()).data
    },
  }
}
