# Feature Specification: AI agents edit the site through MCP

**Feature Branch**: `redesign/core-model` | **Created**: 2026-11-19 | **Status**: Draft

**Input** (owner, 2026-11-19): an entry in the console's side menu to connect an AI agent
(Claude, Codex, Antigravity, Gemini, OpenRouter…), ideally with the person's own
subscription, so they can ask in a chat for changes and the agent makes them on the site,
based on the components, settings and so on that exist. Decided in the conversation: the
CMS on the person's computer (`npm run cms`) offers its author operations as an MCP server,
which the agent the person already uses connects to; a chat inside the CMS with an API key
comes later and reuses the same tools.

## User Scenarios & Testing

### User Story 1 - Ask an agent for a change, see it on the site (Priority: P1)

The person has the CMS running and their agent (Claude Desktop, Claude Code, Codex, Gemini
CLI, Antigravity or any agent that speaks MCP) connected to it. In the agent's chat they
write "add a FAQ page under About with three questions about booking". The agent reads
the site (its pages, templates, the components it may use there and their fields),
proposes what it will do, and after the person agrees it creates the page and its
components. The console and the preview show the new page as if the person had made it.

**Why this priority**: it is the feature: a change asked for in words, made with the
site's own components and rules.

**Independent Test**: on the demo site, an MCP client lists the tools, reads the site,
creates a page with two components and changes one field; the console then shows the page
with those components and values.

**Acceptance Scenarios**:

1. **Given** a connected agent, **When** it asks for the site's outline, **Then** it gets
   the languages, the page tree, the templates and, per template container, the
   components allowed there with their fields and variants.
2. **Given** a page, **When** the agent reads it, **Then** it gets every container with its
   components (id, type, variants, field values, layout) and the page's properties.
3. **Given** a request to add a component the policy does not allow in that container,
   **When** the agent tries, **Then** it is refused with the same reason the console
   gives, and nothing is written.
4. **Given** a write, **When** it is done, **Then** the console, on its next reading of the
   site, shows it, and the Doc's version history in Drive has it.

---

### User Story 2 - Connect an agent from the console (Priority: P1)

The person opens **AI** in the console's side menu. It says whether agents may connect,
shows the address and the key, and, per agent (Claude Desktop, Claude Code, Codex, Gemini
CLI, Antigravity, other), the exact text or command to paste, with a copy button. The
person can turn agent access off, and make a new key, which disconnects agents using the
old one.

**Why this priority**: without it the person cannot connect anything; with it, connecting
is a copy and a paste.

**Independent Test**: open AI, copy the Claude Code command, run it, and the agent lists
the CMS tools; make a new key and the same agent is refused until it gets the new one.

**Acceptance Scenarios**:

1. **Given** agent access is off (the default), **When** the person turns it on, **Then**
   a key is made and the address, key and instructions show.
2. **Given** a connected agent, **When** the person makes a new key or turns access off,
   **Then** the agent's next request is refused.
3. **Given** a request without the key, with a wrong key or from another computer,
   **When** it reaches the CMS, **Then** it is refused and nothing is read or written.

---

### User Story 3 - Safe by design: plan first, undo later (Priority: P2)

The agent is told by the CMS (in the server's instructions and the tools' descriptions)
to read before writing, to present a plan of the changes and wait for the person's
agreement, and never to delete without being asked. Every change is a normal edit of the
site's Docs and Sheets, so Drive's version history can bring back any earlier state, and
pages go to Drive's trash, not away.

**Why this priority**: agents make mistakes; the person must stay in control and be able
to undo.

**Independent Test**: read the server's instructions and tool descriptions as an agent
gets them; delete a page through the tools and find it in Drive's trash.

**Acceptance Scenarios**:

1. **Given** an agent connecting, **When** it starts, **Then** it receives instructions to
   plan first, ask before writing and say what it changed.
2. **Given** a tool that deletes, **When** the agent lists the tools, **Then** that tool is
   marked as destructive, so agents that ask before such tools do.

---

### User Story 4 - Translate and lay out through the agent (Priority: P3)

The person asks "make the Spanish version of the Peru trip and translate it" or "put the
two teasers side by side on tablets". The agent makes the page in the other language (a
copy, as the console does), changes its texts to the translation, and sets the
components' columns per screen size.

**Why this priority**: it reuses tools of story 1 for two frequent tasks the console
already supports; it is what makes translations practical without a translation service.

