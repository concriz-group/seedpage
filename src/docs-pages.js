'use strict';

/**
 * The documentation pages SeedPage can write about itself (npm run docs): the component
 * catalog, from the registry and the interface texts, as pages of a folder site
 * (`{ title, content }`). Hand-written pages live beside them; these are written again on
 * every run, so they never drift from the product.
 */

const { clipboardTable } = require('./catalog-table');
const { ELEMENTS, WIDTHS } = require('./layout-rows');
const { ADAPTERS } = require('./grid-adapters');
const { TYPES: MODEL_TYPES } = require('./model-sheet');
const { SOURCE_BLOCKS } = require('./data-sources');

const WRITTEN = { en: require('./docs-texts/en.json') };

const TEXTS = {
  en: {
    catalog: 'Component catalog',
    catalogIntro: 'Every component that comes with SeedPage, by group. Each page says what the component is for, its fields and variants, the table to write in Google Docs and the block of a page file.',
    catalogDescription: 'Every component that comes with SeedPage: what it is for, its fields, its variants and how to write it.',
    groups: { text: 'Text', media: 'Media', lists: 'Lists', navigation: 'Navigation', layout: 'Layout' },
    columns: ['Component', 'What it is for'],
    use: 'When to use it',
    avoid: 'When not to',
    accessibility: 'Accessibility',
    related: 'Related components',
    live: 'See it live',
    liveText: 'The component library shows this component in the default theme, in every variant:',
    liveLink: 'open it in the component library',
    fields: 'Fields',
    fieldsIntro: 'What the component’s dialog asks for. In a Doc, keyed rows start with the key; rows in order follow the order below.',
    noFields: 'This component has no fields: it takes what it shows from the site.',
    fieldColumns: ['Field', 'Key', 'Kind', 'Required'],
    yes: 'Yes',
    no: 'No',
    kinds: {
      text: 'Plain text, one line',
      richtext: 'Text with headings, lists, links and bold',
      option: 'A value from a short list, or a setting',
      link: 'A link: its text and address',
      image: 'An image from the assets, with its description',
      code: 'Text kept exactly as written',
      list: 'A list of items',
      choice: 'One of several choices',
    },
    form: {
      keyed: 'Each row is a key and its value, in any order.',
      items: 'Each row is one item, its cells in the order of the fields.',
      row: 'One row, its cells in the order of the fields.',
      single: 'One cell.',
    },
    variants: 'Variants',
    variantsIntro: 'A variant changes how the component looks. Write it in parentheses after the name in the table’s first cell, several separated by commas.',
    variantColumns: ['Variant', 'Write in the first cell'],
    noVariants: 'This component has no variants of its own; a theme can add some.',
    docs: 'In Google Docs',
    docsIntro: 'A component is a table. Its first cell names it; the rows below hold its fields. This is the example table:',
    file: 'In a page file',
    fileIntro: 'In a site kept as a folder or in Git, the same component is a block of the page’s JSON file:',
    reference: 'Reference',
    referenceIntro: 'Lists SeedPage writes from itself, so they always match the version you run.',
    referenceLists: 'In this section',
    referenceDescription: 'Reference lists of SeedPage, made from the product itself: warnings, settings, properties and more.',
    warnings: 'Warnings',
    warningsDescription: 'Every warning SeedPage can show while editing or building a site, and what to do about it.',
    warningsIntro: 'SeedPage checks a site every time it builds it. What it finds shows in the editor, next to the page or component it is about, and in the build report. A warning never stops the build: the site is published, with what the warning names left out or replaced. Words in braces are filled in with the page, file or value concerned.',
    warningColumns: ['Code', 'What it says', 'How to fix'],
    warningFixes: require('./docs-warning-fixes'),
    warningGroups: [
      ['Pages and links', /^(missing_title|missing_template|duplicate_url|max_depth|missing_folder|broken_link|page_|unreadable_page|empty_list_pages|invalid_list_setting|invalid_date|unknown_page_property)/],
      ['Search engines', /^(duplicate_title|missing_alt|broken_internal_link|missing_description|long_|invalid_link_rule|sponsored_)/],
      ['Images', /image|invalid_logo|invalid_favicon/],
      ['Fragments', /fragment/],
      ['Containers', /^(?!single_item).*(container|_marker)|component_not_allowed/],
      ['Templates and layout', /^(invalid_component_id|duplicate_component_id|editable_not|invalid_element|invalid_width|invalid_parent|unknown_layout|template_|invalid_custom_class|duplicate_layout|invalid_span|invalid_hidden|duplicate_policy|unknown_policy|invalid_offset|unknown_grid|invalid_grid)/],
      ['Menus', /nav_/],
      ['Content types and items', /model|(?<!unnamed_|single_)item|channel|binding|_field|option_without/],
      ['Data collections', /data_source|collection/],
      ['Components', /component|variant|button|teaser|single_item|unnamed_item|toc|fact|step|share|profile|title_level/],
      ['Themes and resources', /theme|resource|legacy/],
      ['Site settings and texts', /site_setting|language|message|base_path|tag|settings/],
      ['Google', /google/],
    ],
    otherWarnings: 'Other',
    errors: 'Errors',
    errorsDescription: 'Every error the list of sites, the setup wizard and the editor can show, and what to do about it.',
    errorsIntro: 'When SeedPage cannot do what was asked, it says why with one of these messages and nothing is changed. Most messages say what to do; the last column adds what a message leaves out. Words in braces are filled in with the name, file or value concerned.',
    errorColumns: ['Code', 'What it says', 'What to do'],
    errorGroups: [
      ['Creating a site', /^(unknown_starter|unknown_palette|folder_taken)$/],
      ['Adding an existing site', /^(invalid_folder|no_access|not_a_site|no_repo)$/],
      ['Moving a site', /^(not_local|convert_blocked)$/],
      ['GitHub', /^(invalid_owner|github_owner|invalid_repo|repo_taken|same_repo|partial|no_github_client|access_denied|expired_token)$/],
      ['Publishing', /^(pages_|own_domain|cloudflare_|move_first|unknown_host)/],
      ['Languages', /language$/],
      ['Signing in', /^(signed_out|read_only)$/],
      ['Editing pages', /^(invalid_tag|invalid_setting|missing_parent|has_children|too_large|invalid_collection|not_allowed|exists|invalid_name|unknown_component)$/],
    ],
    errorAdvice: {
      unknown_starter: 'The page was left open from an older SeedPage. Reload it and pick again.',
      unknown_palette: 'The page was left open from an older SeedPage. Reload it and pick again.',
      not_local: 'Nothing to move: the site is already on GitHub or Google Drive.',
      convert_blocked: 'Take those files out of the site, or move it to GitHub, which keeps every file.',
      pages_domain_refused: 'Check how the domain is written, and that no other GitHub Pages site uses it.',
      cloudflare_too_many_files: 'Take out files the site does not use, or publish it on GitHub Pages.',
      cloudflare_file_too_big: 'Make the file smaller, or take it out of the site.',
      unknown_host: 'Reload the page and choose GitHub Pages or Cloudflare Pages.',
      invalid_language: 'Reload the page and choose a language from the list.',
      main_language: 'Nothing to do: the main language is always there. Choose another one to add.',
      invalid_setting: 'Look up what the setting takes in Site settings.',
      too_large: 'Make the file smaller (an image can be saved smaller or as JPEG or WebP) and upload it again.',
      not_allowed: 'Put the component in another container.',
      exists: 'Choose another name.',
      unknown_component: 'Reload the page and choose a component from the list.',
    },
    errorAdviceOther: 'Reload the page and try again. If it happens again, start SeedPage again.',
    properties: 'Page properties',
    propertiesDescription: 'Every property of a page: what it does, what to write and what it is when left empty.',
    propertiesIntro: 'A page\u2019s properties are in its Properties dialog, from the Pages section or the editor. They are kept beside the page, in content/page-settings: a Sheet on Google Drive, a JSON file in a folder or Git site, its properties tab as rows of key and value. A fragment has the same, in content/fragment-settings. A key SeedPage does not know is ignored with a warning.',
    propertiesColumns: ['Key', 'In the dialog', 'What to write', 'When empty'],
    propertyLabel: { template: 'template', description: 'description', date: 'date', tags: 'tags', noindex: 'noindex', canonical: 'canonical', og_image: 'ogImage', hide_in_navigation: 'hideInNavigation' },
    propertyWrite: {
      template: 'The name of a template of the site (conf/templates), such as page or article.',
      description: 'One or two sentences that say what the page is about; about 155 characters at most.',
      date: 'The content\u2019s own date, written YYYY-MM-DD: an article\u2019s or an event\u2019s. Lists sort by it.',
      tags: 'Tags separated by commas, as their slugs in the tags list. Lists can filter by them.',
      noindex: 'yes to ask search engines not to list the page. It stays published and linked.',
      canonical: 'The address of the page this one repeats, when it does; search engines count that one.',
      og_image: 'A file of content/assets or an https address, shown when the page is shared.',
      hide_in_navigation: 'yes to leave the page out of menus. It stays published.',
      doc_id: 'Written by SeedPage: which page file or Doc these properties belong to. Do not change it.',
    },
    propertyEmpty: {
      template: 'page',
      description: 'No description (a warning asks for one)',
      date: 'The page\u2019s last change',
      tags: 'No tags',
      noindex: 'no',
      canonical: 'The page\u2019s own address',
      og_image: 'The page\u2019s first image, else the site\u2019s preview image',
      hide_in_navigation: 'no',
      doc_id: 'Found by the page\u2019s name',
    },
    metaTitle: 'Your own meta tags',
    metaText: 'A key that starts with meta- becomes a meta tag of the page\u2019s head: meta-author with the value Ana Ruiz gives <meta name="author" content="Ana Ruiz">. Use it for tags SeedPage does not write itself, such as a site verification.',
    templates: 'Template columns',
    templatesDescription: 'The tabs of a template: its label, its structure and its layout, column by column.',
    templatesIntro: 'A template is kept in conf/templates: a Sheet per template on Google Drive, a JSON file per template in a folder or Git site. It has three tabs. The console’s Templates section writes them for you; this page is for reading or writing them by hand.',
    templateTab: 'The template tab',
    templateTabText: 'Rows of key and value.',
    templateTabColumns: ['Key', 'What to write', 'When empty'],
    templateKeys: [
      ['label', 'The name authors see when they pick a template.', 'The template’s file name'],
      ['allowed_models', 'Content models, separated by commas, whose items may be children of pages made from this template.', 'None'],
    ],
    structureTitle: 'The structure tab',
    structureText: 'One row per component, in screen order. Its components are locked: the same on every page, changed only here. A container marked editable is where each page writes its own components.',
    columnColumns: ['Column', 'What to write', 'When empty'],
    structureColumns: [
      ['component_id', 'A name for the row: lowercase letters, digits and hyphens, starting with a letter. It must be unique in the template.', 'The row is skipped with a warning'],
      ['component_type', 'container, fragment or the name of a component (hero, text, nav...).', 'The row is skipped with a warning'],
      ['parent', 'The component_id of a container this row goes inside.', 'At the top of the page'],
      ['editable', 'yes on a container that pages write into. Only containers can be editable.', 'Locked'],
      ['policy', 'The name of a row of conf/policies: the components authors may add to this container.', 'Any component'],
      ['element', 'The HTML element the container is written as: {elements}.', 'div'],
      ['fragment', 'For a fragment row: the name of the fragment it shows.', 'Required for a fragment'],
      ['variants', 'Variants of the component, separated by commas.', 'None'],
      ['fields', 'On a content model’s detail pages: the item fields this locked component shows.', 'None'],
    ],
    layoutTitle: 'The layout tab',
    layoutText: 'One row per component of the structure that needs more than the defaults. A row left out spans the full 12 columns. Pages and fragments have a layout tab of the same shape in their settings.',
    layoutColumns: [
      ['component_id', 'The component_id of a structure row.', 'The row is ignored'],
      ['component_type', 'The row\u2019s type, repeated only to make the tab easier to read.', 'Nothing changes'],
      ['a breakpoint (sm, md, lg...)', 'How many of the 12 columns the component spans from that width up: 1 to 12.', 'The span of the smaller breakpoint, else 12'],
      ['offset', 'Columns left empty before the component, per breakpoint: md:1, lg:2. From 0 to 11.', 'None'],
      ['hidden', 'Breakpoints at which the component is not shown, separated by commas.', 'Shown everywhere'],
      ['element_id', 'An id for the element, for links to a part of the page: letters, digits, - and _.', 'None'],
      ['custom_class', 'Class names of the theme, separated by spaces.', 'None'],
      ['element', 'The HTML element, as in the structure tab.', 'The structure’s, else div'],
      ['background', 'A background the theme names, such as surface. It becomes the class --bg-<name>.', 'None'],
      ['width', '{widths}: content stays at the reading width, band runs edge to edge with its content at the reading width, full runs edge to edge.', 'content'],
    ],
    breakpointsTitle: 'Breakpoints',
    breakpointsText: 'The breakpoint columns of the layout tab come from the theme’s grid. Each starts at a screen width in pixels; a theme can move them.',
    breakpointColumns: ['Breakpoint', 'Bootstrap grid', 'Tailwind grid'],
    fieldKinds: 'Field kinds',
    fieldKindsDescription: 'The kinds of a component’s fields and the types of a content model’s fields: what each takes and how it is read.',
    fieldKindsIntro: 'Every field has a kind. In a component it decides the editor of the component’s dialog and what the cell of its Doc table holds. In a content model it decides how each item’s value is read.',
    componentKindsTitle: 'In a component',
    componentKindsColumns: ['Kind', 'In the dialog', 'In the Doc table'],
    componentKinds: {
      text: ['A one-line box.', 'Plain text.'],
      richtext: ['A box where each line is a paragraph: ## starts a heading, - a bullet, [text](address) is a link, **text** is bold. A field that starts with a title shows the title in a box of its own.', 'Formatted text: headings, lists, links, bold.'],
      option: ['A one-line box, or a list to pick from when the field takes its values from the site (its folders, tags or content models).', 'The value as plain text.'],
      link: ['Its text and its address, with a button to pick a page of the site.', 'The text, linked to the address.'],
      image: ['The image, with buttons to choose one from the assets, give an address or remove it.', 'An image placed in the cell, or the name of an asset.'],
      code: ['A box that keeps the text exactly as written, spaces and all.', 'One paragraph per line.'],
      list: ['One item a line: [text](address), a page by its address (/en/about/) or a web address.', 'One paragraph per item.'],
      choice: ['A list of the component’s own choices.', 'The choice as plain text.'],
    },
    modelTypesTitle: 'In a content model',
    modelTypesText: 'The type column of a model’s fields tab. A value that is not of its type shows a warning, and the console’s form refuses it.',
    modelTypesColumns: ['Type', 'What to write', 'Read as'],
    modelTypes: {
      text: ['Any text.', 'The text.'],
      richtext: ['Formatted text: headings, lists, links, bold.', 'HTML in lists and data files.'],
      image: ['An image, or the name of an asset.', 'Its address.'],
      link: ['A link, or an address that starts with /, http:// or https://.', 'Its address.'],
      date: ['A date as year-month-day: 2026-12-02.', 'The same.'],
      datetime: ['A date and a time: 2026-12-02 18:30. A date alone is midnight.', '2026-12-02T18:30.'],
      number: ['Digits, with a point or a comma before the decimals.', 'A number.'],
      boolean: ['yes, true, x or 1 (also sim, sí, oui, ja); no, false, 0 or nothing.', 'true or false.'],
      option: ['One of the field’s options, in any case.', 'The option as the model writes it.'],
      tags: ['Names separated by commas.', 'A list of names.'],
      item: ['The name of an item of the model the options column names, or a link to its page.', 'The item’s name.'],
    },
    modelColumnsTitle: 'A model’s fields tab',
    modelColumns: [
      ['name', 'Lowercase letters, digits, - and _, starting with a letter. Unique in the model.', 'The row is skipped with a warning'],
      ['type', 'One of the types above.', 'text'],
      ['label', 'The name authors see in the form.', 'The field’s name'],
      ['label:<language>', 'The label in that language, such as label:pt-BR.', 'The label'],
      ['required', 'yes when an item cannot be saved without it.', 'Not required'],
      ['translated', 'yes when each language has its own value; no when one value serves all.', 'yes for text, richtext, image and link; no for the others'],
      ['options', 'For option: the choices, separated by commas. For item: the name of the other model.', 'Required for option and item'],
    ],
    fieldAttributesTitle: 'In a component’s code',
    fieldAttributesText: 'A component module lists its fields in fields: an object per field. Developers write these; the dialog and this documentation read them.',
    fieldAttributesColumns: ['Attribute, as written', 'What it does'],
    fieldAttributes: [
      ["name: 'text'", 'The field’s key in a Doc table row and in the values the component gets. Its label is the text component.field.<name> of each language.'],
      ["kind: 'richtext'", 'One of the kinds above.'],
      ['required: true', 'Listed as required here and in the component library. The component decides what an empty value does, usually a warning.'],
      ['title: 2', 'For richtext: true, or a heading level from 1 to 6, when the text starts with a title. The dialog shows the title apart.'],
      ["choices: ['a', 'b']", 'For choice: the values offered.'],
      ["source: 'tags'", 'folders, tags or models: the dialog offers the site’s own.'],
    ],
    visitorTexts: 'Visitor texts',
    visitorTextsDescription: 'Every text SeedPage writes on published pages for visitors, by component, in English.',
    visitorTextsIntro: 'Besides what authors write, a published page shows a few texts of SeedPage’s own: the search box, the carousel’s buttons, the share links, the words a list or a form uses. They come in the page’s language from the languages that come with SeedPage ({languages}); a language that is missing is added on the Translate SeedPage page of the list of sites. A site cannot change one of these texts by itself.',
    visitorTextsMarks: 'Words in braces, such as {count}, are filled in when the page is built. A text with one and other forms is chosen by the number.',
    visitorTextsColumns: ['Key', 'Text'],
    visitorGroups: { field: 'Common field names', item: 'Content item values', filter: 'List filter', languages: 'Language menu' },
    interfaceTexts: 'Interface texts',
    interfaceTextsDescription: 'Every text of SeedPage’s own screens, screen by screen: to find a button by its words, or to translate SeedPage.',
    interfaceTextsIntro: 'SeedPage’s screens show their texts in the language chosen in the user menu. Each text has a key; translators work by key on the Translate SeedPage page of the list of sites. Words in braces, such as {count}, are filled in on the screen.',
    interfaceScreensTitle: 'Screens',
    interfaceTextsColumns: ['Key', 'Text'],
    // each screen: [slug, title, description, its sections: [heading, the keys shown: each one and the keys under it]]
    interfaceScreens: [
      ['list-of-sites', 'List of sites texts', 'The first screen of SeedPage: your sites, new sites, signing in.', [['List of sites', ['author.hub']]]],
      ['setup-wizard', 'Setup wizard texts', 'The steps that make a new site: starter, name, languages, where it lives and where it is published.', [['Setup wizard', ['wizard']]]],
      ['console', 'Console texts', 'The console’s frame: sections, folders, toolbar, user menu.', [['Console', ['author.console', 'author.product', 'author.panel']], ['Folders', ['author.tree']], ['Toolbar', ['author.toolbar']], ['User menu', ['author.user', 'author.language']], ['Choosing a page or fragment', ['author.choose']], ['Component groups', ['author.group']]]],
      ['page-editor', 'Page editor texts', 'Editing a page: modes, devices, the palette, component dialogs, layout, images, links and page properties.', [['Page', ['author.page', 'author.newPage', 'author.editor', 'author.warnings']], ['Modes and devices', ['author.mode', 'author.device']], ['Components', ['author.components', 'author.component', 'author.dialog', 'author.drop', 'author.locked']], ['Rich text', ['author.richText']], ['Layout', ['author.layout']], ['Images', ['author.image']], ['Linked pages', ['author.linked']], ['Page properties', ['author.properties']]]],
      ['templates', 'Templates texts', 'The Templates section and the template editor.', [['Templates', ['author.templates']], ['Template editor', ['author.template']]]],
      ['fragments', 'Fragments texts', 'The Fragments section.', [['Fragments', ['author.fragments', 'author.fragment']]]],
      ['tags', 'Tags texts', 'The Tags section.', [['Tags', ['author.tags']]]],
      ['assets', 'Assets texts', 'The Assets section.', [['Assets', ['author.assets']]]],
      ['content', 'Content texts', 'The Content section: content models and their items.', [['Items', ['author.content']], ['Content models', ['author.model']]]],
      ['data', 'Data texts', 'The Data section: tables of data and their columns.', [['Data', ['author.data']]]],
      ['settings', 'Settings texts', 'The Settings section: the site’s settings.', [['Settings', ['author.settings']]]],
      ['publishing', 'Publishing texts', 'Publishing the site and keeping it in step with its store.', [['Publishing', ['author.publish']], ['Sending changes', ['author.sync']]]],
      ['ai', 'AI texts', 'The AI section: the chat and the agents that connect to SeedPage.', [['Chat', ['author.chat']], ['Agents', ['author.agents']]]],
      ['translate', 'Translate SeedPage texts', 'The page where a language of SeedPage is translated or corrected.', [['Translate SeedPage', ['author.translate']]]],
      ['messages', 'Messages and errors texts', 'Messages any screen can show: waiting, saved, confirmations and errors.', [['Waiting and saving', ['author.loading', 'author.saving', 'author.saved', 'author.refreshing']], ['Confirmations', ['author.confirm']], ['Errors', ['author.error']]]],
    ],
    shortcuts: 'Keyboard shortcuts',
    shortcutsDescription: 'The keys SeedPage’s screens answer to, screen by screen.',
    shortcutsIntro: 'Everything in SeedPage can be reached with Tab and Shift+Tab, and buttons answer to Enter and Space as in any page. These are the keys that do more. On Windows and Linux, Ctrl stands for Cmd.',
    shortcutsColumns: ['Keys', 'Where', 'What they do'],
    // [section, [[keys, where, what]]]
    shortcutGroups: [
      ['Everywhere', [
        ['Escape', 'A dialog, the user menu, the publishing panel, the sending panel', 'Closes it. The publishing panel stays open while it publishes.'],
        ['Cmd+click', 'A link to another place of SeedPage (the console, an editor)', 'Opens it in a new tab.'],
      ]],
      ['Lists', [
        ['Enter', 'A site in the list of sites', 'Opens the site.'],
        ['Enter', 'A row of the Pages, Templates, Fragments, Tags or Assets section', 'Opens the page or item.'],
        ['Arrow right', 'A row with something inside', 'Goes into it.'],
        ['Arrow left', 'Any row below the top level', 'Goes one level up.'],
      ]],
      ['Editors', [
        ['Enter', 'A component of the page editor’s palette', 'Adds it at the end of the page’s first container, as dragging it there would.'],
        ['Enter', 'A piece of the template editor’s palette', 'Adds it at the end of the template.'],
        ['Enter', 'The address box of an image', 'Uses the address.'],
      ]],
      ['Forms', [
        ['Enter', 'The language box of Settings', 'Adds the language.'],
        ['Enter', 'The Cloudflare token box of the publishing panel', 'Connects with the token.'],
        ['Enter', 'The key box of the AI section', 'Saves the key.'],
        ['Enter', 'The message box of the AI chat', 'Sends the message.'],
        ['Shift+Enter', 'The message box of the AI chat', 'Starts a new line.'],
      ]],
    ],
    cli: 'Commands',
    cliDescription: 'Every command that comes with SeedPage: what it does and its options.',
    cliIntro: 'SeedPage’s commands run in a terminal, in the folder where SeedPage is installed, as npm run <command>, with the options after --: npm run build -- --root <folderId> --out dist. npm start and npm test need no run. Most people only ever use npm start; the others are for sites kept in Google Drive, for publishing from CI and for working on SeedPage itself.',
    // [section, [[npm script, what it does, the usage when no catalog text has it]]]
    cliGroups: [
      ['Using SeedPage', [
        ['start', 'Starts SeedPage on this computer and opens the list of sites in the browser. Keep its window open; Ctrl+C or Shut down in the list of sites stops it.', 'npm start [-- --locale <tag>] [--no-open]\n\n  --locale <tag>   language of these messages (default: LANG, then en)\n  --no-open        do not open the browser'],
        ['wizard', 'The setup wizard alone, in the browser. npm start shows the same wizard from the list of sites.', 'npm run wizard [-- --port <n>] [--locale <tag>]'],
        ['google', 'Google access from the terminal: keep your OAuth client, sign in, make a starter site in your Drive, put a Drive site online.', null],
        ['migrate', 'Converts a Drive site made before the current site model, in place.', null],
        ['author:demo', 'The console and editors on a demo site kept in memory, or on a starter written to a temporary folder. Nothing reaches Google; changes last while it runs.', 'npm run author:demo [-- --port <n>] [--starter <name>]'],
      ]],
      ['Building and publishing sites', [
        ['build', 'Builds one site from Google Drive (or the demo site) into a folder, and can publish that folder with git or keep watching Drive.', null],
        ['build:demo', 'Builds the demo site, on a fake Drive in memory, into dist.', 'npm run build:demo'],
        ['build:all', 'Builds several Drive sites listed in a JSON file ({"sites": [{"name", "root", "out"}]}).', null],
        ['serve', 'The service behind npm start without opening anything: previews kept up to date, the console, publishing and the MCP server. Its settings come from environment variables.', 'SEEDPAGE_SITES_FILE=sites.json npm run serve'],
        ['serve:local', 'Starts that service with the settings of a file (created with defaults the first time) and the GitHub token of the GitHub CLI.', 'npm run serve:local [-- <settings file>]'],
      ]],
      ['SeedPage’s own sites', [
        ['library', 'Builds the component library: every component, with every variant, in a theme.', null],
        ['starters', 'Builds the gallery of starter sites, with a demo of each.', null],
        ['starter-repos', 'Writes a repository per starter site, ready to be published as a GitHub template.', null],
        ['thumbs', 'Takes the pictures of each starter that the setup wizard shows. Needs Chrome.', 'npm run thumbs [-- --only <starter>]'],
        ['docs', 'Writes the generated pages of this documentation (components and reference) into a folder site. With the component library built (npm run library), each component page shows the HTML its example writes.', 'npm run docs -- --out <site folder> [--library <address of the component library>] [--library-dir <the library, built>]'],
        ['docs:examples', 'Takes a picture of each component\u2019s example in a built component library, for the component pages of this documentation. Needs Chrome.', 'npm run docs:examples -- --library <built library> --out <site folder> [--only <name>]'],
        ['docs:shots', 'Takes the documentation’s screenshots of the console and the list of sites, with numbered marks. Needs Chrome.', 'npm run docs:shots -- --out <folder> [--only <screen>] [--starter <name>]'],
        ['check-links', 'Checks every link of a built site: pages that exist and parts of pages that exist. Fails when one is broken.', 'npm run check-links -- <built folder> [--origin https://example.com]'],
        ['lighthouse', 'Builds the starter sites and measures their pages with Lighthouse. Fails under 100 in any category.', 'npm run lighthouse [-- --out <folder>] [--only <starter>]'],
        ['preview', 'Writes one page of the demo site as a single HTML file, to look at.', 'npm run preview [-- <path>]'],
      ]],
      ['Working on SeedPage', [
        ['test', 'Runs every test. No network.', 'npm test'],
        ['test:coverage', 'Runs every test and fails when lines, functions or branches covered fall under 90%. Run it before every commit.', 'npm run test:coverage'],
        ['bench:build', 'Times four builds of a generated site, on a folder and on a fake Drive.', 'npm run bench:build [-- --pages <n>] [--reads-per-minute <n>]'],
        ['vendor:tiptap', 'Bundles the rich text editor of the author interface (Tiptap) into author/tiptap.js again, after its versions in package.json change.', 'npm run vendor:tiptap'],
      ]],
    ],
    // npm scripts whose usage text is in the language catalogs
    cliUsage: { build: 'cli.build.usage', 'build:all': 'cli.all.usage', google: 'cli.google.usage', migrate: 'cli.migrate.usage', library: 'cli.library.usage', starters: 'cli.starters.usage', 'starter-repos': 'cli.starterRepos.usage' },
    mcpCommand: 'For agents',
    mcpCommandText: 'node src/mcp-bridge.js is the MCP server for agents that start a command, such as Claude Desktop. It needs SeedPage running and SEEDPAGE_HOME set to SeedPage’s home folder; the AI section of the console shows the configuration to paste into each agent.',
    mcp: 'MCP tools',
    mcpDescription: 'The tools SeedPage offers AI agents over MCP: what each does and the arguments it takes.',
    mcpIntro: 'SeedPage is an MCP server: an AI agent you already use (Claude, Codex, Gemini, Antigravity and others) can read and change your sites from its own chat, with the same rules as the editor. Turn it on in the console’s AI section, which makes a key and shows the configuration to paste into each agent. It answers only on this computer, only while SeedPage runs and only while it is on.',
    mcpConnectTitle: 'How agents connect',
    mcpConnect: [
      ['By command', 'node src/mcp-bridge.js with SEEDPAGE_HOME set to SeedPage’s home folder. The bridge reads the port and the key each time, so a new key needs no new configuration.'],
      ['By address', 'POST to /seedpage/mcp on this computer’s address and SeedPage’s port, with the key as Authorization: Bearer <key> (Streamable HTTP, JSON answers). A request from a web page is refused.'],
    ],
    mcpConnectColumns: ['Way', 'What to configure'],
    mcpToolsTitle: 'The tools',
    mcpToolsText: 'Every tool but list_sites takes the site’s name. Tools that delete tell the agent to ask you first; every change is kept in the site’s history.',
    mcpToolsColumns: ['Tool', 'Kind', 'What it does'],
    mcpKinds: { read: 'Reads', write: 'Changes', delete: 'Deletes' },
    mcpArgsColumns: ['Argument', 'Type', 'Required', 'What it is'],
    mcpErrorsTitle: 'Refusals',
    mcpErrorsText: 'When SeedPage refuses a call, the agent is told why and what to do, with a code:',
    mcpErrorsColumns: ['Code', 'What the agent is told'],
    docsColumnsNote: 'The first row of the table here only names the columns; the Doc table is the rows below it.',
    docsColumn: 'Column {n}',
    pictureAlt: 'The {name} example as the component library shows it in the default theme',
    uses: 'Where it is used',
    warningsRaised: 'Warnings it can raise',
    warningsRaisedIntro: 'The editor and the build say these when a block of this component needs a fix. All warnings are listed in',
    warningsRaisedLink: 'the warnings reference',
    dataSource: 'From a collection',
    dataSourceIntro: 'Instead of writing its items one by one, the block can show the items of a collection: a Sheet tab or a JSON file in the content/data folder. Add these rows to the table, a name in the first cell and its value in the second:',
    dataOptions: {
      source: ['source', 'the name of the collection, such as menu (required)'],
      sort: ['sort', 'the column to order the items by; a minus before it, such as -date, orders them backwards'],
      limit: ['limit', 'the most items to show'],
      filter: ['filter', 'keep only the items whose column has a value, such as category = Mains'],
      columns: ['columns', 'the columns to show, separated by commas, in that order'],
      labels: ['labels', 'the headings of those columns, separated by commas (a translated page writes its own)'],
      whatsapp: ['whatsapp', 'a WhatsApp number: each product gets a link that opens a chat to order it'],
    },
    dataSourceNote: 'The first row of the collection names its columns. A name that matches no collection raises the warning unknown_data_source.',
    usesIntro: 'The starter sites that use it, each at a page that shows it:',
    usesHome: 'on every page',
    markup: 'Markup and classes',
    htmlIntro: 'The HTML the example above writes, as the component library builds it in the default theme:',
    htmlMore: '<!-- and more -->',
    markupIntro: 'What the component writes takes these classes, for a theme’s CSS: the component’s own name, name__part for its parts and name--variant for each variant (the variant’s plain name is there too).',
    markupColumns: ['Class', 'What it marks'],
    markupKinds: { block: 'The component', part: 'A part of it', variant: 'A variant', state: 'Added by the component itself: a setting, or what its script does' },
    textsUsed: 'Visitor texts',
    textsUsedIntro: 'Texts it shows visitors, in the page’s language. Every one is in the',
    textsUsedLink: 'visitor texts reference',
    extending: 'Extending it',
    extendingIntro: 'Its files in SeedPage. A theme changes the markup by giving a file of the same name (a Liquid part), and a new component can extend this one.',
    scriptText: 'It has a browser script, the .client.js file above. Without it the component still shows all its content; the script only adds behaviour.',
    settings: 'Site settings',
    settingsDescription: 'Every setting of a site: what it does, what to write and what it is when left empty.',
    settingsIntro: 'A site\u2019s settings are in the console\u2019s Settings section. They are kept in conf/site: a Sheet on Google Drive, conf/site.json in a folder or Git site, its site tab as rows of key and value. A key SeedPage does not know is ignored with a warning.',
    settingsColumns: ['Key', 'In the console', 'What to write', 'When empty'],
    settingsGroups: { general: 'General', languages: 'Languages', searchEngines: 'Search engines', look: 'Look', advanced: 'Advanced (shown with advanced options)', hidden: 'Only in the file' },
    settingGroup: { name: 'general', domain: 'general', title_template: 'general', default_language: 'languages', other_languages: 'languages', home_page: 'languages', generator: 'searchEngines', llms_txt: 'searchEngines', nofollow_links: 'searchEngines', sponsored_links: 'searchEngines', theme: 'look', logo: 'look', default_og_image: 'look', container_mode: 'advanced', item_sources: 'hidden' },
    settingWrite: {
      name: 'The site\u2019s name, as visitors see it in titles and the logo.',
      domain: 'The address with https, such as https://example.com. A path is not possible.',
      title_template: 'The browser tab title: {title} is the page, {site} the site.',
      default_language: 'A language tag: en, pt-BR, es.',
      other_languages: 'Language tags separated by commas. Each has its own pages under its own address (/es/).',
      home_page: 'The address the site\u2019s root opens, such as /en/.',
      generator: 'yes or no: a tag in each page that names SeedPage for the tools that count what makes websites.',
      llms_txt: 'yes or no: llms.txt and llms-full.txt, the map and the text of the site that AI answer engines read.',
      nofollow_links: '"external" for every link that leaves the site, or domains separated by commas.',
      sponsored_links: 'Domains separated by commas whose links are paid: affiliates, sponsors.',
      theme: 'The name of a theme: base, clean, seedpage and the others that come with SeedPage, or the site\u2019s own.',
      logo: 'An image of the assets by name, or an address.',
      default_og_image: 'An image of the assets for link previews of pages without their own.',
      container_mode: 'simple (one marker opens each container) or nested (each marker closed with /name). Change it only before writing pages.',
      item_sources: 'Names of other sites built with this one (build-all) whose items this site can list.',
    },
    settingEmpty: {
      name: 'The name of the site\u2019s folder',
      domain: 'The host\u2019s address; no canonical links or sitemap addresses',
      title_template: '{title} \u00b7 {site}',
      default_language: 'en',
      other_languages: 'One language',
      home_page: 'The main language\u2019s home',
      generator: 'yes',
      llms_txt: 'yes',
      nofollow_links: 'No link marked',
      sponsored_links: 'No link marked',
      theme: 'base',
      logo: 'The site\u2019s name instead',
      default_og_image: 'No preview image',
      container_mode: 'simple',
      item_sources: 'None',
    },
  },
};

