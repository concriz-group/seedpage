'use strict';

/**
 * What the setup wizard does, apart from HTTP: the starters and the sites made
 * before, a live preview of a starter with the person's choices, signing in,
 * and creating a site (Drive, first build). Builds are kept in
 * memory, each under its own id, for the routes to serve.
 */

const crypto = require('crypto');
const { starterSite } = require('./starter-site');
const { chooseLanguages, starterLanguages } = require('./starter-languages');
const { languageNames } = require('./site-languages');
const { CATALOGS, shippedLanguages } = require('./locales');
const { canonicalizeTag } = require('./i18n');
const { placeOf, hostOf, HOSTS } = require('./site-registry');
const { folderPackage } = require('./files-site');

// the languages offered in lists; any other is typed as its code (es, pt-BR, de-CH)

// the gallery's thumbnails and the previews made while choosing
const KEEP_BUILDS = 24;
// how long a deleted site can be brought back
const KEEP_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const PREVIEW_SIZE = { width: 960, height: 600 };

class WizardError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

// a GitHub account or organization name
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** The organization typed for a site on GitHub, trimmed; empty for the person's own account. */
function ownerOf(owner) {
  const name = String(owner || '').trim();
  if (name && !OWNER.test(name)) throw new WizardError('invalid_owner');
  return name;
}

const REPO = /^[A-Za-z0-9._-]{1,100}$/;

/** A repository name typed in the wizard, trimmed; empty for one SeedPage suggests. */
function repoOf(name) {
  const repo = String(name || '').trim();
  if (repo && !REPO.test(repo)) throw new WizardError('invalid_repo');
  return repo;
}

/** The wizard's GitHub choices, checked: only the published pages are public unless the person chooses otherwise. */
function repoChoice(request) {
  const visibility = request.visibility || 'private';
  if (!['private', 'public'].includes(visibility)) throw new WizardError('bad_request');
  return { owner: ownerOf(request.owner), visibility, pagesRepo: repoOf(request.pagesRepo), sourcesRepo: repoOf(request.sourcesRepo) };
}

/** A site on GitHub as the list keeps it: a folder of this computer, its repository where it is shared (and, all public, published). */
const onGitHub = (made) => ({
  folderUrl: made.url,
  ...(made.private ? { sources: { owner: made.owner, repo: made.repo, private: true }, pages: { owner: made.owner, repo: made.pages } } : { github: { owner: made.owner, repo: made.repo } }),
});

/** A build's files by path (with a leading slash), the newest builds kept. */
function createBuildStore(keep = KEEP_BUILDS) {
  const builds = new Map();
  return {
    put(files) {
      const id = crypto.randomBytes(5).toString('hex');
      builds.set(id, new Map(files.map((f) => [f.path, f.content])));
      while (builds.size > keep) builds.delete(builds.keys().next().value);
      return id;
    },
    file: (id, path) => builds.get(id)?.get(path) ?? null,
    has: (id) => builds.has(id),
  };
}

/**
 * createWizardActions({ setup, starters, imagesOf, buildStarter, buildDrive, registry, store, locale, publish })
 *   setup(say) -> the Google setup (google-setup.js) reporting to say
 *   starters: { list() -> names, load(name) -> package }
 *   imagesOf(pkg, size) -> { file: bytes }; buildStarter(site) / buildDrive(root) -> files
 *   registry: site-registry.js: the sites, and the ones deleted
 *   locale: the wizard's language, for the starters' titles and the language offered first
 *   publish(site, say) -> { owner, repo, url }: puts a site online (put-online.js)
 *   previewOf(root) -> address or null: the site's preview in the local service (npm start)
 *   local: { create({ pkg, values, images }, say) -> { dir } } to keep a site only on this computer
 *     (git-site.js createLocalSite), null when this copy offers no such place;
 *   github: { create({ pkg, values, images }, say) -> { dir, owner, repo, url } } to keep a site
 *     on GitHub instead (git-site.js), null when this copy has no GitHub connection;
 *     buildFolder(dir) -> files of such a site
 *   palettesOf(pkg) -> the color combinations of the starter's theme
 *   trash: { moveToTrash(dir) -> where, moveBack(from, to), removeFolder(dir), trashDrive(root, say), restoreDrive(root, say),
 *     purgeDrive(root, say), deleteRepo(site, say), forget(site) } what deleting a site does where it is kept and here
 *   now() -> milliseconds: when a site is deleted, and how long it has been
 *   cloudflare: the Cloudflare token kept on this computer (cloudflare-session.js), null where it is not offered
 */
