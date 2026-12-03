'use strict';

/**
 * A site folder as a Git repository (isomorphic-git: no git to install), kept in step with its
 * copy on GitHub: each change a commit, commits sent, others' commits brought in and merged by
 * component (json-merge.js). What both sides changed in one component keeps ours, and is kept
 * in `.git/seedpage-conflicts.json` for the person to keep one version (resolve).
 *
 *   init({ url })            a repository for the folder, its first commit, GitHub's address
 *   clone({ url })           the folder as a copy of the repository at url
 *   commit(message)          -> the commit's id, or null when nothing changed
 *   setRemote(url)           GitHub's address for a folder that had none (a site moved there)
 *   hasRemote()              -> whether it has GitHub's address
 *   head()                   -> the last commit's id
 *   ahead()                  -> how many commits GitHub does not have yet
 *   push()                   our commits to GitHub; others' first, when GitHub has newer ones
 *   pull()                   -> { conflicts } after bringing in and merging GitHub's commits
 *   conflicts()              -> [{ file, at, ours, theirs }]
 *   resolve(file, at, side)  keep 'ours' or 'theirs' for one conflict, as a commit
 *
 * Without GitHub's address (a folder only on this computer) push and pull do nothing.
 * Errors carry `status` (HTTP) or `code` so the outbox knows what to try again (outbox.js).
 */

const fs = require('node:fs');
const path = require('node:path');
const git = require('isomorphic-git');
const nodeHttp = require('isomorphic-git/http/node');
const { mergeJson, resolve: putBack } = require('./json-merge');

const BRANCH = 'main';
const REMOTE = 'origin';
const IGNORED = ['.trash/'];
// inside .git, so it never goes to GitHub; .cms/conflicts.json is where a copy from before SeedPage kept it
const CONFLICTS = path.join('.git', 'seedpage-conflicts.json');
const OLD_CONFLICTS = path.join('.cms', 'conflicts.json');
const AUTHOR = { name: 'SeedPage', email: 'seedpage@localhost' };
// how a failure is told apart (outbox.js, the sync state)
const AUTH = 'auth';
const MERGE_FAILED = 'merge_failed';
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

// how many times a push GitHub refused is tried again after bringing in its commits
const PUSH_TRIES = 3;