const ref = (file) => `cms-ref:${encodeURIComponent(file)}`;
const pageFile = (language, slug) => `content/pages/${language}/docs/${slug}.json`;
const code = (text, language) => ({ name: 'code', rows: [['code', text.split('\n').map((line) => ({ text: line }))], ['language', language]] });

/** A variant's label: the component's own, then the shared one, then its name. */
function variantLabel(base, variant, t) {
  for (const key of [`component.${base}.variant.${variant}`, `component.variant.${variant}`]) if (t(key) !== key) return t(key);
  return variant;
}

const nameOf = (entry, t) => (t(`component.${entry.base}.name`) === `component.${entry.base}.name` ? entry.name : t(`component.${entry.base}.name`));
const purposeOf = (entry, t) => entry.purpose || t(`component.${entry.base}.purpose`);

// what a person wrote about the component (src/docs-texts): when to use it, when not, accessibility, related
function writtenBlocks(entry, t, x, language) {
  const w = WRITTEN[language].components[entry.base];
  if (!w) return [];
  const link = (name) => ({ link: t(`component.${name}.name`), href: ref(pageFile(language, `components/${name}`)) });
  return [
    { h2: x.use }, { p: w.use },
    { h2: x.avoid }, { p: w.avoid },
    { h2: x.accessibility }, { p: w.accessibility },
    ...(w.related?.length ? [{ h2: x.related }, { ul: w.related.map((name) => [link(name)]) }] : []),
  ];
}

