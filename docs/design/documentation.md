# Documentation plan (seedpage.uk/docs)

Status: plan, 2026-12-02. The owner asked for documentation "extensively detailed, of every
thing and every process", in the spirit of Adobe Experience League and the AEM component
catalog. What is live today (7 overview pages per language) becomes the skeleton of this.

## 1. Principles

- **One subject per page, one task per how-to.** A page answers one question; a long
  subject is a section of pages, never one long page.
- **Every process step by step**, from where it starts (which screen, which button) to how
  to tell it worked, with a numbered screenshot for each step that changes the screen.
- **Same structure for pages of the same kind** (§3), so a reader knows where to look.
- **Generated where the product already knows the answer**: components, fields, variants,
  settings, page properties, warnings, MCP tools and CLI commands come from the code and the
  locale files, so they cannot drift from the product. Hand-written text explains why and when.
- **Three languages** (en first, pt-BR, es), same pages, same slugs (English slugs).
- **Only what exists.** Designed but unbuilt features (forms, governance roles) are not
  documented as if they worked; at most one "planned" line on the overview.
- **Made with SeedPage**, on the `docs` template: side menu, breadcrumb, "On this page",
  previous and next. Lighthouse 100 on every page, no build warnings, no broken links.

## 2. Structure (about 115 pages per language)

### 2.1 Getting started (6)
| Page | What it covers |
|---|---|
| What is SeedPage | Static output, no server, where content lives, who it is for, how it compares with a hosted CMS. |
| How it works | The path of a change: editor, store (folder, GitHub, Drive), build, host. One diagram. |
| Install on macOS | Node, clone or download, `npm start`, `start.command`, first screen, stopping it. |
| Install on Windows | Same, `start.bat`, what Windows asks the first time. |
| Install on Linux | Same, `start.sh`. |
| Update SeedPage | Pulling a new version, what is kept (SeedPage home, sites), checking the version. |

