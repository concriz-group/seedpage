# Basic edition: an installer, a wizard and starter sites

Status: direction set by the owner on 2026-10-13. Step 1 (starters and gallery) is done:
`specs/022-starter-sites/`. Google access (connector now, owner sign-in once verified) is
done: `specs/023-google-access/`. The wizard runs in the browser (`npm run wizard`):
`specs/024-setup-wizard/`. SeedPage on the person's computer runs in their own browser
(`npm start`, or double-click `start.command` / `start.bat`; the Electron application was
removed on 2026-11-18, `distribution.md`). It is the local service and the author
interface, which starts at the list of sites (`author.localhost`); the wizard
is that list's **Create site**, served by the service, not a server of its own. It is the
first product to build. The
premium tier (SaaS, in-context editing, `docs/design/in-context-editing.md`) comes later
and reuses parts of it. It refines `docs/design/distribution.md` §6.

## 1. Who it is for

People with no technical background who want a site for:
- a small business (beauty salon, services, pet shop, restaurant, café);
- a blog (news, technology);
- a CV or biography;
- a portfolio.

They should never see a terminal, Node, a token or a configuration file.

## 2. The journey

1. **Download and install** one installer per system (macOS, Windows, Linux). It brings
   everything SeedPage needs; nothing else is installed by hand.
2. **The wizard opens** on first launch:
   1. **Choose where to keep the site**, two equal choices: Google Drive (sign in with
      Google now) or GitHub (GitHub asks for a code when the site is created).
   2. **Pick a starter** from a gallery of sample sites, each shown as a live preview
      (blog, CV, portfolio, salon, pet shop, restaurant with a menu, café...). A card
      names the kind of site ("Software product or app"); the sample's made-up name
      ("Orbit") is only shown as its example.
   3. **Make it yours**:
      - the site name;
      - a logo (a photo from the computer);
      - colors from a palette, with a preview;
      - a layout among the starter's variants;
      - the language.
   4. **Create**: the application creates the site folder in the person's Drive (`conf/` and
      `content/`), with the starter's pages, settings, images and sample data, all
      customized.
   5. **See it**: the local preview opens in the browser.
   6. **Put it online** (now or later):
      - "Connect GitHub" or "Connect Cloudflare" through their own sign-in screens;
      - the application creates the repository or project and turns on hosting;
      - the site gets a free address (`name.github.io`, `name.pages.dev`), or the
        person's own domain, with step-by-step DNS help.
3. **Afterwards**: the application keeps running in the background with a tray icon:
   - it previews and publishes;
   - it opens the site's Drive folder;
   - it updates itself.

   Editing happens in Google Docs and Sheets, with the Components palette and the
   toolbar (extension), as today.

## 3. Architecture

- **Desktop application** (installed on the computer, not a mobile app). Recommendation:
  **Electron**. It bundles Node, so today's service runs
  as is: build, preview, watcher, publish. The wizard is a web page inside the application, and
  Electron provides installers and automatic updates.
  - Alternatives:
    - **Tauri** is smaller, but needs a Node sidecar for the service and the native
      `sharp` module;
    - a **Node single executable** has no window for the wizard and is awkward with
      native modules.
  - Code signing:
    - **Windows**: not signed at first (owner's decision, 2026-10-13). SmartScreen shows
      a warning on install, which is accepted.
    - **macOS**: without an Apple Developer signature and notarization, recent macOS
      versions block the application until it is allowed in System Settings. Still to
      decide.
- **Local service.** It runs as today and picks a free port when 8787 is taken. Previews
  stay on `<site>.localhost`; Chrome and Firefox resolve it, but Safari may not, so this
  needs a check.
- **Google access with the person's own account.** There is no service account and no
  Google Cloud project for the user.
  - The application has one OAuth client of Google's "Desktop app" type (Google's name
    for clients of installed desktop applications), and signs in with the
    loopback redirect and PKCE.
  - The refresh token is kept in the system keychain.
  - Builds read with the same account.
- **Scopes, the main open question.** `drive.file` (files the application created or the person
  picked) needs no security assessment, but a Doc that the person creates by hand in
  Drive is invisible to the application.
  - Options:
    - "New page" in the application and toolbar creates pages through the application;
    - the Google Picker asks access to new files;
    - or use `drive.readonly`, which is restricted: verification plus a yearly security
      assessment.
  - **Spike first** (§6).
- **Publishing.**
  - **GitHub**: the device flow, where the person types a code on github.com (no secret
    in the application); then create the repository, push, and turn on Pages through the API.
  - **Cloudflare Pages**: an API token created from a guided link, or Cloudflare's
    OAuth when available.
  - **Custom domain**: the DNS records to add, checked by the application, then HTTPS turned on.

## 3b. Spike result: desktop sign-in and `drive.file` (2026-10-13)

Tried with a "Desktop app" OAuth client of the dev project, loopback redirect and PKCE.
The person's own account granted exactly `openid`, `email` and `drive.file`.

| What | Result |
|---|---|
| Sign-in from a desktop application, refresh token kept | works; the browser shows Google's consent screen ("app not verified" while in testing) |
| Create a site: folders `conf/` and `content/pages/`, a Doc with a heading, text and a table, `site.config` as a Sheet with values, a `.liquid` file | works |
| Read back what it created (Docs, Sheets and Drive APIs) | works |
| See a folder it did not create (Senda) | no (404), as expected |
| See a Doc the person created by hand inside the app's folder, or a copy made with "Make a copy" | **no**: listing the folder only returns the app's own files |