function fieldBlocks(entry, t, x) {
  if (!entry.fields.length) return [{ h2: x.fields }, { p: x.noFields }];
  const rows = entry.fields.map((f) => [f.label || t(`component.field.${f.name}`), f.name, x.kinds[f.kind] || f.kind, f.required ? x.yes : x.no]);
  return [{ h2: x.fields }, { p: `${x.fieldsIntro} ${x.form[entry.form] || ''}`.trim() }, { name: 'table', rows: [x.fieldColumns, ...rows] }];
}

function variantBlocks(entry, t, x) {
  if (!entry.variants.length) return [{ h2: x.variants }, { p: x.noVariants }];
  const rows = entry.variants.map((v) => [variantLabel(entry.base, v, t), `${entry.name} (${v})`]);
  return [{ h2: x.variants }, { p: x.variantsIntro }, { name: 'table', rows: [x.variantColumns, ...rows] }];
}

/**
 * sourceFacts(entry, files, messages) -> { classes: [[class, kind]], texts: [key], files: [path] }, read from the
 * component's own files ({ path: text }): the classes its markup names, the visitor texts it uses.
 */
function sourceFacts(entry, files, messages = {}) {
  const base = entry.base;
  const all = Object.values(files).join('\n');
  const named = (marker) => [...all.matchAll(new RegExp(`(?<![\\w-])${base}${marker}[a-z0-9-]*[a-z0-9]`, 'g'))].map((m) => m[0]);
  const parts = [...new Set(named('__'))].sort();
  const variants = entry.variants.map((v) => `${base}--${v}`);
  const states = [...new Set(named('--'))].filter((c) => !variants.includes(c)).sort();
  const literals = new Set(all.match(/site\.[a-z][\w-]*(?:\.[\w-]+)*/g) || []);
  const texts = Object.keys(messages).filter((k) => k.startsWith('site.') && (literals.has(k) || k.startsWith(`site.${base}.`) || [...literals].some((l) => k.startsWith(`${l}.`))));
  return { classes: [[base, 'block'], ...parts.map((c) => [c, 'part']), ...variants.map((c) => [c, 'variant']), ...states.map((c) => [c, 'state'])], texts, files: Object.keys(files) };
}