**Independent Test**: through the tools, make `/es/x/` from `/en/x/`, change its title
and one text, and set a component to half width on tablets; the preview shows both.

**Acceptance Scenarios**:

1. **Given** a page in English and a Spanish home, **When** the agent translates the page,
   **Then** `/es/<same place>/` exists, as with the console's **Create**.
2. **Given** a component, **When** the agent sets its columns for a screen size, **Then**
   the page's layout has that span, as the console's layout mode writes it.

### Edge Cases

- The CMS is not running: the agent cannot connect; the instructions say to start it
  first.
- The site is not loaded yet or Google access expired: the tools answer with the same
  error the console shows (sign in again), not a crash.
- Two writes at once (the person in the console and the agent): each is a separate edit
  of Drive, as two console tabs are today; the last one wins for the same field.
- A site the person cannot write to: the writes are refused by Drive and the agent is told
  why.
- A large site (hundreds of pages, 500 fragments): the outline lists pages and fragments
  by address and title only; details come per page.
- An agent asks for something that is code (a new component, CSS, a theme): there is no
  tool for it; the instructions say this is done in the site's code repository.
- Text values with markup: the same rules (allowed tags, escaping) apply as in the
  console; nothing an agent sends reaches the published HTML unescaped.

## Requirements

### Functional Requirements

- **FR-001**: The CMS on the person's computer MUST offer an MCP server on the same local
  service, reachable only from this computer.
- **FR-002**: Agent access MUST be off until the person turns it on in the console; it
  MUST require its own key, separate from the browser's keys, which the person can
  replace at any time.
- **FR-003**: The tools MUST read: the list of sites; a site's outline (languages, page
  tree, templates with their containers and allowed components, component fields and
  variants, fragments, tags, asset folders, settings); one page with its containers,
  components and properties; one fragment.
- **FR-004**: The tools MUST write, through the same operations the console uses and with
  the same validation: create a page, translate a page into another language, insert,
  change, move and remove a component, set a component's columns per screen size,
  change a page's properties, delete a page (to Drive's trash).
- **FR-005**: A refused write MUST return the console's reason (as text in the agent's
  language when the CMS has it, else English) and MUST write nothing.
- **FR-006**: The server MUST give the agent instructions: what the CMS is, read before
  writing, propose a plan and wait for agreement, use only the components allowed, report
  what changed with the page addresses; and say that code changes are out of reach.
- **FR-007**: Each tool MUST say whether it only reads or writes, and deleting tools MUST
  be marked destructive.
- **FR-008**: The console MUST have an **AI** entry in its side menu showing: whether
  access is on, the address, the key (hidden until asked, with copy), instructions for
  Claude Desktop, Claude Code, Codex, Gemini CLI, Antigravity and a generic MCP client,
  and buttons to turn access on or off and to make a new key.
- **FR-009**: Every text of the AI page and every tool error shown to the person MUST be
  in the locale catalogs.
- **FR-010**: Nothing the agent sends may run as code or reach published pages unescaped;
  the tools only change content and configuration in Drive.

### Key Entities

- **Agent access**: on or off, and its key; kept with the CMS's other local settings on
  this computer, never in Drive or the repository.
- **Tool**: a named operation with a description, its input fields and whether it reads,
  writes or deletes; one per console operation listed in FR-003 and FR-004.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A person who has never used MCP connects Claude Code or Claude Desktop to the
  CMS from the AI page in under 3 minutes.
- **SC-002**: Asked "create a page X with components A and B under Y", an agent completes
  it with no manual fix in at least 4 of 5 tries on the Senda site.
- **SC-003**: 100% of the writes the console refuses are also refused through the tools
  (same rules, one implementation).
- **SC-004**: With access off or a wrong key, 0 requests read or write anything.

## Assumptions

- The person's agent supports MCP over a local HTTP address (Claude Desktop through its
  connector settings or a bridge command, Claude Code, Codex, Gemini CLI and Antigravity
  do); agents that only support a local command get a small bridge command from the CMS.
- One person per computer, as the rest of the local CMS: no roles; the person's Google
  access decides what can be written.
- Translation is done by the agent itself (it writes the translated texts); no
  translation service is called by the CMS.
- Out of scope: a chat inside the CMS with an API key (Anthropic, OpenAI, Gemini,
  OpenRouter), which will reuse these tools; signing in with a consumer subscription
  inside the CMS, which the providers' terms do not allow; templates, fragments' content
  editing beyond reading, tags, assets upload and site settings writes (later stories).