`drive.file` is a non-sensitive scope, so verification is light, but a page made by hand
in Drive does not exist for SeedPage. The options:

1. **Pages are created through SeedPage**: a "New page" button in the desktop application
   and in the toolbar, also "Duplicate page". Simple for lay people; editors must learn
   not to use Drive's own "New".
2. **The Google Picker** lets the person hand a file they made to SeedPage ("Add to site").
   **Verified (2026-10-13): picking a folder does not give access to the files inside
   it**, only to the folder; the hand-made Doc and the copy stayed invisible. So it only
   helps file by file.
3. **A restricted scope** (`drive.readonly`): everything works as today, at the cost of a
   yearly third-party security assessment for the public app.

The owner rejected 1 (2026-10-13): the point of the product is to work in Drive, so pages
are made there. With 2 ruled out for folders, the basic edition needs to see every file
of the site folder:

- **Desktop (basic edition)**: the restricted scope (`drive.readonly`, plus
  `documents.readonly` and `spreadsheets.readonly`). Beta in testing mode (up to 100
  accounts, "app not verified" notice); the yearly security assessment before a public
  launch.
- **SaaS**: the site folder shared with our service account, set up by the wizard; the key
  stays on our servers. No restricted scope for the person's sign-in. The extension's current
`drive.metadata.readonly` (publishing rights) is restricted too and must move to a
`drive.file`-compatible check before a public release.

## 3c. Spike result: a connector script in the person's account (2026-10-13)

The application signs in with non-restricted scopes only (`drive.file`, `script.projects`,
`script.deployments`), creates an Apps Script project in the person's account through the
Apps Script API, and deploys it as a web app that runs as its owner and answers only
requests carrying a key the application keeps. The script reads with the owner's own
permissions, so Google does not ask our app for verification of restricted scopes.

| What | Result |
|---|---|
| List the whole site folder, including the Doc made by hand and the copy | works |
| A Doc's content, in the Docs API format SeedPage already parses | works, through the script's Docs advanced service |
| A Sheet's tabs and values | works, through the Sheets advanced service (`SpreadsheetApp` would need edit rights) |
| A wrong key | refused |
| Time per request | about 1 to 2.6 seconds |

What the person has to do, once:
1. turn on "Google Apps Script API" in their own Apps Script settings
   (`script.google.com/home/usersettings`); no app can do it for them;
2. authorize the script: Google's screen says it is unverified and names the person as its
   developer ("Advanced → Go to … → Allow").

Lessons:
- the script must ship with every scope it will ever need: adding one asks the person to
  authorize again;
- new versions are deployed to the same address, but take some seconds to be served;
- the script's hidden project has no APIs enabled, so advanced services are the way to
  call Docs and Sheets.

Before using it in the product:
- the script should accept only the site's folder and what is inside it, not any ID;
- builds need parallel requests within Apps Script quotas (simultaneous executions,
  daily URL fetches), and images come back as bytes;
- change detection through the script's Drive advanced service (`Changes`).

**Conclusion:** a viable path for the public basic edition without the yearly assessment,
at the cost of two one-time steps the wizard must guide. The restricted scope stays the
simpler path for a closed beta.

## 4. Starters

- **A public repository of starter sites** (`seedpage-starters`). The app lists
  it and downloads a starter when it is chosen, so new starters need no app release.
- **A starter package** is plain data, no code:
  - `starter.json`: name, title (the sample's made-up name), kind (what kind of site it
    is, the card's heading), segment, description, languages, the theme with its colors and
    options, the layout variants offered;
  - its pages, fragments and templates as Doc models (blocks and rows, the same shape as
    the component examples);
  - its `site.config` tabs;
  - collections (Sheets) and images.
- **The gallery is built by SeedPage itself**: every starter is rendered from its package,
  as the component library is. Each starter is also checked by tests: it builds with no
  warnings.
- **Customization fills placeholders**:
  - `{site.name}`;
  - the logo file;
  - palette tokens in the `theme` tab;
  - the theme option chosen as the layout.
- **Segments and their components**:
  - blog: articles, tags, authors;
  - CV / bio: profile, timeline as template component items;
  - portfolio: gallery, cards;
  - salon / services / pet: services and prices, team, hours, map, contact;
  - restaurant / café: a **menu** from a Sheet of dishes, with photo, price and category.
    It needs grouping by category, a small addition to collections.

## 5. One Drive writer for three features

Creating a site from a starter, import/export between environments
(`docs/design/environments.md`) and in-context editing
(`docs/design/in-context-editing.md`) all turn SeedPage's page model into Docs and Sheets
API requests. A single **Drive writer** module serves the three of them: it creates
folders, Docs with paragraphs, headings, tables, links and images, and Sheets with tabs.

## 6. Steps

1. **Starter packages and the gallery**: the format, two or three starters, built and
   checked by tests, `npm run starters` writing the gallery site. No Google access
   needed.
2. **Spike: Google sign-in for a desktop application and `drive.file`.** What the application can see and
   create, and what verification each scope needs. The owner creates the desktop OAuth
   client in the dev project.
3. **Drive writer and "create a site from a starter"**, first as a command, with the
   person's own Google sign-in.
4. **Desktop application shell with the wizard**: sign-in, gallery, customization, creation,
   preview.
5. **Connect GitHub** (device flow, repository, Pages) and publish from the application.
6. **Installers and updates** (macOS, Windows, Linux), signing.
7. **Cloudflare Pages, custom domains**, more starters by segment, the menu component.

What carries over to the SaaS:
- the starters and the gallery;
- the Drive writer;
- the wizard screens;
- the GitHub and Cloudflare connections.