const MAX_HTML_LINES = 40;

/**
 * exampleHtml(pageHtml) -> the markup of the example on a component library page (the first component after its
 * heading), its indentation taken off, long ones cut after MAX_HTML_LINES lines; null when the page has none.
 */
function exampleHtml(pageHtml) {
  const main = pageHtml.indexOf('<main');
  const cells = [];
  for (let at = pageHtml.indexOf('<div class="col-12">', main); main >= 0 && at >= 0 && cells.length < 2; at = pageHtml.indexOf('<div class="col-12">', at + 1)) cells.push(at);
  if (cells.length < 2) return null;
  const start = cells[1] + '<div class="col-12">'.length;
  let depth = 1;
  let end = start;
  for (const m of pageHtml.slice(start).matchAll(/<div\b|<\/div>/g)) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (depth === 0) {
      end = start + m.index;
      break;
    }
  }
  const lines = pageHtml.slice(start, end).split('\n').filter((l) => l.trim());
  const indent = Math.min(...lines.map((l) => l.match(/^ */)[0].length));
  const out = lines.map((l) => l.slice(indent));
  return out.length > MAX_HTML_LINES ? [...out.slice(0, MAX_HTML_LINES), TEXTS.en.htmlMore].join('\n') : out.join('\n');
}

function sourceBlocks(facts, messages, x, language, html) {
  const out = [{ h2: x.markup }, { p: x.markupIntro }, { name: 'table', rows: [x.markupColumns, ...facts.classes.map(([c, kind]) => [{ text: c }, x.markupKinds[kind]])] }];
  if (html) out.push({ p: x.htmlIntro }, code(html, 'html'));
  if (facts.texts.length) out.push({ h2: x.textsUsed }, { p: [`${x.textsUsedIntro} `, { link: x.textsUsedLink, href: ref(pageFile(language, 'reference/visitor-texts')) }, '.'] }, { name: 'table', rows: [x.visitorTextsColumns, ...facts.texts.map((k) => [{ text: k }, shownText(messages[k])])] });
  out.push({ h2: x.extending }, { p: x.extendingIntro }, { ul: facts.files.map((f) => [f]) });
  if (facts.files.some((f) => f.endsWith('.client.js'))) out.push({ p: x.scriptText });
  return out;
}

