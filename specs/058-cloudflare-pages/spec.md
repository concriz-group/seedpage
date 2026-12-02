# Feature Specification: Publish on Cloudflare Pages too

**Feature Branch**: `058-cloudflare-pages`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Publish a site on Cloudflare Pages as well as GitHub Pages: both targets are always offered, for every kind of site, and a site is published on one of them. When putting a site online the person chooses GitHub Pages or Cloudflare Pages; a site can switch to the other host later, and every publish goes to the site's host. Cloudflare is reached with an API token the person creates once (Cloudflare Pages: Edit) and pastes into SeedPage, guided step by step; SeedPage keeps it only on this computer and can forget it. SeedPage makes the Cloudflare Pages project under a free name (<name>.pages.dev), uploads the built site directly, only changed files, and records the address. On Cloudflare the site's response headers (`_headers`: CSP and security headers) take effect, which GitHub Pages ignores; the host choice says so. A site only on this computer still moves first (feature 057). Custom domains later. The list of sites shows the address with its host."

## Background

SeedPage publishes only to GitHub Pages today. The owner's requirement (2026-11-30): both
GitHub Pages and Cloudflare Pages are always offered as choices; each site is published on
one of them, never on both at once. Cloudflare
Pages also applies the security headers SeedPage already writes for every site, which GitHub
Pages ignores; it needs no repository, so a Google Drive site can be published there without
any GitHub account.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Put a site online on Cloudflare Pages (Priority: P1)

A person with a site in Google Drive (or on GitHub) chooses "Put it online" and picks
Cloudflare Pages. The first time, SeedPage walks them through making a Cloudflare token: a
link opens Cloudflare's token page, the steps say which permission to choose and why it is
enough, and the person pastes the token into SeedPage. SeedPage checks it, makes the site's
project under a free name, sends the built site and shows its address
(`<name>.pages.dev`). The next publish of that site sends only what changed.

**Why this priority**: it is the owner's requirement and the whole value of the feature; it
also lets a Drive site go online without a GitHub account.

**Independent Test**: against a fake Cloudflare, publish a Drive site to Cloudflare Pages:
the token is asked once, a project is made, every built file arrives, the address is
recorded; publish again after one page changed: only that page's files are sent.

**Acceptance Scenarios**:

1. **Given** no Cloudflare token kept, **When** the person chooses Cloudflare Pages, **Then** SeedPage shows the steps to make one (link, permission to pick, what it allows) and a field to paste it.
2. **Given** a pasted token without the right permission, or not valid, **When** SeedPage checks it, **Then** it says what is wrong and keeps nothing.
3. **Given** a valid token, **When** the site is published, **Then** a project is made under a free name, the site is reachable at its address, and the address is shown and remembered.
4. **Given** a site published on Cloudflare, **When** one page changes and it is published again, **Then** only the changed files are sent and the address stays the same.
5. **Given** a site on Cloudflare, **When** a visitor opens it, **Then** its pages arrive with the site's security headers.

---

### User Story 2 - Choose the host, and switch later (Priority: P1)

When putting a site online the person picks GitHub Pages or Cloudflare Pages. A site already
online on one can switch to the other later from the same place; from then on every publish
goes to the new host and the site's address becomes the new one.

**Why this priority**: "both always offered" is the requirement; a person who started on one
host must not be stuck there.

**Independent Test**: publish a site to GitHub Pages; switch it to Cloudflare Pages; the next
publish goes only to Cloudflare, the site's address is the `pages.dev` one, and the person is
told what is left on GitHub.

**Acceptance Scenarios**:

1. **Given** the publish choice, **When** the person reads it, **Then** both GitHub Pages and Cloudflare Pages are there, one to pick, each with one sentence on what it gives (GitHub: free, from a public repository; Cloudflare: free, security headers applied, no repository).
2. **Given** a site on GitHub Pages, **When** the person switches it to Cloudflare Pages, **Then** it is published there, its address becomes the Cloudflare one, and publishing no longer goes to GitHub.
3. **Given** a switch, **When** it is done, **Then** the person is told that the old copy stays online at the old address until they remove it themselves, with a link to where it lives.
4. **Given** the first publish on the new host fails, **When** the switch is reported, **Then** the site stays on its old host and nothing changed.

---

