#!/usr/bin/env node
'use strict';

// Before SeedPage starts (start.sh, start.bat): exit 0 ready, 2 Node too old (said), 3 npm install is due (said).
const path = require('path');
const { checkHere } = require('../src/setup-check');

const out = checkHere(path.join(__dirname, '..'));
if (out.nodeTooOld) {
  console.error(`SeedPage needs Node.js ${out.nodeTooOld.want} or later (this computer has ${out.nodeTooOld.have}): https://nodejs.org`);
  process.exit(2);
}
if (out.install) {
  const why = { not_installed: 'its packages are not installed yet', missing: 'some of its packages are missing', outdated: 'its packages changed since they were installed' }[out.install];
  console.log(`Installing what SeedPage needs (${why})…`);
  process.exit(3);
}
