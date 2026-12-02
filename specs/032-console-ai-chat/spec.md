# Feature Specification: Talk to an AI in the console

**Feature Branch**: `redesign/core-model` | **Created**: 2026-11-19 | **Status**: Draft

**Input** (owner, 2026-11-19): the idea was always that the CMS's own user, a lay editor,
talks to the AI inside the console, from the side menu; not that a technical person
connects an outside agent. Anyone can download the CMS from Git and run it, so there is
no site owner: each person configures their own keys. The AI helps contribute content and
configure the site; the published site stays static on GitHub Pages or Cloudflare Pages,
with no AI in it. Feature 031 (MCP for outside agents) stays as an alternative for
technical people; nothing of it is removed.

## User Scenarios & Testing

### User Story 1 - Ask for a change in words, approve it, see it (Priority: P1)

An editor opens **AI** in the console's side menu, beside the site they are working on,
and writes "add a FAQ page under About with three questions about booking". The AI reads
the site (pages, templates, the components allowed in each place and their fields),
answers with a plan in plain language ("I will create the page About › FAQ with the
standard template and an accordion with three questions: …") and an **Apply** button.
Nothing changes until the editor clicks it. Then the AI makes the changes, tells what it
did with links to the pages, and the preview shows the changed page.

**Why this priority**: it is the feature: a lay editor gets a change done by asking for
it, staying in control.

**Independent Test**: on the demo site with a scripted AI answer, ask for a page with two
components; the panel shows the plan, nothing is written before Apply; after Apply the
page exists with those components and the preview shows it.

**Acceptance Scenarios**:

1. **Given** a configured key, **When** the editor sends a request, **Then** the AI's
   answer appears in the panel as it is written, and any change comes as a plan with
   **Apply** and **Cancel**.
2. **Given** a plan, **When** the editor clicks **Cancel** or writes a correction,
   **Then** nothing is written and the AI answers the correction with a new plan.
3. **Given** a plan, **When** the editor clicks **Apply**, **Then** each change is made
   through the console's own operations, the panel lists what was done (or what was
   refused and why), and the pages changed refresh in the console and the preview.
4. **Given** a request the site's rules do not allow (a component not allowed in that
   container, a page that already exists), **When** the AI tries it, **Then** it gets the
   console's reason and explains it to the editor in plain words.