function createGitRepo({ dir, token = null, author = AUTHOR, http = nodeHttp }) {
  const base = { fs, dir };
  // the token may be asked each time: a sign-in made after SeedPage started counts at once
  const onAuth = () => {
    const now = typeof token === 'function' ? token() : token;
    return now ? { username: 'x-access-token', password: now } : {};
  };
  const remoteRef = `refs/remotes/${REMOTE}/${BRANCH}`;
  const conflictsFile = path.join(dir, CONFLICTS);
  const oldConflictsFile = path.join(dir, OLD_CONFLICTS);

  // what GitHub answered, as the outbox reads it: a status, or a code for a refused sign-in
  const remoteCall = async (work) => {
    try {
      return await work();
    } catch (err) {
      const status = err.data?.statusCode;
      if (status) Object.assign(err, { status }, status === 401 || status === 403 ? { code: AUTH } : {});
      throw err;
    }
  };

  async function commit(message) {
    const changed = (await git.statusMatrix(base)).filter(([, head, work, stage]) => !(head === 1 && work === 1 && stage === 1));
    if (!changed.length) return null;
    for (const [filepath, , work] of changed) {
      if (work === 0) await git.remove({ ...base, filepath });
      else await git.add({ ...base, filepath });
    }
    return git.commit({ ...base, message, author });
  }

  // GitHub's branch as last fetched; null when never fetched, or when a fetch cut short left it naming a commit not here
  const remoteHead = async () => {
    const oid = await git.resolveRef({ ...base, ref: remoteRef }).catch(() => null);
    return oid && (await git.readCommit({ ...base, oid }).then(() => oid, () => null));
  };

  async function ahead() {
    const theirs = await remoteHead();
    const known = new Set(theirs ? (await git.log({ ...base, ref: remoteRef })).map((c) => c.oid) : []);
    return (await git.log({ ...base, ref: BRANCH })).filter((c) => !known.has(c.oid)).length;
  }

  const readConflicts = () => {
    try {
      return JSON.parse(fs.readFileSync(fs.existsSync(conflictsFile) ? conflictsFile : oldConflictsFile, 'utf8'));
    } catch {
      return [];
    }
  };
  const writeConflicts = (list) => {
    fs.writeFileSync(conflictsFile, json(list));
    fs.rmSync(oldConflictsFile, { force: true });
  };

  // the files both sides changed, with ours: the merge driver is told only a file's name
  async function bothChanged() {
    const [ours, theirs] = [await git.resolveRef({ ...base, ref: BRANCH }), await remoteHead()];
    const [was] = await git.findMergeBase({ ...base, oids: [ours, theirs] });
    const list = [];
    if (!was) return list;
    await git.walk({
      ...base,
      trees: [git.TREE({ ref: ours }), git.TREE({ ref: was }), git.TREE({ ref: theirs })],
      map: async (file, [o, b, t]) => {
        if (o && t && b && (await o.type()) === 'blob') {
          const [oo, bo, to] = [await o.oid(), await b.oid(), await t.oid()];
          if (oo !== bo && to !== bo && oo !== to) list.push({ file, text: Buffer.from(await o.content()).toString('utf8') });
        }
        return true;
      },
    });
    return list;
  }

  const hasRemote = async () => Boolean(await git.getConfig({ ...base, path: `remote.${REMOTE}.url` }));

  async function pull() {
    await commit('Changes made outside the console');
    if (!(await hasRemote())) return { conflicts: readConflicts() };
    await remoteCall(() => git.fetch({ ...base, http, onAuth, remote: REMOTE, ref: BRANCH, singleBranch: true }));
    if (!(await remoteHead())) return { conflicts: readConflicts() };
    const found = [];
    const changed = await bothChanged();
    const mergeDriver = ({ contents: [was, ours, theirs], path: name }) => {
      const file = changed.find((f) => path.posix.basename(f.file) === name && f.text === ours)?.file || name;
      // an image or other file both changed is not merged as text (it would break): the pull stops
      if (!/\.json$/.test(file)) return { cleanMerge: false, mergedText: ours };
      const parse = (text) => (text ? JSON.parse(text) : null);
      const { value, conflicts } = mergeJson(parse(was), parse(ours), parse(theirs));
      found.push(...conflicts.map((c) => ({ file, ...c })));
      return { cleanMerge: true, mergedText: json(value) };
    };
    await git.merge({ ...base, ours: BRANCH, theirs: remoteRef, author, message: 'Bring in changes from GitHub', mergeDriver }).catch((err) => {
      throw err.code === 'MergeConflictError' ? Object.assign(new Error(err.message), { code: MERGE_FAILED, files: err.data?.filepaths || [] }) : err;
    });
    await git.checkout({ ...base, ref: BRANCH, force: true });
    const files = new Set(found.map((c) => c.file));
    const conflicts = [...readConflicts().filter((c) => !files.has(c.file)), ...found];
    writeConflicts(conflicts);
    return { conflicts };
  }

  // the trash stays on this computer
  const ignoreLocal = () => {
    const ignore = path.join(dir, '.gitignore');
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, `${IGNORED.join('\n')}\n`);
  };

  const send = () => remoteCall(() => git.push({ ...base, http, onAuth, remote: REMOTE, ref: BRANCH }));

  return {
    async init({ url }) {
      await git.init({ ...base, defaultBranch: BRANCH });
      ignoreLocal();
      if (url) await git.addRemote({ ...base, remote: REMOTE, url, force: true });
      await commit('Start the site');
    },
    /** The folder as a copy of a repository on GitHub (a new one, with GitHub's first commit). */
    async clone({ url }) {
      await remoteCall(() => git.clone({ ...base, http, onAuth, url, ref: BRANCH, singleBranch: true }));
      ignoreLocal();
    },
    setRemote: (url) => git.addRemote({ ...base, remote: REMOTE, url, force: true }),
    commit,
    ahead,
    pull,
    hasRemote,
    head: () => git.resolveRef({ ...base, ref: BRANCH }).catch(() => null),
    async push() {
      if (!(await hasRemote()) || !(await ahead())) return;
      // refused as behind (PushRejectedError), or by GitHub when another push moved the branch meanwhile
      // (GitPushError): GitHub's commits brought in, then sent again, a few times at most
      for (let tries = 1; ; tries += 1) {
        try {
          return await send();
        } catch (err) {
          if ((err.code !== 'PushRejectedError' && err.code !== 'GitPushError') || tries === PUSH_TRIES) throw err;
          await pull();
        }
      }
    },
    conflicts: readConflicts,
    async resolve(file, at, side) {
      const list = readConflicts();
      const found = list.find((c) => c.file === file && JSON.stringify(c.at) === JSON.stringify(at));
      if (!found) return;
      if (side === 'theirs' && found.at.length) {
        const full = path.join(dir, file);
        fs.writeFileSync(full, json(putBack(JSON.parse(fs.readFileSync(full, 'utf8')), at, found.theirs)));
      }
      writeConflicts(list.filter((c) => c !== found));
      await commit(`Keep ${side === 'theirs' ? 'their' : 'our'} version of ${file}`);
    },
  };
}

module.exports = { createGitRepo, BRANCH };