// the Doc table as a table of this page; three columns or more get a first row naming them, so each cell has a header
function docsTableBlocks(entry, table, t, x) {
  const rows = table.split('\n').map((line) => line.split('\t'));
  const width = Math.max(...rows.map((r) => r.length));
  if (width < 3) return [{ p: x.docsIntro }, { name: 'table', rows }];
  const fields = entry.fields.filter((f) => f.kind !== 'option');
  const label = (f) => f.label || t(`component.field.${f.name}`);
  const header = Array.from({ length: width }, (_, i) => (fields.length >= width ? label(fields[i]) : x.docsColumn.replace('{n}', i + 1)));
  return [{ p: `${x.docsIntro} ${x.docsColumnsNote}` }, { name: 'table', rows: [header, ...rows] }];
}

// the starter sites that use the component, linked to their demos
const DATA_OPTIONS = { table: ['columns', 'labels'], products: ['whatsapp'] };

// the rows that fill the block from a collection, for the components data-sources.js fills
const dataBlocks = (entry, x) => (SOURCE_BLOCKS.has(entry.base) ? [{ h2: x.dataSource }, { p: x.dataSourceIntro }, { ul: ['source', 'sort', 'limit', 'filter', ...(DATA_OPTIONS[entry.base] || [])].map((o) => [{ text: x.dataOptions[o][0], bold: true }, `: ${x.dataOptions[o][1]}`]) }, { p: x.dataSourceNote }] : []);