5. **Given** a question that changes nothing ("which pages are not translated into
   Spanish?"), **When** the editor asks, **Then** the AI answers from the site without a
   plan or **Apply**.

---

### User Story 2 - Set up my own key, without help (Priority: P1)

The first time a person opens **AI**, the panel explains in a few lines what is needed: a
key from an AI provider, which they create on the provider's site and pay for by use. It
shows the steps for Anthropic (the first provider): a link to the page where keys are
made, what to click, a rough cost per request, then a field to paste the key and a
**Test** button. When the test passes, the chat opens. Later the person can replace or
remove the key, and when more providers exist, choose which one the chat uses.

**Why this priority**: without a key there is no chat; the person is a lay user with no
one else to set it up.

**Independent Test**: with no key, open AI and see the steps; paste a wrong key and get a
clear "this key did not work" after **Test**; paste a good key (or a scripted provider)
and the chat opens; remove it and the steps show again.

**Acceptance Scenarios**:

1. **Given** no key, **When** the person opens AI, **Then** they see the setup steps, not
   the chat.
2. **Given** a pasted key, **When** they click **Test**, **Then** they learn within
   seconds whether it works, and if not, why in plain words (wrong key, no credit, no
   connection).
3. **Given** a saved key, **When** the person looks at the AI settings, **Then** the key is
   shown only as its last characters, with **Replace** and **Remove**.
4. **Given** a saved key, **When** anything is written to Drive, Git, the logs or a
   published site, **Then** the key is never part of it.

---

### User Story 3 - Configure the site by asking (Priority: P2)

A person asks "add a tag Hiking with the Portuguese title Trilhas", "let the sidebar of
the article template take only teasers and text", "rename the site to Senda Travel" or
"create a fragment for the footer contact". The AI plans and, after **Apply**, makes the
change through the same operations the console's settings, templates, tags and fragments
screens use.

**Why this priority**: configuration is the second half of the request; content comes
first because it is what editors do daily.

**Independent Test**: on the demo site, ask for a tag, a site setting and a template
container's allowed components; after Apply the console's screens show each.

**Acceptance Scenarios**:

1. **Given** a configuration request, **When** applied, **Then** it is written by the same
   operation and validation as the console's screen for it, and appears there.
2. **Given** a change only an administrator of the site's Drive folder may make, **When**
   the person's Google access cannot write it, **Then** the AI says so and nothing else
   of the plan is half-done without telling.

---

### User Story 4 - Keep the conversation going, and start over (Priority: P3)

The conversation stays while the person works in the console (switching pages, opening
the preview), so they can say "now do the same for the Spanish page". A **New
conversation** button starts over. Conversations are kept on this computer per site, so
reopening the console shows the last one.

**Why this priority**: follow-ups are natural in a chat; losing them on every click would
make the panel hard to use, but it is not needed for a first useful version.

**Independent Test**: ask for a change, open another page, ask a follow-up that refers to
the first; the AI understands it. Click **New conversation** and the history is gone.

**Acceptance Scenarios**:

1. **Given** a conversation, **When** the person moves around the console, **Then** the
   panel keeps it, and the AI knows which page the person has open.
2. **Given** a conversation, **When** the person clicks **New conversation**, **Then** the
   history is cleared for that site.

### Edge Cases

- No connection, the provider is down or the key runs out of credit: the panel says so
  in plain words and keeps the conversation; nothing is half-applied without a report.
- Google access expired while applying: the same "sign in again" the console shows; the
  report says which changes were made and which were not.
- A plan of many changes where one is refused: the others still run, in order; the report
  lists each with its result; changes are not silently rolled back (Drive's history
  undoes them).
- The editor changes the same page in the console while the AI's plan waits: Apply uses
  the page as it is then; a component that no longer exists is reported as refused.
- The AI proposes deleting a page or component: the plan marks it clearly as a deletion;
  deleted pages go to Drive's trash.
- The AI is asked for code (a new component, CSS, a theme) or to publish: it explains
  that this is not done in the chat (code lives in the site's repository; publishing is
  the person's own button).
- A very large site: the AI reads an outline and only the pages it needs.
- The request is in Portuguese: the AI answers in the language the person writes in;
  the panel's own texts follow the console's language.
- Cost: long conversations cost more; the panel shows a rough cost of the conversation
  so far when the provider reports usage.

## Requirements

### Functional Requirements

- **FR-001**: The console MUST offer a chat panel from its **AI** side-menu entry, for the
  site being worked on, usable without a terminal or any other program.
- **FR-002**: The AI MUST act only through the console's own operations (the ones feature
  031 offers outside agents, plus the configuration operations of FR-008), with the same
  validation and Google access; it MUST NOT change code or themes, and MUST NOT publish.
- **FR-003**: Every change MUST wait for the person's **Apply** on a plan shown in plain
  language; reading the site needs no approval.
- **FR-004**: After Apply, the panel MUST report each change with its result and link to
  the pages changed, and the console and preview MUST show the new state.
- **FR-005**: Each person MUST configure their own provider key in the AI page: paste,
  test, replace, remove; the first provider is Anthropic, and the design MUST let OpenAI,
  Gemini and OpenRouter be added without changing the panel.
- **FR-006**: Keys MUST be stored only on the person's computer with the CMS's local
  settings, readable only by that user; they MUST never be written to Drive, the
  repository, logs, the published site, or shown in full after saving.
- **FR-007**: The setup MUST guide a lay person: what a key is, a link to the provider's
  key page, the steps, a rough cost per request, and errors in plain words.
- **FR-008**: The AI MUST be able to read and, after Apply, change: site settings, tags,
  fragments (create, change their components), template containers' allowed components
  and template layout, through the same operations as the console's screens.
- **FR-009**: The AI MUST know which page the person has open in the console, so "this
  page" means it.
- **FR-010**: Every text of the panel, the setup and the errors MUST be in the locale
  catalogs; the AI answers in the language the person writes in.
- **FR-011**: The conversation MUST be kept per site on this computer until the person
  starts a new one; it MUST never be written to Drive.
- **FR-012**: The published site MUST be unchanged by this feature: no chat, no AI call,
  no key in any published file.
- **FR-013**: The MCP connection for outside agents (feature 031) MUST keep working as an
  alternative on the same AI page.

### Key Entities

- **Provider key**: a provider (anthropic first), its key, when it was last tested; local
  to the computer.
- **Conversation**: per site, the messages of the person and the AI, the plans with their
  state (proposed, applied, cancelled) and the reports of what was done.
- **Plan**: an ordered list of changes, each a console operation with its inputs and a
  plain-language line; applied in order, each with a result.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A person who has never made an API key gets the chat working in under 5
  minutes following only the panel's steps.
- **SC-002**: Asked "create a page X with components A and B under Y" on the Senda site,
  the AI's plan is right and applies with no manual fix in at least 4 of 5 tries.
- **SC-003**: 0 writes happen before **Apply** (verified by tests over every tool that
  writes).
- **SC-004**: 100% of the changes the console refuses are also refused through the chat
  (one implementation of the rules).
- **SC-005**: The key appears in 0 files outside the CMS's local settings and in 0 log
  lines (verified by a test that searches outputs).

## Assumptions

- The local CMS (`npm run cms`) runs on the person's computer and calls the provider from
  there; the browser never holds the key.
- Provider cost is the person's, by use, on their own account; the CMS shows estimates,
  not bills.
- One person per computer, no roles, as the rest of the local CMS; their Google access
  decides what can be written.
- Translation is done by the AI itself in the conversation (it writes the translated
  texts).
- Out of scope: signing in with a consumer subscription (Claude Pro, ChatGPT Plus…) inside
  the CMS, which the providers' terms do not allow; AI on the published site; code, theme
  and CSS changes; publishing from the chat; uploading assets from the chat; providers
  other than Anthropic in the first version (the slot is there).
