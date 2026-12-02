'use strict';

/**
 * Putting a site online as the person, shared by the wizard and the CLI: their
 * GitHub session (kept on this computer), their Google sign-in for the site's
 * address in site.config, and a build from Drive with the person's sign-in.
 */

const { readSecret, writeSecret } = require('./local-secrets');
const { createGitHub } = require('./github');
const { signInWithCode } = require('./github-device');
const { putOnline } = require('./put-online');
const { setFolderAddress, folderAddress } = require('./git-site');
const { WizardError } = require('./wizard-actions');
const { placeOf, hostOf, HOSTS } = require('./site-registry');
const { putOnCloudflare } = require('./cloudflare-online');

/**
 * The GitHub token kept on this computer, or a new one from signing in with a code.
 * A kept token GitHub no longer accepts is dropped and the person signs in again, once, in the same step.
 * Work on private repositories asks `scope: 'repo'`: a token kept with less is replaced by a sign-in
 * with it, once, and kept (it serves public work too). Only those who choose private sources give it.
 */
const covers = (kept, wanted) => !wanted || wanted === 'public_repo' || kept === wanted;

function githubSession({ clientId, file, openUrl, signIn = signInWithCode, makeGitHub = createGitHub }) {
  return async function withGitHub(say, work, { scope = null } = {}, again = true) {
    const saved = readSecret(file) || {};
    let token = covers(saved.scope, scope) ? saved.token : null;
    const kept = Boolean(token);
    if (!token) {
      if (!clientId) throw new WizardError('no_github_client');
      if (scope === 'repo') say('githubPrivate');
      token = await signIn({ clientId, ...(scope ? { scope } : {}), show: ({ code, url }) => (say('githubCode', { code, url }), openUrl(url)) });
      writeSecret(file, scope ? { token, scope } : { token });
    }
    try {
      return await work(makeGitHub({ token }), token);
    } catch (err) {
      if (err.status !== 401) throw err;
      writeSecret(file, {});
      // a sign-in kept from before that GitHub no longer accepts: a new one, at once, instead of an error
      if (kept && again) return withGitHub(say, work, { scope }, false);
      throw err;
    }
  };
}

/**
 * githubOnce({ clientId, openUrl, scope }) -> (say, work): a sign-in with a code for one piece of
 * work that needs more than the kept sign-in may do (deleting a repository): the token is not kept.
 */
function githubOnce({ clientId, openUrl, scope, signIn = signInWithCode, makeGitHub = createGitHub }) {
  return async function withGitHubOnce(say, work) {
    if (!clientId) throw new WizardError('no_github_client');
    const token = await signIn({ clientId, scope, show: ({ code, url }) => (say('githubCode', { code, url }), openUrl(url)) });
    return work(makeGitHub({ token }));
  };
}

/**
 * createOnline({ files, setupOf, buildDrive, buildFolder, githubClient, openUrl, cloudflare }) -> (site, say, { host }) -> { host, url, left?, ... }
 * setupOf(say): the Google setup (google-setup.js); buildDrive(root) / buildFolder(dir) -> files;
 * cloudflare: the kept Cloudflare token (cloudflare-session.js), null where it is not offered.
 * host: GitHub Pages or Cloudflare Pages, the site's own when not named (GitHub Pages before its first
 * publish). A site kept on GitHub (site.folder) has its address written in its folder, as a commit
 * sent; GitHub Pages get its pages repository (placeOf), the sources' own only when everything is
 * public. Another host than the site's is a switch: it counts only once the new host published,
 * otherwise the old address is written back; `left` is the old address, still online.
 */
function createOnline({ files, setupOf, buildDrive, buildFolder = null, githubClient, openUrl, session = githubSession({ clientId: githubClient, file: files.github, openUrl }), setFolder = setFolderAddress, readFolder = folderAddress, cloudflare = null }) {
  return async (site, say = () => {}, { host = null } = {}) => {
    const place = placeOf(site);
    // its sources would stay only here while its pages are public: it moves to GitHub or Drive first
    if (place.storage === 'folder') throw new WizardError('move_first');
    const current = hostOf(site);
    const chosen = host || current || 'github-pages';
    if (!HOSTS.includes(chosen)) throw new WizardError('unknown_host');
    const switching = Boolean(current && current !== chosen);
    const scope = place.sources?.private ? 'repo' : null;

    const publish = async (github, token, cloudflareApi, account) => {
      const write = (url) => (site.folder ? setFolder({ dir: site.folder, token, url }) : setupOf(say).setSetting(site.root, 'domain', url));
      let written = false;
      const setAddress = (url) => ((written = true), write(url));
      const buildSite = site.folder ? () => buildFolder(site.folder) : buildDrive;
      try {
        if (chosen === 'cloudflare-pages') return await putOnCloudflare({ site, cloudflare: cloudflareApi, account, setAddress, buildSite, say });
        // an own domain in its settings stays its address (own-domain.js)
        const currentAddress = await (site.folder ? readFolder(site.folder) : setupOf(say).getSetting(site.root, 'domain'));
        // the published pages go to their public repository, never to private sources
        return await putOnline({ site: { ...site, github: place.pages || undefined }, github, currentAddress, say, setAddress, buildSite });
      } catch (err) {
        if (switching && written) await write(site.url.replace(/\/$/, ''));
        throw err;
      }
    };
    // a site kept on GitHub writes its address with its GitHub sign-in, whatever its host
    const withGitHub = (work) => (chosen === 'github-pages' || site.folder ? session(say, work, { scope }) : work(null, null));
    const out =
      chosen === 'cloudflare-pages'
        ? await (cloudflare || noCloudflare).withCloudflare((api, account) => withGitHub((github, token) => publish(github, token, api, account.id)))
        : await withGitHub((github, token) => publish(github, token));
    if (!switching) return { host: chosen, ...out };
    say('switched', { from: current, left: site.url });
    return { host: chosen, ...out, left: site.url };
  };
}

// where this copy offers no Cloudflare connection, a token is asked as when none is kept
const noCloudflare = {
  withCloudflare: async () => {
    throw new WizardError('cloudflare_token_needed');
  },
};

module.exports = { createOnline, githubSession, githubOnce };
