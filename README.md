# MyChain Identity

Identity is the personal workspace for a participant invited by [Admin](https://admin.mychain.dev).
The first release uses the access code as the seed for the invited
chain. Use disposable test identities. Anyone with the link and code can act
as that participant.

## My chains

Choose **My chains** to see your deploy tokens and hosted chains. Type
`data` to create `laura:data` as Laura. Each deployment
spends one token. Use **Copy URL** for the permanent URL. If interrupted,
enter the same name in the original browser and choose **Resume**.

Use the URL in any compatible dapp, including as its `chainURL` parameter.
Each chain starts with its own ChainAccess registry and admin group. Only
the deploying signer is added. Permissions and later key changes stay on
the chain where they were made. Use **Chain Access** next to a chain to see
its defaults and contract permissions or add and remove other admin keys.
Local requests a separate connection for each additional chain.

The current signer becomes the new chain's administrator. Anyone who knows
the invitation code can use that key. Changing the key on the welcome
chain later does not update the separate chain. Use disposable keys.

The host needs the signed personal inventory query. Create a fresh test root
with the updated Directory and DeployTokens contracts for namespaced aliases
and deployment by any active member of the identity group.

## Build independently

Use Bun 1.3.13. No platform checkout or wallet service is required to build.

```sh
bun install --frozen-lockfile --ignore-scripts
bun test
bun run dev
```

Open http://localhost:5194. To sign in, paste the invitation link or chain URL and enter the exact seed or passphrase set in Admin. The chain service must allow the Identity origin.

## Try it with the platform

Clone this repo into `workspace/identity` and Admin into `workspace/admin`
in your mychain.dev checkout. Run `bun install` and `make app-deployed` there.
Start each of these commands in a separate terminal.

| Command | Purpose |
| --- | --- |
| `make app-deployment` | Serve the local root on port 1234 |
| `make admin` | Serve Admin at http://127.0.0.1:5193 |
| `make identity` | Serve Identity at http://localhost:5194 |

To prefill the personal chain, run
`make identity CHAIN_URL=http://127.0.0.1:1234/c/laura-chain`.
The printed link includes only the chain URL. Without `CHAIN_URL`, choose a chain at sign-in.

Restart a development listener started before this change to allow the new
origin. A custom listener needs both app origins in `D8A_APP_ORIGIN`.

1. In Admin, use **Add +** to invite Laura. Save the access code separately.
2. Open the invitation link or scan its QR code. For local testing, open the
   link in another browser on the same computer. A phone cannot reach your
   computer through a loopback URL.
3. Check the displayed chain, then enter the access code. The browser derives
   the key locally and checks the invitation and current chain membership.
4. **Profile** opens your own record automatically. Choose **Public** or **Private** for your name, photo and current signing key. Select **Save
   profile** and confirm the changes. **Contacts** saves references to other users’ Entities. **Chain Access**
   shows permissions and group membership. Select a group to filter the panels.
5. Open the profile menu and select **Sign out** to end the session.
   Reopen the link and enter the code to sign back in.

The footer’s **Manage keys** link opens **Keys**. The signed welcome request
returns the current signer’s KeyEntries record from the service root after
verifying the reservation and Entity membership. Keys, Groups and Contacts
share the SDK directory. **Edit → Save to personal chain** explicitly registers the
key in the personal directory. Its label then takes precedence. Removing the
personal entry reveals the root entry again and leaves membership unchanged.
Group profiles publish public key material only from the personal directory.

The app accepts `chainURL` at both `/` and `/app/`. It accepts permanent
`/chains/<id>` URLs and resolves `/c/<alias>` after submission. New invitations
use the chain ID so they survive alias changes. Neither `seed` nor `code` is
accepted from the query string.

Admin’s optional **Unsafe magic link** uses `join=1` and a `#code=…`
fragment. Identity removes the fragment before checking the invitation and
waits for you to choose **Continue with shared access**. An invalid code returns you to manual sign-in.
Treat the original link and QR code like the seed itself. Anyone with a
copy can use it while that key remains active.

## Contacts

In **My profile**, choose **Public** and save. Select **Copy profile
URL** to share the public card. Keep invitation links and access
codes private.

In **Contacts**, enter a name, choose Person, Group or Device, and select
**Add contact**. A plain name creates a local Entity without a directory
lookup. An explicit `@username` looks up a user on your host. A shared
`/u/<username>/profile.json` URL imports the published name, username,
picture and DID links from that host. The host must allow browser access.
Imported names and URLs are a snapshot. The image and keys are loaded
from their URLs and can change.

In the sidebar filter, type a name or `@username`. After a short pause,
Identity checks usernames on your host and shows the public display name
or the handle if the name is private. If no contacts match, click **+ Add**
or press Enter to create a person. Unknown usernames cannot be added.

Contacts fills the workspace. Use **Add contact** or **New group** in the
app bar to open a card. **Edit contact** appears when a contact has focus. Select a contact in
Network, List, Hierarchy or Tree to edit it. **Overview** holds the name,
type, nickname and notes. **Profile & keys** holds public links and the
username. **Details** accepts additional JSON.

In **Hierarchy**, choose a parent or use **+ Add child** to create a new
contact under the current one. **Save changes** writes the fields and parent
together. Move children before deleting a parent. In **Connections**, linking
and unlinking save immediately. **Focus in graph** returns to the network
centred on the selected contact.

The network uses the controlled version of the network example in the
standalone Contacts package. Its graph, layout, Stage and Views run on
personal chain records. Relationships never change another person's
profile or permissions. **Anyone who can read this chain can read notes
and prior versions of the book.** Earlier name-only replicas remain separate.

## Personal profiles

Identity saves the personal Profile on the welcome chain. Its rotating
administrator group controls the contract registered as `identity-profile`.
For a new profile, **Public** is selected by default. Select the pencil
on the avatar to change or remove the photo. Confirming a photo change saves
it immediately with the selected visibility and leaves display name edits
pending. Use **Save profile** for display name or visibility changes. **Private** unlists the display
name, photo and current signing key from public endpoints. Chain readers may
still see the saved data. Profiles with a mix of earlier settings show
**Custom** until you choose a single visibility. The key icon is derived from
the current public key. **Copy key** copies that full key.

Opening the editor makes no writes. Until the first save, Identity reads the
existing directory record or legacy display. Saving closes any linked legacy
public card and installs the personal contract if needed. These are separate
transactions. Subsequent edits take one transaction each.

The host resolves usernames through the root and serves only opted-in fields
from the corresponding welcome chain. Old root records remain in history.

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

`bun run build` produces a static site in `dist/` with the CNAME
`use.mychain.dev`. GitHub Actions runs the tests and build on pull requests.
A successful push to the default branch also deploys to
[use.mychain.dev](https://use.mychain.dev/) through GitHub Pages.
The Pages custom domain is set in the repository settings. The DNS
CNAME for `use` points to `aaronp.github.io`.

The app reuses the Nano workspace, Profile editor, Contacts network views and
ChainAccess tables. Opening Contacts only reads the chain. The first add
installs an EntityContacts contract owned by the signing address. Wallet migration
will need to account for that owner as well as the chain administrator group.
This workspace does not yet rotate keys or issue credentials.

## Explorer

Explorer opens the signed-in welcome chain with the current wallet. It checks
for new blocks every three seconds while visible and displays the latest 100.
Choose a transaction to inspect its receipt, or switch to Events, Helix,
Constellation or City. The sandboxed viewer receives block records only.

Profile saves and contact edits both appear in the welcome chain’s Explorer.
It also shows the latest profile transaction hash from this session.

## Platform integration

In `src/participant.ts`, `workspaceControls: false` hides Nano’s layout
commands in the app bar. Omit it to restore the commands on docked pages.
Contacts uses `fullPage: true` to mount its single pod directly in the
route and put its controls in the shell’s actions slot.

The UI, navigation, session and wallet flow are in `src/`. The host and the
Nano frame use separate browser libraries in `vendor/`. These snapshots
include platform code that is not published on npm. The entry points in
`platform/` are only used to refresh the snapshots.

To update the libraries, run `bun run refresh-sdk` from this repo under
`workspace/identity` after preparing the platform and its sibling
`workspace/local` checkout. This also refreshes the bundled Explorer assets
from Local. Review and commit the generated files together. Run `make e2e-identity` from the
platform root to test onboarding and the workspace against a local host.

## Open a chain in an app

In **My chains**, choose **Open in app** on a ready chain. The app URL
defaults to Credentials on port 5197 during local development. Replace it
with any trusted HTTPS or local app URL that accepts `chainURL`.

For a secondary chain, **Include signing key hint** sends the original
chain ID as `identityId`. The hint lets the app derive the same key when
you enter your code. Changing the app URL clears the checkbox. The link
never includes a code or grants access. **Copy URL** still copies just the
chain address.

## Keys and groups

**Keys** has two Nano panels. Choose a group in **Key groups** to filter
the entries or **All keys** to clear the selection. **Manage** opens Groups.
Choose a membership on a key to expand its group. Select a key in Groups,
Contacts or Chain Access to see it in Keys. When no public key is recorded,
the icon uses the Ethereum address.
Keys, Groups and Chain Access use the SDK’s group inventory. It combines
ChainAccess roles and registered key groups with named `groups/` contracts,
once per address. A key can be a member without a directory entry.
Change `admins` through **My chains → Chain Access**. The ordinary group
editor and publication controls apply only to named personal groups.
Expand either value in a row to see the full public key or Ethereum address.
The copy buttons always copy the complete value. **Edit** changes the name
and wallet ID in place. **Remove** deletes only the personal entry.

**Add** accepts an existing address or uncompressed public key. Its arrow
opens three more options. **From seed** uses the disposable development
seed format from `d8a init`. The host derives the key and sends only public
material to Nano. Anyone with the seed can sign.

Use **Generate** for a new account with 12 recovery words. Store the
words securely before continuing. Only public material goes into the
directory. Restore the first Ethereum account in a compatible wallet to sign.

**Passkey** creates a signing key in this browser’s encrypted vault.
The passkey unlocks that vault. It cannot restore deleted browser data.
Use **Verify passkey** to check that you can still unlock a saved key.
After cancelling registration you can use **Register key** on the browser
key to try again. Use localhost for development. An IP address cannot be
used as the passkey domain. Chain readers can see key names and wallet IDs.

**Contacts → Edit contact → Profile & keys** lets you assign a saved key,
enter a signing address or use **Find published keys**. Identity checks the
local directory owner against the saved entity and verifies the public key
against the signing address. Choose a result explicitly. Changes to these
assignments save separately from edits to the contact card.

**Groups** offers two ways to manage membership.

- **Add group** pins specific signing addresses. The personal chain registers
  the group under `groups/<name>`. Chain admins manage its membership. Each
  additional member takes a separate transaction. If a write fails, check
  the group before adding missing members.
- **Add contact list** stores contact references in `contact-groups`. The
  contact owner manages these groups. Each group accepts 1–32 contacts,
  each with up to 16 local keys. A shared signing address appears once.
  Contacts without keys stay in the group and contribute no addresses.
  Changing a contact’s local keys updates every group containing it.
  Remove the contact from groups and clear assignments before deleting it.

**Contacts → New group** creates a parent in the contact hierarchy. Search
and check existing contacts to move them under the new parent. Selections
survive searches. Each move is a separate transaction. To keep the hierarchy
unchanged, use **Groups → Add contact list**.

Contact hierarchy and links do not grant membership. Neither group type
automatically grants permissions. Removing a key directory entry leaves
memberships, assignments and the browser vault unchanged. Remote key
rotations are not automatically imported.

## Publishing a group

Open **Groups → Publish** on either type of group. Choose a public display
name and description, review the signing addresses and confirm. A new group
starts private. The first publication installs a dedicated Profile and HTTP
API on the identity chain. Both are managed by its administrators. Membership
alone does not authorize someone to publish or edit a profile.

**Manage profile** lets you edit the card, copy links or unpublish. The
profile link ends in `profile.json`. Resolve its relative `keys` field
against that link to read the live signing addresses. Each signing key has
an address and a public key. The value `0x` means only the address is known.
Registering key material in **Keys** makes it available to all published
groups containing that address. Contact cards, entity IDs, key labels and
wallet IDs are excluded from both responses.

Membership changes take effect on the next request. Unpublishing closes
anonymous access to both routes. It cannot erase chain history or copies
others saved. Withdraw an entity group before deleting it. Republishing
the same named set on the same contract reuses its links.
