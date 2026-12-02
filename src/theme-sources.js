'use strict';

/**
 * Where themes come from besides SeedPage's own: folders and git repositories
 * pinned to a version (a tag or a branch), such as a company's "commons" that
 * several sites extend. A repository is cloned once per address and version
 * into a cache folder. Sources come from the sites file, which the people
 * running the service write; Drive never names one.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { loadThemeFrom } = require('./themes');

/** createThemeSources({ cacheDir, exec }) -> { dirsOf(sources), loaderFor(sources) } */
function createThemeSources({ cacheDir, exec }) {
  const clones = new Map();

  function cloneOf({ git, ref }) {
    const dir = path.join(cacheDir, crypto.createHash('sha1').update(`${git}#${ref}`).digest('hex').slice(0, 16));
    if (fs.existsSync(dir)) return Promise.resolve(dir);
    if (!clones.has(dir)) {
      const tmp = `${dir}.tmp-${process.pid}`;
      const work = (async () => {
        fs.mkdirSync(cacheDir, { recursive: true });
        fs.rmSync(tmp, { recursive: true, force: true });
        try {
          await exec('git', ['clone', '--depth', '1', '--branch', ref, git, tmp]);
        } catch (err) {
          throw new Error(`cannot clone ${git} at ${ref}: ${err.message}`);
        }
        fs.renameSync(tmp, dir);
        return dir;
      })();
      clones.set(dir, work);
      work.catch(() => clones.delete(dir));
    }
    return clones.get(dir);
  }

  /** The folders holding the sources' themes, in order. */
  const dirsOf = (sources = []) => Promise.all(sources.map((s) => (s.git ? cloneOf(s) : Promise.resolve(path.resolve(s.path)))));

  /** A loadTheme(name) for the pipeline that also looks in the sources. */
  async function loaderFor(sources = []) {
    const dirs = await dirsOf(sources);
    return (name) => loadThemeFrom(name, dirs);
  }

  return { dirsOf, loaderFor };
}

module.exports = { createThemeSources };
