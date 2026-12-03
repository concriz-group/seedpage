'use strict';

/**
 * Putting a site online on GitHub Pages, from the person's own GitHub account:
 * a repository for the site (made once, under a free name), the site's address
 * written into site.config, a build from Drive with that address, the files sent
 * as one commit, Pages turned on, and a wait until GitHub has published it.
 * Progress goes to `say(code, params)`.
 */

const { slugify } = require('./doc-content');
const { ownDomainOf, dnsRecords } = require('./own-domain');

const DESCRIPTION = 'A site written in Google Docs and published with SeedPage';
const WAIT_MS = 5000;
// how many times a build GitHub failed is asked again before the publish gives up
const REBUILDS = 2;
// a publish error (its text in the publish panel and the wizard), not an editor warning
const DOMAIN_REFUSED = 'pages_domain_refused';

/** firstFree(wanted, taken(name) -> boolean, max) -> the name as a slug not taken yet: bistro, bistro-2... */
async function firstFree(wanted, taken, max = 100) {
  const base = (slugify(wanted) || 'site').slice(0, max - 4).replace(/-+$/, '');
  for (let i = 1; ; i += 1) {
    const name = i === 1 ? base : `${base}-${i}`;
    if (!(await taken(name))) return name;
  }
}

/** The site's name as a repository name not taken yet: bistro, bistro-2... */
const freeName = (github, owner, wanted) => firstFree(wanted, async (name) => Boolean(await github.repo(owner, name)));

/**
 * putOnline({ site: { root, name, github? }, github, currentAddress, setAddress(url), buildSite(root) -> files, say, sleep })
 *   -> { owner, repo, url, commit, dns?, dnsNote? }
 * site.github ({ owner, repo }) is the repository of an earlier publish, reused.
 * currentAddress: the site's address now; an own domain there is kept (own-domain.js), with the
 * DNS records to create said last.
 */
async function putOnline({ site, github, currentAddress = '', setAddress, buildSite, say = () => {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), attempts = 60 }) {
  // before anything is made: an address with a path stops here (own_domain_path)
  const domain = ownDomainOf(currentAddress);
  const owner = site.github?.owner || (await github.login());
  let repo = site.github?.repo;
  if (!repo) {
    repo = await freeName(github, owner, site.name);
    say('creatingRepo', { repo: `${owner}/${repo}` });
    await github.createRepo(repo, DESCRIPTION);
  }
  const address = domain ? `https://${domain}` : `https://${owner.toLowerCase()}.github.io/${repo}`;
  say('settingAddress', { url: `${address}/` });
  await setAddress(address);
  say('building');
  const files = await buildSite(site.root);
  say('uploading', { count: files.length });
  // .nojekyll: GitHub Pages serves the files as they are
  // CNAME: the domain stays on Pages across publishes, each of which replaces docs/
  const extra = [{ path: '/.nojekyll', content: '' }, ...(domain ? [{ path: '/CNAME', content: `${domain}\n` }] : [])];
  const commit = await github.publish({ owner, repo, files: [...files, ...extra], message: `Publish ${site.name}` });
  say('enablingPages');
  await github.enablePages({ owner, repo });
  await github.setPagesDomain({ owner, repo, domain }).catch((err) => {
    if (!domain || !err.status) throw err;
    throw Object.assign(new Error(err.message), { code: DOMAIN_REFUSED, details: { domain, message: err.message } });
  });
  say('waitingPages');
  let rebuilds = 0;
  for (let i = 0; i < attempts; i += 1) {
    const state = await github.pagesBuild(owner, repo);
    if (state === 'built') break;
    if (state === 'errored') {
      // GitHub fails a build pushed close behind others (the commits of changes made outside the console): built again
      if (rebuilds === REBUILDS) {
        const err = new Error('GitHub Pages could not publish the site');
        err.code = 'pages_failed';
        throw err;
      }
      rebuilds += 1;
      await github.rebuildPages(owner, repo);
    }
    await sleep(WAIT_MS);
  }
  if (!domain) return { owner, repo, url: `${address}/`, commit };
  const dns = dnsRecords(domain, owner);
  const account = `${owner.toLowerCase()}.github.io`;
  const apex = dns.filter((r) => r.type === 'A').map((r) => r.value);
  // dnsNote: the same step for the interfaces that show it again once the publish ends
  const dnsNote = apex.length ? { code: 'dnsApex', params: { domain, addresses: apex.join(', '), account } } : { code: 'dnsSub', params: { domain, account } };
  say(dnsNote.code, dnsNote.params);
  return { owner, repo, url: `${address}/`, commit, dns, dnsNote };
}

module.exports = { putOnline, freeName, firstFree };