// the warnings its module names (and, filled from a collection, an unknown source), with what the editor says
function warningBlocks(entry, files, messages, x, language) {
  const all = Object.values(files || {}).join('\n');
  const codes = Object.keys(messages).filter((k) => k.startsWith('editor.warning.')).map((k) => k.slice('editor.warning.'.length)).filter((c) => all.includes(`'${c}'`) || (c === 'unknown_data_source' && SOURCE_BLOCKS.has(entry.base))).sort();
  if (!codes.length) return [];
  return [{ h2: x.warningsRaised }, { p: [`${x.warningsRaisedIntro} `, { link: x.warningsRaisedLink, href: ref(pageFile(language, 'reference/warnings')) }, '.'] }, { name: 'table', rows: [x.warningColumns, ...codes.map((c) => [{ text: c }, placeholders(messages[`editor.warning.${c}`]), x.warningFixes[c] || ''])] }];
}

const usesBlocks = (uses, x) => (uses.length ? [{ h2: x.uses }, { p: x.usesIntro }, { ul: uses.map((u) => [{ link: `${u.starter}: ${u.page || x.usesHome}`, href: u.href }]) }] : []);

/** componentPage(entry, t, { language, library }) -> { slug, title, description, content } */
function componentPage(entry, t, { language = 'en', library, componentFiles, messages = {}, uses = {}, examples = {}, pictures = {} }) {
  const x = TEXTS[language];
  const files = componentFiles?.[entry.base];
  const table = clipboardTable(entry, t).text;
  const block = { name: entry.name, ...(entry.variants.length ? { variants: [entry.variants[0]] } : {}), rows: entry.example };
  return {
    slug: `components/${entry.name}`,
    title: nameOf(entry, t),
    description: purposeOf(entry, t),
    content: [
      { p: purposeOf(entry, t) },
      ...writtenBlocks(entry, t, x, language),
      { h2: x.live },
      { p: [x.liveText, ' ', { link: x.liveLink, href: `${library}${entry.name}/` }] },
      ...(pictures[entry.name] ? [{ name: 'image', rows: [[{ image: pictures[entry.name], alt: x.pictureAlt.replace('{name}', nameOf(entry, t).toLowerCase()) }]] }] : []),
      ...usesBlocks(uses[entry.name] || [], x),
      ...fieldBlocks(entry, t, x),
      ...variantBlocks(entry, t, x),
      ...dataBlocks(entry, x),
      ...warningBlocks(entry, files, messages, x, language),
      { h2: x.docs },
      ...docsTableBlocks(entry, table, t, x),
      { h2: x.file },
      { p: x.fileIntro },
      code(JSON.stringify(block, null, 2), 'JSON'),
      ...(files ? sourceBlocks(sourceFacts(entry, files, messages), messages, x, language, examples[entry.name]) : []),
    ],
  };
}