function createWizardActions({ setup, starters, imagesOf, buildStarter, buildDrive, registry, store = createBuildStore(), locale = 'en', publish, previewOf = async () => null, github = null, local = null, buildFolder = null, palettesOf = () => [], thumbOf = () => null, trash = null, now = Date.now, catalogs = CATALOGS, cloudflare = null }) {
  const cloudflareOf = () => {
    if (!cloudflare) throw new WizardError('bad_request');
    return cloudflare;
  };
  // a site is offered only in the languages SeedPage is translated into (its texts for visitors too)
  const offered = shippedLanguages(catalogs);
  const isOffered = (tag) => offered.some((t) => t.toLowerCase() === String(canonicalizeTag(String(tag || '')) || '').toLowerCase());
  const removedAt = (root) => {
    const site = registry.removed().find((s) => s.root === root);
    if (!site) throw new WizardError('unknown_site');
    return site;
  };
  const siteAt = (root) => {
    const site = registry.list().find((s) => s.root === root);
    if (!site) throw new WizardError('unknown_site');
    return site;
  };
  const known = (name) => {
    if (!starters.list().includes(name)) throw new WizardError('unknown_starter');
    return starters.load(name);
  };
  // language: the site's; also: the starter's other languages it is published in too
  // a combination's name in the wizard's language, or its base language, or English
  const labelOf = (label) => label[locale] || label[Object.keys(label).find((k) => k.split('-')[0] === locale.split('-')[0])] || label.en || '';
  const choices = ({ starter, name, palette, language, also = [] }, size) => {
    const written = known(starter);
    const extra = Array.isArray(also) ? also : [];
    const refused = [language, ...extra].find((tag) => tag && !isOffered(tag));
    if (refused) throw new WizardError('invalid_language', { tag: refused });
    let pkg;
    try {
      pkg = chooseLanguages(written, { main: language, others: Array.isArray(also) ? also : [] });
    } catch (err) {
      throw new WizardError('invalid_language', { tag: err.tag });
    }
    const chosen = palette ? palettesOf(written).find((p) => p.name === palette) : null;
    if (palette && !chosen) throw new WizardError('unknown_palette');
    const values = { name: String(name || '').trim() || pkg.manifest.title, ...(chosen ? { tokens: chosen.tokens } : {}) };
    return { pkg, values, images: () => imagesOf(pkg, size) };
  };

  return {
    state: () => ({
      account: setup().account(),
      starters: starters.list().map((n) => {
        const pkg = starters.load(n);
        const languages = starterLanguages(pkg);
        const first = languages.find((l) => l.tag === locale) || languages.find((l) => l.tag.split('-')[0] === locale.split('-')[0]) || languages[0];
        const { title, kind, segment, description } = chooseLanguages(pkg, { main: first.tag }).manifest;
        const palettes = palettesOf(pkg).map((p) => ({ name: p.name, label: labelOf(p.label), swatch: p.swatch }));
        // a picture kept with the starter shows it in the gallery at once; without one the page builds it
        const thumb = thumbOf(n, first.tag) ? `/thumbs/${n}/${first.tag.toLowerCase()}.webp` : null;
        return { name: n, title, kind, segment, description, languages, language: first.tag, palettes, thumb };
      }),
      languages: languageNames(offered),
      sites: registry.list().map((s) => ({ ...s, storage: placeOf(s).storage })),
      // where a new site can be kept: only on this computer, GitHub when this copy can sign in there, Google Drive
      storages: [...(local ? ['folder'] : []), ...(github ? ['git'] : []), 'drive'],
      // where a site can be published: both always offered
      hosts: HOSTS,
    }),

    /** The gallery's picture of a starter in a language -> bytes, or null */
    thumb: (name, tag) => thumbOf(name, tag),

    /** A live preview of a starter with the person's choices -> build id */
    async preview(request) {
      const { pkg, values, images } = choices(request, PREVIEW_SIZE);
      return store.put(await buildStarter(starterSite(pkg, { values, images: await images() })));
    },

    login: (say) => setup(say).login(),

    /** The site in the person's Drive, on GitHub (storage: 'git') or only on this computer ('folder'), built -> { name, root, folderUrl, build } */
    async create(request, say = () => {}) {
      const { pkg, values, images } = choices(request);
      if (request.storage === 'folder') {
        if (!local) throw new WizardError('bad_request');
        const made = await local.create({ pkg, values, images: await images() }, say);
        registry.add({ name: values.name, root: made.dir, folder: made.dir, starter: pkg.manifest.name });
        say('building');
        return { name: values.name, root: made.dir, folderUrl: null, storage: 'folder', build: store.put(await buildFolder(made.dir)) };
      }
      if (request.storage === 'git') {
        if (!github) throw new WizardError('no_github_client');
        const made = await github.create({ pkg, values, ...repoChoice(request), images: await images() }, say);
        registry.add({ name: values.name, root: made.dir, folder: made.dir, starter: pkg.manifest.name, ...onGitHub(made) });
        say('building');
        return { name: values.name, root: made.dir, folderUrl: made.url, build: store.put(await buildFolder(made.dir)) };
      }
      const site = await setup(say).create({ pkg, values, images: await images() });
      // remembered at once, so a site whose first build failed is still listed
      registry.add({ name: site.name, root: site.rootId, starter: pkg.manifest.name, folderUrl: site.url });
      say('building');
      return { name: site.name, root: site.rootId, folderUrl: site.url, build: store.put(await buildDrive(site.rootId)) };
    },

    /**
     * A site only on this computer moved: to GitHub (its folder and history kept) or into Google Drive
     * (written as a starter is; the folder then goes to the site trash, to restore a while) -> { name, root, storage }
     */
    async move(root, request, say = () => {}) {
      if (!['git', 'drive'].includes(request.to)) throw new WizardError('bad_request');
      const site = siteAt(root);
      if (placeOf(site).storage !== 'folder') throw new WizardError('not_local');
      if (request.to === 'git') {
        if (!github) throw new WizardError('no_github_client');
        const made = await github.move({ dir: site.folder, title: site.name, ...repoChoice(request) }, say);
        registry.add({ ...site, ...onGitHub(made) });
        return { name: site.name, root, storage: 'git' };
      }
      say('convertingSite');
      const { pkg, images, blocked } = folderPackage(await local.read(site.folder));
      if (blocked.length) throw new WizardError('convert_blocked', { what: blocked.join(', ') });
      const made = await setup(say).create({ pkg, values: { name: site.name }, images });
      registry.add({ name: site.name, root: made.rootId, ...(site.starter ? { starter: site.starter } : {}), folderUrl: made.url });
      say('trashingFolder');
      const trashedFolder = await trash.moveToTrash(site.folder);
      await trash.forget(site);
      registry.trash(root, { removedAt: now(), trashedFolder });
      return { name: site.name, root: made.rootId, storage: 'drive' };
    },

    /** A site made before: its preview in the local service ({ url }), or built again from Drive -> build id */
    async open(root, say = () => {}) {
      const site = siteAt(root);
      // kept up to date by the local service: nothing to build
      const url = await previewOf(root);
      if (url) return { url };
      say('building');
      return store.put(await (site.folder ? buildFolder(site.folder) : buildDrive(root)));
    },

    /**
     * The site online on its host, or on `host` (GitHub Pages or Cloudflare Pages; another than its own
     * switches it); the host, its repository or project and the address are remembered for the next time.
     */
    async online(root, say = () => {}, { host = null } = {}) {
      const site = siteAt(root);
      const out = await publish(site, say, { host });
      // the repository the pages went to, kept apart from private sources
      const pages = { owner: out.owner, repo: out.repo };
      const where = out.host === 'cloudflare-pages' ? { cloudflare: { project: out.project, account: out.account } } : site.sources ? { pages } : { github: pages };
      registry.add({ ...site, ...where, host: out.host, url: out.url });
      return { name: site.name, root, url: out.url, host: out.host, folderUrl: site.folderUrl, ...(out.left ? { left: out.left } : {}), ...(out.dnsNote ? { dnsNote: out.dnsNote } : {}) };
    },

    /** Where a site is published, for the publish panel: { url, host, hosts, cloudflare } */
    publishState(root) {
      const site = registry.list().find((s) => s.root === root) || {};
      return { url: site.url || null, host: hostOf(site), hosts: HOSTS, cloudflare: cloudflare ? cloudflare.state() : { connected: false } };
    },

    /** The Cloudflare token kept on this computer: pasted (checked first), its state (never the token), forgotten. */
    cloudflareConnect: (token, account) => cloudflareOf().connect(token, account),
    cloudflareState: () => (cloudflare ? cloudflare.state() : { connected: false }),
    cloudflareForget: () => cloudflareOf().forget(),

    /**
     * A site out of the list ('list': its files stay where they are and nothing is kept here) or
     * deleted ('delete'): kept KEEP_DAYS to restore, its Drive folder in Drive's trash or its folder
     * on this computer in SeedPage's own; its GitHub repository stays until it is deleted for good -> { name }
     */
    async remove(root, mode, say = () => {}) {
      const site = siteAt(root);
      if (!['list', 'delete'].includes(mode)) throw new WizardError('bad_request');
      if (mode === 'delete') {
        let trashedFolder = null;
        if (site.folder) {
          say('trashingFolder');
          trashedFolder = await trash.moveToTrash(site.folder);
        } else {
          say('trashingDrive');
          await trash.trashDrive(root, say);
        }
        await trash.forget(site);
        registry.trash(root, { removedAt: now(), ...(trashedFolder ? { trashedFolder } : {}) });
        return { name: site.name };
      }
      await trash.forget(site);
      registry.remove(root);
      return { name: site.name };
    },

    /** The sites deleted and the days left to restore them: [{ root, name, storage, removedAt, daysLeft }] */
    removed: () =>
      registry.removed().map((s) => ({
        root: s.root,
        name: s.name,
        storage: placeOf(s).storage,
        removedAt: s.removedAt,
        daysLeft: Math.max(0, KEEP_DAYS - Math.floor((now() - s.removedAt) / DAY_MS)),
      })),

    /** A deleted site back where it was and in the list -> { name } */
    async restore(root, say = () => {}) {
      const site = removedAt(root);
      if (site.trashedFolder) await trash.moveBack(site.trashedFolder, site.folder);
      else if (!site.folder) {
        say('restoringDrive');
        await trash.restoreDrive(root, say);
      }
      registry.restore(root);
      return { name: site.name };
    },

    /** A deleted site gone for good: its GitHub repository (a code asked), its copy here, or its Drive folder -> { name } */
    async purge(root, say = () => {}) {
      const site = removedAt(root);
      if (site.folder) {
        // its repositories on GitHub: one when everything is public, the sources and the published pages otherwise
        const { sources, pages } = placeOf(site);
        const repos = [sources, pages].filter((r, i, all) => r && all.findIndex((x) => x && x.owner === r.owner && x.repo === r.repo) === i);
        for (const repo of repos) {
          say('deletingRepo', { repo: `${repo.owner}/${repo.repo}` });
          await trash.deleteRepo({ ...site, github: { owner: repo.owner, repo: repo.repo } }, say);
        }
        if (site.trashedFolder) await trash.removeFolder(site.trashedFolder);
      } else {
        say('deletingDrive');
        await trash.purgeDrive(root, say);
      }
      registry.purge(root);
      return { name: site.name };
    },

    /** The deleted sites past KEEP_DAYS: their copies here gone (Drive empties its own trash), the list too */
    async expire() {
      for (const s of registry.removed().filter((x) => now() - x.removedAt > KEEP_DAYS * DAY_MS)) {
        if (s.trashedFolder) await trash.removeFolder(s.trashedFolder);
        registry.purge(s.root);
      }
    },

    store,
  };
}

module.exports = { createWizardActions, createBuildStore, WizardError, KEEP_DAYS };