### User Story 3 - See and manage where a site is published (Priority: P2)

The list of sites and the editor's publish panel show the site's address with its host. The person can forget the Cloudflare token kept on this computer.

**Why this priority**: the person always knows where the site is; forgetting the token
is part of keeping it safe.

**Independent Test**: a site on Cloudflare shows its address marked Cloudflare in the list and
in the publish panel; forgetting the token removes it and the next Cloudflare publish asks again.

**Acceptance Scenarios**:

1. **Given** a site online, **When** the list of sites is shown, **Then** its address appears marked with its host.
2. **Given** a kept Cloudflare token, **When** the person chooses to forget it, **Then** it is removed from this computer and the next Cloudflare publish asks for one again.

---

### Edge Cases

- A project name already used in the person's Cloudflare account by something else: SeedPage picks the next free name; it never publishes into a project it did not make.
- The project of a site was deleted on Cloudflare by hand: the next publish makes it again under the same name and says so.
- A token revoked or expired: the publish says so and asks for a new one, keeping the site's host.
- A site with more files or bigger files than Cloudflare Pages accepts: the publish stops before sending and names the limit and the files.
- The site's security headers are more than Cloudflare accepts: a warning names the limit (`delivery.md`).
- The token gives access to more than one Cloudflare account: the person picks which one, once.
- A site only on this computer: moving it first still applies (feature 057).
- Publishing from the command line or CI is unchanged by this feature.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Putting a site online MUST offer GitHub Pages and Cloudflare Pages, for Drive sites and GitHub sites alike; the person chooses one.
- **FR-002**: A site's host MUST be remembered; every later publish MUST go to it, and only to it.
- **FR-003**: The person MUST be able to switch a site online to the other host; the old copy is left as it is and the person is told so.
- **FR-004**: The first Cloudflare publish MUST guide the person to make a token with the least permission that works (Cloudflare Pages edit on their account), with a link, the steps and a plain sentence on what it allows.
- **FR-005**: SeedPage MUST check a pasted token before keeping it, keep it only on this computer in an owner-only file, never show it again, and let the person forget it.
- **FR-006**: SeedPage MUST make the site's Cloudflare project under a free name derived from the site's name and remember it; it MUST NOT publish into a project it did not make.
- **FR-007**: A Cloudflare publish MUST send only files that changed since what Cloudflare already holds.
- **FR-008**: On Cloudflare, the site's security headers MUST apply; the host choice MUST say that GitHub Pages does not apply them.
- **FR-009**: A switch MUST take effect only after the first publish on the new host succeeded; until then the site stays on its old host.
- **FR-010**: The list of sites and the publish panel MUST show the site's address with its host.
- **FR-011**: Limits Cloudflare sets (number of files, file size, header rules) MUST be checked before sending, with a message naming the limit.
- **FR-012**: Every new text MUST exist in every interface language.

### Key Entities

- **Host**: where a site's pages are served, one per site: GitHub Pages (a public repository) or Cloudflare Pages (a project in the person's Cloudflare account); its address.
- **Cloudflare connection**: the token kept on this computer and the Cloudflare account it reaches.
- **Cloudflare project**: the site's home on Cloudflare Pages, named once, holding its published deployments.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A person with no Cloudflare connection gets a Drive site online on Cloudflare Pages, token included, in under 10 minutes following only SeedPage's steps.
- **SC-002**: Publishing again after changing one page sends only that page's files and is online in under 1 minute for a site of a few hundred pages.
- **SC-003**: Pages served from Cloudflare carry the site's security headers; a security header check of the published site scores the same as the headers SeedPage writes.
- **SC-004**: 100% of switches leave the site either fully on the new host or unchanged on the old one.
- **SC-005**: No Cloudflare token is ever written outside this computer's owner-only file or shown after it was pasted.

## Assumptions

- Direct upload is used (no Git connection on Cloudflare's side), so Drive sites and private-source GitHub sites publish the same way.
- One Cloudflare account per SeedPage installation; a token reaching several accounts asks which once.
- Custom domains on Cloudflare (and on GitHub Pages) are a later feature.
- The Cloudflare proxy in front of GitHub Pages (`delivery.md` 2b) is not part of this feature.
- Command-line and CI publishing keep their current behavior.
- The person's Cloudflare plan is the free one; its limits are the ones checked.