### 2.2 Tutorials (5)
| Page | Outcome |
|---|---|
| Your first site | A starter online on GitHub Pages (today's tutorial, with screenshots). |
| A site in three languages | Languages added, a page translated with the AI and reviewed, the language switcher. |
| Your own domain | Domain bought elsewhere, DNS at Cloudflare, HTTPS on. |
| Your first component | A new component in `conf/components/`, its fields, markup and CSS, used on a page. |
| A theme of your own | A theme extending `clean`: tokens, one variant, a font. |

### 2.3 For authors (22)
| Section | Pages |
|---|---|
| The console | Tour of the console; the list of sites; preferences and advanced options. |
| Pages | Create a page; the page tree and addresses; move, copy, rename, delete; page properties (each property explained); hide a page from menus; templates when creating. |
| The page editor | Tour of the editor; add a component; edit a component (the dialog); move and remove; variants and styles; containers; undo and history; preview. |
| Layout mode | Widths per device; hide on a device; what the layout cannot do (a style arranges inside the box). |
| Text | Headings, lists, links, bold; links to pages and fragments. |
| Images and files | Upload, folders, choose an image, image descriptions, sizes SeedPage makes, files to download. |
| Fragments | Header and footer; a shared piece; editing one; where it shows. |
| Languages | Add a language; translate a page (by hand, with the AI); what still needs translation; the switcher. |
| Tags | Create tags, tag a page, lists filtered by tag. |
| Content types and items | What a content type is; create items; their pages; lists of items (core-model §5b). |
| Data collections | Menus, timetables, products: editing a collection, what uses it. |
| Warnings | What each kind means (links to the generated reference). |
| Publishing | Publish; what happens; publishing again; where the site is; switching host. |
| Google Docs and Sheets | Writing a page in Google Docs (tables named by the component, variants in parentheses, containers), settings in Sheets. |

### 2.4 Component catalog (1 + 37, generated)
An overview by group, then **one page per component**, built from the registry
(`src/components`), the locale files and a new documentation text per component:

1. **What it is for** (`component.<name>.purpose`) and **when to use it / when not**.
2. **Live example** with the theme of the site, then **every variant** live.
3. **Fields**: each field, its kind, required or not, what it does, its hint text.
4. **In the editor**: the dialog, with a screenshot.
5. **In Google Docs**: the exact table to write (from `editor.example`).
6. **Accessibility**: landmarks, headings, keyboard, screen readers, reduced motion.
7. **Visitor texts** it uses (`site.*` keys) and their translations.
8. **Markup and classes**: the generated HTML, the `name__part` and `name--variant` classes
   themes can rely on.
9. **Browser script**: whether it has one and what it does without it.
10. **Extending**: the folder to override, its Liquid parts, a derived-component example.
11. **Related components**.

Groups today: text (13), media (6), lists (8), navigation (7), layout (3).

### 2.5 For developers (26)
| Section | Pages |
|---|---|
| Model | Concepts (site, page, component, container, template, fragment, settings); the site folder, file by file; page files (JSON format, every block kind); Google Drive layout. |
| Templates | Structure (every column); locked and editable containers; policies; the template editor; templates for content types. |
| Layout | The 12-column grid; spans, offsets, hidden; breakpoints and grid presets (Bootstrap, Tailwind, own); container widths (reading, band, full); nested containers (`container_mode`). |
| Components | Anatomy of a component folder; `component.json` reference; Liquid in SeedPage (variables, parts, escaping, `{{ core }}`); CSS conventions and the namespace rule; browser scripts (`<name>.js`, decorate); layers and overrides; `extends`; derived components in settings; testing a component (library, namespace test). |
| Themes | `theme.json` reference; tokens; variants; styles, fonts and load order; scopes; contrast checks; extending a theme. |
| Build and output | The build pipeline; incremental builds; images; head, SEO and structured data; CSP and external resources (`conf/resources`); sitemap and robots.txt. |
| Storage and sync | Folder, GitHub and Drive stores; Git sync, outbox and conflicts. |
| CLI | Every `npm run` command and `node src/*.js` entry point, with its options (generated from the usage texts). |
| Contributing | Running tests, coverage, Spec Kit, commit rules, adding a locale. |

### 2.6 For administrators (14)
Install for a team; SeedPage home (what is in it, backups); Google Cloud project step by
step (with screenshots of each Google screen); signing in with Google; service account for
CI; GitHub sign-in and organizations; private sources and public pages; Cloudflare Pages
(token, limits of the free plan); switching host; own domain (apex, www, subdomains); DNS at
Cloudflare and other providers; HTTPS and certificates (including "the certificate does not
start"); security model; keys and where they are kept.

### 2.7 AI (8)
Overview; the console chat (providers, keys, models, cost); plans, Apply and Cancel;
connecting an agent (overview); one page each for Claude Code, Claude Desktop, Codex, Gemini
CLI and other MCP clients (exact configuration, how to test); MCP tool reference (generated,
28 tools); good requests and examples; limits and safety.

### 2.8 Reference (generated, 6)
Site settings (every key, default, values, warnings); page properties; fragment settings;
warnings (all 135 `editor.warning.*` codes: what, why, how to fix); visitor texts (`site.*`);
keyboard shortcuts of the editor.

### 2.9 Help (5)
Troubleshooting by symptom (start, sign-in, publish, DNS, HTTPS, sync); FAQ; glossary
(with the AEM / EDS term each one maps to); release notes; getting help (Discussions,
security reports).

## 3. Page kinds

- **Concept**: what it is, why it exists, how it fits, a diagram, related tasks.
- **How-to**: before you start, numbered steps with screenshots, how to check it worked,
  what can go wrong, related pages.
- **Reference**: generated tables, one entry per item, with an anchor each.
- **Component**: the eleven parts of §2.4.
- **Tutorial**: an outcome, the time it takes, steps across several screens, next steps.

## 4. What the product needs first

1. **Steps component** (`steps`): numbered steps, each with a title, text and an optional
   image; used by every how-to.
2. **Screenshots by script**: a Playwright script runs SeedPage on the demo site, opens each
   screen named in the plan, marks the parts with numbered callouts and saves them per
   language; run again when the editor changes. Images get descriptions.
3. **Docs generator**: `npm run docs -- --out <site folder>` writes the generated pages
   (component catalog, references, CLI, MCP tools) into the site folder in the three
   languages, keeping hand-written parts. CI checks that the generated pages are current.
4. **Per-component documentation text**: a `docs` entry beside `editor` in each component
   (when to use, when not, accessibility, related), with its texts in the locale files.
5. **Search** in the `docs` template (the `search` component already exists).
6. **Comparison table** variant of `table` (yes / no marks) and, later, syntax colouring
   at build time.
7. **Link checker** for the docs: every internal link and anchor resolves (the build
   already warns about missing pages).

## 5. Phases

| Phase | Content | Pages (per language) |
|---|---|---|
| 1 | Product pieces of §4 (steps, screenshots, generator, docs texts, search) | none |
| 2 | Component catalog, generated (§2.4) and the reference (§2.8) | 44 |
| 3 | Getting started and tutorials with screenshots (§2.1, §2.2) | 11 |
| 4 | For authors (§2.3) | 22 |
| 5 | For developers (§2.5) | 26 |
| 6 | Administrators, AI, help (§2.6, §2.7, §2.9) | 27 |
| 7 | Translation to pt-BR and es, review, Lighthouse and link check on every page | all |

Each phase ends published, with the side menu grown to match (sections with their own
pages, two levels).

## 6. Done means

- Every page of §2 exists in the three languages, with screenshots where it has steps.
- Generated pages are produced by the generator and checked in CI.
- No build warning, no broken link, Lighthouse 100 on every page.
- A reader can follow every how-to on a clean computer and get the stated result
  (checked once per tutorial on macOS, Windows and Linux).

## 7. Open decisions

- Whether the old "Get started" page becomes the Tutorial or leaves the header menu.
- Whether release notes start now or at the first numbered release.
