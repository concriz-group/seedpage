# Feature Specification: Own domain on GitHub Pages

**Feature Branch**: `067-own-domain` (work goes straight to `main`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Publish seedpage.uk on its real domain: the owner's DNS is on Cloudflare and points at GitHub Pages. Put it online must keep a site's own domain instead of replacing it with the github.io address, tell GitHub Pages the domain, and say which DNS records to create. Check that a site kept on GitHub publishes into its own public repository."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publish on my own domain (Priority: P1)

A site owner has bought a domain and wants the site there. They write it in the site
settings ("Address", the `domain` setting) and press Publish with GitHub Pages as the host.
SeedPage keeps that address (it no longer replaces it with `owner.github.io/repo`), builds
the pages for it, tells GitHub Pages the domain, and ends by saying which DNS records to
create at the domain's provider. Once the records exist the site answers on the domain,
with HTTPS.

**Why this priority**: Without it no SeedPage site on GitHub Pages can have its own domain,
and seedpage.uk itself cannot launch.

**Independent Test**: With a fake GitHub, publish a site whose `domain` is
`https://seedpage.uk`: the address stays, the published files hold `CNAME` with
`seedpage.uk`, GitHub is told the domain, and the steps include the DNS records.

**Acceptance Scenarios**:

1. **Given** `domain` is `https://seedpage.uk`, **When** the site is published on GitHub
   Pages, **Then** the site address stays `https://seedpage.uk`, the pages are built for
   the root of that domain, a `CNAME` file holds `seedpage.uk`, GitHub Pages is set to that
   domain, and the result's address is `https://seedpage.uk/`.
2. **Given** an apex domain (`seedpage.uk`), **When** publishing ends, **Then** the person
   reads: four `A` records for the apex to GitHub's addresses and a `CNAME` for `www` to
   `owner.github.io`.
3. **Given** a subdomain (`www.example.com`, `blog.example.com`), **When** publishing ends,
   **Then** the person reads one `CNAME` record from that name to `owner.github.io`.
4. **Given** GitHub has issued the certificate, **When** the site is published, **Then**
   HTTPS is enforced; before that, publishing still succeeds.

---

### User Story 2 - Go back to the GitHub address (Priority: P2)

The owner clears the address setting, or sets it back to the GitHub address. The next
publish uses `owner.github.io/repo` again, removes the domain from GitHub Pages and
publishes no `CNAME`.

**Why this priority**: A domain that expired or was mistyped must not leave the site
redirecting to nowhere.

**Independent Test**: Publish with an own domain, then with an empty `domain`: the second
publish has no `CNAME`, GitHub Pages has no domain, the address is the github.io one.

**Acceptance Scenarios**:

1. **Given** a site published on its own domain, **When** `domain` is emptied and the site
   is published, **Then** the address becomes `https://owner.github.io/repo`, GitHub Pages
   has no custom domain and no `CNAME` file is published.
2. **Given** `domain` is an address with a path (`https://example.com/site`), **When** the
   site is published on GitHub Pages, **Then** publishing stops before anything is sent and
   says that an own domain on GitHub Pages serves the site at its root.

---

### User Story 3 - A site kept on GitHub publishes next to its sources (Priority: P3)

A site whose sources live in a public GitHub repository (as seedpage.uk's) is published:
the pages go to the `docs/` folder of the same repository, its `conf/` and `content/` stay
as they were, and the editor's sync with GitHub keeps working afterwards.

**Why this priority**: It is how seedpage.uk is kept; the code exists but was never run
against the real GitHub.

**Independent Test**: Publish the seedpage.uk site for real at its github.io address, then
edit a page and sync: no conflict, the sources unchanged by the publish.

**Acceptance Scenarios**:

1. **Given** a site kept in a public repository, **When** it is published, **Then** only
   `docs/` changes in the repository and a later sync of the sources succeeds.

### Edge Cases

- The `domain` setting has `www.` or a trailing slash: the host is taken as written
  (`www.example.com`), the slash dropped.
- The setting names a `github.io` or `pages.dev` address: that is the host's own address,
  not an own domain.
- GitHub refuses the domain (taken by another repository): publishing reports GitHub's
  refusal and the address is not changed.
- Cloudflare Pages as host: out of scope; its publish keeps today's behaviour.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Publishing on GitHub Pages MUST read the site's current `domain` before
  writing an address, for sites on Drive and on GitHub alike.
- **FR-002**: An own domain is an `https` (or bare) address at the root of a host that is
  not `github.io` or `pages.dev`. Publishing MUST keep it as the site's address.
- **FR-003**: With an own domain the published files MUST include `CNAME` holding the host,
  and GitHub Pages MUST be set to that host; HTTPS MUST be asked to be enforced, a refusal
  of that alone being no error.
- **FR-004**: Without an own domain, publishing MUST set the github.io address as today and
  clear any custom domain on GitHub Pages.
- **FR-005**: An address with a path MUST stop publishing on GitHub Pages with an error the
  person can read, in every interface language.
- **FR-006**: Publishing with an own domain MUST end with the DNS records to create:
  apex: `A` records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`,
  `185.199.111.153` and `CNAME www` to `owner.github.io`; subdomain: `CNAME` to
  `owner.github.io`. The text is in every interface language.
- **FR-007**: The settings' address hint MUST say that an own domain written there is kept
  when publishing.

### Key Entities

- **Own domain**: the host of the `domain` setting when it is not the host's own address.
- **DNS records**: type, name, value, shown once publishing ends.

## Success Criteria *(mandatory)*

- **SC-001**: seedpage.uk answers on `https://seedpage.uk/` with the site, after the owner
  creates the records SeedPage lists.
- **SC-002**: A publish with an own domain and one without differ only in the address,
  `CNAME` and GitHub's domain setting; every existing publish test passes unchanged.
- **SC-003**: The person needs no other documentation than the publish panel's last step
  to point the domain.

## Assumptions

- The person's DNS provider can create `A` and `CNAME` records (Cloudflare can; its proxy
  is left off until GitHub has the certificate).
- IPv6 (`AAAA`) records are optional and not listed.
- The domain is written in the settings; the publish panel gets no new field.
