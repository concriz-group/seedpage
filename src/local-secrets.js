'use strict';

/** Sign-in tokens and keys on the person's computer: JSON files only their owner can read. */

const fs = require('fs');
const path = require('path');

/** readSecret(file) -> the stored value, or null when there is none */
function readSecret(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeSecret(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

module.exports = { readSecret, writeSecret };
