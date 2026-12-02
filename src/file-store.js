'use strict';

/** A store of JSON entries by Drive id, one file each in a folder (the cached drive's). */

const fs = require('fs');
const path = require('path');

const ID = /^[A-Za-z0-9_-]+$/;

function createFileStore(dir) {
  const fileOf = (id) => (ID.test(id) ? path.join(dir, `${id}.json`) : null);
  return {
    get(id) {
      const file = fileOf(id);
      try {
        return file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
      } catch {
        return null;
      }
    },
    set(id, entry) {
      const file = fileOf(id);
      if (!file) return;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(entry));
    },
    delete(id) {
      const file = fileOf(id);
      if (file) fs.rmSync(file, { force: true });
    },
  };
}

module.exports = { createFileStore };
