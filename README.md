# MyChain Identity

Identity is the personal workspace for a participant invited by [Admin](https://admin.mychain.dev).
The first release uses the temporary access code as the seed for the invited
chain. Use disposable test identities. Anyone with the link and code can act
as that participant.

## Build independently

Use Bun 1.3.13. No platform checkout or wallet service is required to build.

```sh
bun install --frozen-lockfile --ignore-scripts
bun test
bun run dev
```

Open http://127.0.0.1:5194. To sign in, supply the URL and temporary code
from an invitation. The chain service must allow the Identity origin.

## Try it with the platform

Clone this repo into `workspace/identity` and Admin into `workspace/admin`
in your mychain.dev checkout. Run `bun install` and `make app-deployed` there.
Start each of these commands in a separate terminal.

| Command | Purpose |
| --- | --- |
| `make app-deployment` | Serve the local root on port 1234 |
| `make admin` | Serve Admin at http://127.0.0.1:5193 |
| `make identity` | Serve Identity at http://127.0.0.1:5194 |

Restart a development listener started before this change to allow the new
origin. A custom listener needs both app origins in `D8A_APP_ORIGIN`.

1. In Admin, use **Add +** to invite Laura. Save the temporary code separately.
2. Open the invitation link or scan its QR code. For local testing, open the
   link in another browser on the same computer. A phone cannot reach your
   computer through a loopback URL.
3. Check the displayed chain, then enter the temporary code. The browser derives
   the key locally and checks the invitation and current chain membership.
4. **Profile** opens your own record automatically. Choose whether to share
   your name, include a photo or list the current signing key. Select **Save
   profile** and confirm the changes. **Contacts** saves references to other users’ Entities. **Chain Access**
   shows permissions and group membership. Select a group to filter the panels.
5. Open the profile menu and select **Sign out** to end the session.
   Reopen the link and enter the code to sign back in.

The footer’s **Update your key** link opens **Key management**. Check the
signing address before continuing to the MyChain wallet replacement flow.
For local testing, run `make app OPEN=0` on port 5174. Only the chain URL
and invitation flag pass to MyChain. Enter the code again there. After
replacement, use the personal wallet in MyChain. The seed will no longer
open Identity, and existing Contacts do not transfer to the new key.

The app accepts `chainURL` at both `/` and `/app/`. It accepts permanent
`/chains/<id>` URLs and resolves `/c/<alias>` after submission. New invitations
use the chain ID so they survive alias changes. Neither `seed` nor `code` is
accepted from the query string.

Admin’s optional **Unsafe magic link** uses `join=1` and a `#code=…`
fragment. Identity removes the fragment before checking the invitation and
attempts sign-in once. An invalid code returns you to manual sign-in.
Treat the original link and QR code like the seed itself. Anyone with a
copy can use it while that key remains active.

## Contacts

Enter a username such as `@sam` on the same host. Identity resolves it
through the directory and saves the root Entity address on your personal
chain. People who can read that chain can see your contact network.

- **Network** shows the selected person and their connections. Select two
  contacts using the card and the related contact picker, then use **Link
  contacts** or **Unlink contacts**.
- **Hierarchy** and **Tree** use the parent you chose. Select a contact and
  use **Move** to reorganize them. Move children before removing a parent.
- **List** shows the same people. Selecting someone checks their directory
  entry and shows links for their published avatar and DID document.

Relationships describe your own address book. They do not change the root
Entity’s parent or grant access. Earlier name-only contacts remain separate
until you add their verified usernames. Removing an entry only affects your
book.

## Personal profiles

The invitation's root EntityInstaller creates a Profile for each participant.
The Profile's own key group controls edits. The welcome chain identifies
the account, and chain administrators do not inherit profile access. Opening
the editor makes no writes. Editing an older chain-wide display asks before
closing that public card and moving its display to the owner's Profile.
Those two operations are on separate chains.

For a participant named Laura, the chain host serves these public resources.

| Path | Contents |
| --- | --- |
| `/u/laura/avatar/pic.jpg` | Opted-in upload, cropped to a square and resized in the browser to at most 192 px. Linked images stay on their original host. |
| `/u/laura/id/did.json` | [did:web](https://w3c-ccg.github.io/did-method-web/) document for `did:web:cloud.mychain.dev:u:laura:id` when served from `cloud.mychain.dev` |
| `/u/laura/id` | Same document as the standard resolution path |

Only registered signing keys explicitly listed on the Profile and still in
its group appear. Unpublished resources return 404. Withdrawal changes the
current response. Prior blocks and downloaded copies may retain the data.

For independent profiles on a shared chain, use
`WalletProfile.installForSigner(node, signer, label)` from `@mychain/sdk/service`.
After provisioning the factory, a single `Contracts.install` creates the group,
Profile, public fields and HttpApi. The returned `publication.publish(jpeg, key)`
accepts JPEG bytes and the signer's uncompressed public key. Pass `0x` to
withdraw a field. The API exposes only `avatar` and `keys` at
`/c/<chain>/api/profile-<label>/` on a folder host. Chain-local labels do
not reserve directory handles or create a hosted DID.

## Build and host

`bun run build` produces a static site in `dist/`. Serve that
directory at the root of `https://use.mychain.dev`. It includes a CNAME file.
Configure the hosting provider, HTTPS and DNS separately. Publish the site
before rolling out an Admin build that points to it. To retain the previous
invitation destination during testing, set `INVITE_ORIGIN=https://mychain.dev`
when building Admin with `make admin-build`.

The app reuses the Nano workspace, Profile editor, Contacts network views and
ChainAccess tables. Opening Contacts only reads the chain. The first add
installs an EntityContacts contract owned by the signing address. Wallet migration
will need to account for that owner as well as the chain administrator group.
This workspace does not yet rotate keys or issue credentials.

## Platform integration

The UI, navigation, session and wallet flow are in `src/`. The host and the
Nano frame use separate browser libraries in `vendor/`. These snapshots
include platform code that is not published on npm. The entry points in
`platform/` are only used to refresh the snapshots.

To update the libraries, run `bun run refresh-sdk` from this repo under
`workspace/identity` after preparing the platform as above. Review and
commit the two generated files together. Run `make e2e-identity` from the
platform root to test onboarding and the workspace against a local host.
