'use strict';

/**
 * What SeedPage needs on this computer before it starts (start.sh, start.command, start.bat): a Node.js the
 * package accepts, and its dependencies installed as package-lock.json has them.
 */

const fs = require('fs');
const path = require('path');

/**
 * setupCheck({ nodeVersion, engines, lockTime, installedTime, missing }) -> { ready, nodeTooOld, install }
 *   engines: package.json's engines.node (">=20"); lockTime / installedTime: when package-lock.json and
 *   node_modules/.package-lock.json were written (installedTime null: nothing installed); missing: dependencies
 *   not found. install: null | 'not_installed' | 'missing' | 'outdated' (npm install is due)
 */
function setupCheck({ nodeVersion, engines, lockTime, installedTime, missing }) {
  const want = Number((String(engines || '').match(/\d+/) || [0])[0]);
  const nodeTooOld = Number(nodeVersion.split('.')[0]) < want ? { have: nodeVersion, want } : false;
  const install = installedTime === null ? 'not_installed' : missing.length ? 'missing' : lockTime > installedTime ? 'outdated' : null;
  return { ready: !nodeTooOld && !install, nodeTooOld, install };
}

const timeOf = (file) => {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
};

/** checkHere(dir) -> setupCheck of SeedPage in dir, as this Node and its node_modules are */
function checkHere(dir) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const missing = Object.keys(pkg.dependencies || {}).filter((name) => !fs.existsSync(path.join(dir, 'node_modules', name, 'package.json')));
  return setupCheck({ nodeVersion: process.versions.node, engines: pkg.engines?.node, lockTime: timeOf(path.join(dir, 'package-lock.json')), installedTime: timeOf(path.join(dir, 'node_modules', '.package-lock.json')), missing });
}

module.exports = { setupCheck, checkHere };