/** catalogPage(entries, t, { language }) -> the overview: one table per group, linking each page */
function catalogPage(entries, t, { language = 'en' }) {
  const x = TEXTS[language];
  const content = [{ p: x.catalogIntro }];
  for (const [group, label] of Object.entries(x.groups)) {
    const members = entries.filter((e) => e.group === group);
    if (!members.length) continue;
    const rows = members.map((e) => [{ text: nameOf(e, t), href: ref(pageFile(language, `components/${e.name}`)) }, purposeOf(e, t)]);
    content.push({ h2: label }, { name: 'table', rows: [x.columns, ...rows] });
  }
  return { slug: 'components/index', title: x.catalog, description: x.catalogDescription, content };
}

const placeholders = (text) => text.replace(/\{(\w+)\}/g, '{$1}');

/** warningsPage(messages, { language }) -> every editor.warning text, by subject */
function warningsPage(messages, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const codes = Object.keys(messages).filter((k) => k.startsWith('editor.warning.')).map((k) => k.slice('editor.warning.'.length));
  const groups = new Map([...x.warningGroups.map(([label]) => [label, []]), [x.otherWarnings, []]]);
  for (const code of codes) {
    const group = x.warningGroups.find(([, re]) => re.test(code));
    groups.get(group ? group[0] : x.otherWarnings).push(code);
  }
  const content = [{ p: x.warningsIntro }];
  for (const [label, members] of groups) {
    if (!members.length) continue;
    const rows = members.sort().map((code) => [{ text: code }, placeholders(messages[`editor.warning.${code}`]), x.warningFixes[code] || '']);
    content.push({ h2: label }, { name: 'table', rows: [x.warningColumns, ...rows] });
  }
  return { slug: 'reference/warnings', title: x.warnings, description: x.warningsDescription, content };
}

/** errorsPage(messages, { language }) -> every wizard.error and author.error text once, by subject, with what to do */
function errorsPage(messages, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const seen = new Set();
  const groups = new Map([...x.errorGroups.map(([label]) => [label, []]), [x.otherWarnings, []]]);
  for (const key of Object.keys(messages).filter((k) => /^(wizard|author)\.error\./.test(k)).sort((a, b) => a.split('.').pop().localeCompare(b.split('.').pop()))) {
    const code = key.split('.').pop();
    if (seen.has(`${code}\n${messages[key]}`)) continue;
    seen.add(`${code}\n${messages[key]}`);
    const group = x.errorGroups.find(([, re]) => re.test(code));
    const label = group ? group[0] : x.otherWarnings;
    groups.get(label).push([{ text: code }, placeholders(messages[key]), x.errorAdvice[code] || (group ? '' : x.errorAdviceOther)]);
  }
  const content = [{ p: x.errorsIntro }];
  for (const [label, rows] of groups) if (rows.length) content.push({ h2: label }, { name: 'table', rows: [x.errorColumns, ...rows] });
  return { slug: 'reference/errors', title: x.errors, description: x.errorsDescription, content };
}

/** settingsPage(keys, t, { language }) -> every key of conf/site, by the console's groups */
function settingsPage(keys, t, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const content = [{ p: x.settingsIntro }];
  for (const [group, label] of Object.entries(x.settingsGroups)) {
    const members = keys.filter((k) => (x.settingGroup[k] || 'hidden') === group);
    if (!members.length) continue;
    const console = (k) => (t(`author.settings.${k}`) === `author.settings.${k}` ? '' : t(`author.settings.${k}`));
    content.push({ h2: label }, { name: 'table', rows: [x.settingsColumns, ...members.map((k) => [{ text: k }, console(k), x.settingWrite[k] || '', x.settingEmpty[k] || ''])] });
  }
  return { slug: 'reference/site-settings', title: x.settings, description: x.settingsDescription, content };
}

/** propertiesPage(keys, t, { language }) -> every key of a page's properties tab, and meta- keys */
function propertiesPage(keys, t, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const label = (k) => (x.propertyLabel[k] ? t(`author.properties.${x.propertyLabel[k]}`) : '');
  const rows = keys.map((k) => [{ text: k }, label(k), x.propertyWrite[k] || '', x.propertyEmpty[k] || '']);
  const content = [{ p: x.propertiesIntro }, { h2: x.properties }, { name: 'table', rows: [x.propertiesColumns, ...rows] }, { h2: x.metaTitle }, { p: x.metaText }];
  return { slug: 'reference/page-properties', title: x.properties, description: x.propertiesDescription, content };
}

/** templatePage({ language }) -> the columns of a template's template, structure and layout tabs, and the grids' breakpoints */
function templatePage({ language = 'en' } = {}) {
  const x = TEXTS[language];
  const fill = (text) => text.replace('{elements}', [...ELEMENTS].join(', ')).replace('{widths}', [...WIDTHS].join(', '));
  const rows = (list) => list.map(([column, write, empty]) => [{ text: column }, fill(write), empty]);
  const names = [...new Set(Object.values(ADAPTERS).flatMap((a) => Object.keys(a.breakpoints)))];
  const px = (grid, bp) => (bp in ADAPTERS[grid].breakpoints ? `${ADAPTERS[grid].breakpoints[bp]}px` : '');
  const content = [
    { p: x.templatesIntro },
    { h2: x.templateTab }, { p: x.templateTabText }, { name: 'table', rows: [x.templateTabColumns, ...rows(x.templateKeys)] },
    { h2: x.structureTitle }, { p: x.structureText }, { name: 'table', rows: [x.columnColumns, ...rows(x.structureColumns)] },
    { h2: x.layoutTitle }, { p: x.layoutText }, { name: 'table', rows: [x.columnColumns, ...rows(x.layoutColumns)] },
    { h2: x.breakpointsTitle }, { p: x.breakpointsText }, { name: 'table', rows: [x.breakpointColumns, ...names.map((bp) => [{ text: bp }, px('bootstrap', bp), px('tailwind', bp)])] },
  ];
  return { slug: 'reference/templates', title: x.templates, description: x.templatesDescription, content };
}

/** fieldKindsPage(kinds, types, { language }) -> component field kinds, content model field types and field attributes */
function fieldKindsPage(kinds, types, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const rows = (names, texts) => names.map((n) => [{ text: n }, ...(texts[n] || ['', ''])]);
  const content = [
    { p: x.fieldKindsIntro },
    { h2: x.componentKindsTitle }, { name: 'table', rows: [x.componentKindsColumns, ...rows(kinds, x.componentKinds)] },
    { h2: x.modelTypesTitle }, { p: x.modelTypesText }, { name: 'table', rows: [x.modelTypesColumns, ...rows(types, x.modelTypes)] },
    { h3: x.modelColumnsTitle }, { name: 'table', rows: [x.columnColumns, ...x.modelColumns.map(([c, w, e]) => [{ text: c }, w, e])] },
    { h2: x.fieldAttributesTitle }, { p: x.fieldAttributesText }, { name: 'table', rows: [x.fieldAttributesColumns, ...x.fieldAttributes.map(([a, w]) => [{ text: a }, w])] },
  ];
  return { slug: 'reference/field-kinds', title: x.fieldKinds, description: x.fieldKindsDescription, content };
}

