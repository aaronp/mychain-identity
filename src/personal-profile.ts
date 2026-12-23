import type { PersonalProfile } from './pods'
import {
  publishedSigningAddresses, setSigningAddressVisibility, ChainProfile, service, keccak256, toBytes,
  type verifyInvitation, encodeProfile, profileCard, profileFields,
} from '../platform/host'

/** A welcome chain identifies the account. Only its live signer group controls the Profile. */
export function personalProfile({ access, account, welcome }: Awaited<ReturnType<typeof verifyInvitation>>): PersonalProfile {
  const { handle, id } = welcome
  const base = new URL(welcome.uri).origin
  async function load() {
    const profile = await access.profile(handle)
    if (profile.entity !== welcome.entity || profile.keys !== welcome.keys || !await profile.canEdit())
      throw Error('This key no longer controls your profile. Sign in again.')
    const raw = await profile.metadata()
    const fields = profileFields(raw)
    // Preserve earlier public cards. Never take the profile owner from the child admins.
    if (fields.identityChainId && fields.identityChainId !== id)
      throw Error('This profile is linked to another chain. Open that identity to edit it.')
    const chain = fields.identityChainId ? await service.connectChain({ base, account }, id) : undefined
    const legacy = chain && await ChainProfile.inspect(chain)
    const display = legacy?.published ? profileFields(legacy.display) : fields
    const publishDisplay = fields.publishDisplay === true && (!legacy || legacy.published)
    const data = {
      handle, base, address: account.address,
      name: typeof display.name === 'string' ? display.name : handle,
      avatar: typeof display.avatar === 'string' ? display.avatar : '',
      publishDisplay,
      publishAvatar: publishDisplay && !!display.avatar && fields.publishAvatar !== false,
      publishKey: publishedSigningAddresses(raw).includes(account.address),
      revision: keccak256(toBytes(JSON.stringify([raw, legacy]))),
    }
    return { data, profile, raw, fields, legacy, chain }
  }
  return {
    async read() { return (await load()).data },
    async save(change, revision) {
      const card = profileCard(change)
      const { profile, data, fields, raw, legacy, chain } = await load()
      if (revision !== data.revision) throw Error('Profile changed. Reopen it before saving.')
      const publishAvatar = change.publishDisplay && change.publishAvatar && !!card.avatar
      const updateCard = card.name !== data.name || card.avatar !== data.avatar ||
        change.publishDisplay !== data.publishDisplay || publishAvatar !== data.publishAvatar
      const updated = { ...fields }
      if (updateCard) {
        // After editing a legacy card, the signer's own Profile becomes authoritative.
        delete updated.identityChainId
        Object.assign(updated, card, { publishDisplay: change.publishDisplay, publishAvatar })
      }
      const next = setSigningAddressVisibility(encodeProfile(updated), account.address, change.publishKey)
      if (next === raw) return data
      const withdraw = updateCard && legacy?.published && chain
      if (!confirm(['Save @' + handle + ' on ' + base + '?',
        change.publishDisplay ? 'Display name will be public.' : 'Display name will be unlisted.',
        publishAvatar ? 'Avatar will be public.' : 'Avatar will be unlisted.',
        ...(withdraw ? ['This will close the old public card on ' + id + ' before updating your Profile.'] : []),
        change.publishKey ? 'Your signing key will be public.' : 'Your signing key will be unlisted.',
        'Previous versions remain in chain history.'].join('\n'))) throw Error('Cancelled')
      if (await profile.metadata() !== raw) throw Error('Profile changed. Reopen it before saving.')
      if (withdraw && legacy) await ChainProfile.save(withdraw, legacy, { ...card, publishDisplay: false },
        access.root === 'root' ? 'chains' : 'c')
      await profile.setMetadata(next)
      return (await load()).data
    },
  }
}