// a text with plural forms shows each: "one: …; other: …"
const shownText = (v) => (typeof v === 'string' ? v : Object.entries(v).map(([form, text]) => `${form}: ${text}`).join('; '));

/** visitorTextsPage(messages, t, { language, languages }) -> every site.* text, by the component (or part) that shows it */
function visitorTextsPage(messages, t, { language = 'en', languages = [] } = {}) {
  const x = TEXTS[language];
  const groups = new Map();
  for (const key of Object.keys(messages).filter((k) => k.startsWith('site.'))) {
    const group = key.split('.')[1];
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(key);
  }
  const labelOf = (g) => x.visitorGroups[g] || (t(`component.${g}.name`) === `component.${g}.name` ? g : t(`component.${g}.name`));
  const content = [{ p: x.visitorTextsIntro.replace('{languages}', languages.join(', ')) }, { p: x.visitorTextsMarks }];
  for (const [group, keys] of [...groups].sort(([a], [b]) => labelOf(a).localeCompare(labelOf(b)))) {
    content.push({ h2: labelOf(group) }, { name: 'table', rows: [x.visitorTextsColumns, ...keys.map((k) => [{ text: k }, shownText(messages[k])])] });
  }
  return { slug: 'reference/visitor-texts', title: x.visitorTexts, description: x.visitorTextsDescription, content };
}

/** interfaceTextsPages(messages, { language }) -> a first page listing the screens, then one page of texts per screen */
function interfaceTextsPages(messages, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const keys = Object.keys(messages);
  const slugOf = (screen) => `reference/interface-texts/${screen}`;
  const under = (prefixes) => keys.filter((k) => prefixes.some((p) => k === p || k.startsWith(`${p}.`)));
  const screens = x.interfaceScreens.map(([screen, title, description, sections]) => ({
    slug: slugOf(screen),
    title,
    description,
    content: [{ p: description }, ...sections.flatMap(([heading, prefixes]) => [{ h2: heading }, { name: 'table', rows: [x.interfaceTextsColumns, ...under(prefixes).map((k) => [{ text: k }, shownText(messages[k])])] }])],
  }));
  const index = {
    slug: slugOf('index'),
    title: x.interfaceTexts,
    description: x.interfaceTextsDescription,
    content: [{ p: x.interfaceTextsIntro }, { h2: x.interfaceScreensTitle }, { ul: screens.map((p) => [{ link: p.title, href: ref(pageFile(language, p.slug)) }, `: ${p.description}`]) }],
  };
  return [index, ...screens];
}

/** shortcutsPage({ language }) -> the keys of the console and editors, by where they work */
function shortcutsPage({ language = 'en' } = {}) {
  const x = TEXTS[language];
  const content = [{ p: x.shortcutsIntro }, ...x.shortcutGroups.flatMap(([heading, rows]) => [{ h2: heading }, { name: 'table', rows: [x.shortcutsColumns, ...rows.map(([keys, where, what]) => [{ text: keys }, where, what])] }])];
  return { slug: 'reference/keyboard-shortcuts', title: x.shortcuts, description: x.shortcutsDescription, content };
}

/** cliPage(messages, { language }) -> every npm script by use, each with what it does and its usage */
function cliPage(messages, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const usageOf = (script, written) => (x.cliUsage[script] && messages[x.cliUsage[script]]) || written;
  const content = [{ p: x.cliIntro }];
  for (const [heading, commands] of x.cliGroups) {
    content.push({ h2: heading });
    for (const [script, what, written] of commands) {
      const usage = usageOf(script, written);
      content.push({ h3: `npm run ${script}` }, { p: what }, ...(usage ? [code(usage, 'shell')] : []));
    }
  }
  content.push({ h2: x.mcpCommand }, { p: x.mcpCommandText });
  return { slug: 'reference/commands', title: x.cli, description: x.cliDescription, content };
}

const kindOf = (annotations) => (annotations.readOnlyHint ? 'read' : annotations.destructiveHint ? 'delete' : 'write');
const typeOf = (spec) => (spec.type === 'array' ? `list of ${spec.items?.type || 'values'}` : spec.type || '');

/** mcpPage(tools, messages, { language }) -> how agents connect, every tool with its arguments, every refusal */
function mcpPage(tools, messages, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const anchorOf = (name) => name.replace(/_/g, '-');
  const content = [
    { p: x.mcpIntro },
    { h2: x.mcpConnectTitle }, { name: 'table', rows: [x.mcpConnectColumns, ...x.mcpConnect] },
    { h2: x.mcpToolsTitle }, { p: x.mcpToolsText },
    { name: 'table', rows: [x.mcpToolsColumns, ...tools.map((tool) => [{ link: tool.name, href: `#${anchorOf(tool.name)}` }, x.mcpKinds[kindOf(tool.annotations)], tool.description])] },
  ];
  for (const tool of tools) {
    const { properties = {}, required = [] } = tool.inputSchema;
    content.push({ h3: tool.name }, { p: tool.description });
    const args = Object.entries(properties);
    if (args.length) content.push({ name: 'table', rows: [x.mcpArgsColumns, ...args.map(([name, spec]) => [{ text: name }, typeOf(spec), required.includes(name) ? x.yes : x.no, spec.description || ''])] });
  }
  const errors = Object.keys(messages).filter((k) => k.startsWith('mcp.error.'));
  content.push({ h2: x.mcpErrorsTitle }, { p: x.mcpErrorsText }, { name: 'table', rows: [x.mcpErrorsColumns, ...errors.map((k) => [{ text: k.slice('mcp.error.'.length) }, messages[k]])] });
  return { slug: 'reference/mcp-tools', title: x.mcp, description: x.mcpDescription, content };
}

/** referenceIndex(pages, { language }) -> the reference section's first page, linking each one */
function referenceIndex(pages, { language = 'en' } = {}) {
  const x = TEXTS[language];
  const items = pages.map((p) => [{ link: p.title, href: ref(pageFile(language, p.slug)) }, `: ${p.description}`]);
  return { slug: 'reference/index', title: x.reference, description: x.referenceDescription, content: [{ p: x.referenceIntro }, { h2: x.referenceLists }, { ul: items }] };
}

// the kinds the components' fields use, each once
const fieldKindsOf = (entries) => [...new Set(entries.flatMap((e) => (e.fields || []).map((f) => f.kind)))];

/** docsPages(entries, t, options) -> the catalog and one page per component, fragments left out */
function docsPages(entries, t, options) {
  const listed = entries.filter((e) => e.name !== 'fragment');
  if (!options.messages) return [catalogPage(listed, t, options), ...listed.map((e) => componentPage(e, t, options))];
  const [interfaceIndex, ...screens] = interfaceTextsPages(options.messages, options);
  const reference = [settingsPage(options.settingKeys || [], t, options), propertiesPage(options.propertyKeys || [], t, options), templatePage(options), fieldKindsPage(fieldKindsOf(entries), MODEL_TYPES, options), warningsPage(options.messages, options), errorsPage(options.messages, options), visitorTextsPage(options.messages, t, options), interfaceIndex, shortcutsPage(options), cliPage(options.messages, options), mcpPage(options.mcpTools || [], options.messages, options)];
  return [catalogPage(listed, t, options), ...listed.map((e) => componentPage(e, t, options)), referenceIndex(reference, options), ...reference, ...screens];
}

module.exports = { docsPages, componentPage, catalogPage, warningsPage, errorsPage, settingsPage, propertiesPage, templatePage, fieldKindsPage, visitorTextsPage, interfaceTextsPages, shortcutsPage, cliPage, mcpPage, sourceFacts, exampleHtml, referenceIndex, variantLabel, TEXTS, WRITTEN };
