'use strict';

/**
 * The writing half of the Drive contract (drive-client.js) over a site folder, for the author's
 * operations that make, copy, move and remove files (author-write.js): ids are paths in the
 * folder, a Sheet is a JSON file of tabs, a Doc a JSON page file. Removed files go to the
 * folder's `.trash`, where they can be brought back, as Drive's trash keeps them.
 */

const fs = require('node:fs/promises');
const path = require('node:path');

// what is outside the folder is not there (author-read.js)
const NOT_FOUND = 'not_found';
const JSON_KINDS = { sheet: () => ({}), doc: () => ({ title: '', content: [] }) };
const text = (value) => `${JSON.stringify(value, null, 2)}\n`;

function createFilesDrive({ dir, clock = Date.now }) {
  const root = path.resolve(dir);
  const abs = (id) => {
    const full = path.resolve(root, id === '.' ? '' : id);
    if (full !== root && !full.startsWith(root + path.sep)) throw Object.assign(new Error(`outside the site: ${id}`), { code: NOT_FOUND });
    return full;
  };
  const idOf = (full) => path.relative(root, full).split(path.sep).join('/') || '.';
  const place = (folder, parts) => path.join(abs(folder || '.'), ...parts);

  async function writeNew(full, content) {
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, content, { flag: 'wx' });
    return { id: idOf(full) };
  }

  return {
    setText: (id, text) => fs.writeFile(abs(id), String(text)),
    getSheet: async (id) => JSON.parse(await fs.readFile(abs(id), 'utf8')),
    async setSheetTabs(id, tabs, { replaceFirst = false } = {}) {
      const current = replaceFirst ? {} : JSON.parse(await fs.readFile(abs(id), 'utf8'));
      await fs.writeFile(abs(id), text({ ...current, ...tabs }));
    },
    createFile: ({ folder, path: parts = [], name, kind }) => writeNew(place(folder, [...parts, `${name}.json`]), text(JSON_KINDS[kind]())),
    uploadFile: ({ folder, path: parts = [], name, bytes }) => writeNew(place(folder, [...parts, name]), bytes),
    async createFolder({ folder, path: parts = [], name }) {
      const full = place(folder, [...parts, name]);
      await fs.mkdir(full, { recursive: true });
      return { id: idOf(full) };
    },
    async copyFile(id, folder, parts = [], name = null) {
      const from = abs(id);
      const full = place(folder, [...parts, name ? `${name}${path.extname(from)}` : path.basename(from)]);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.copyFile(from, full);
      return { id: idOf(full) };
    },
    async moveFile(id, { folder = null, path: parts = [], name = null } = {}) {
      const from = abs(id);
      const full = path.join(folder ? place(folder, parts) : path.dirname(from), name ? `${name}${path.extname(from)}` : path.basename(from));
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.rename(from, full);
      return { id: idOf(full) };
    },
    async trashFile(id) {
      const to = path.join(root, '.trash', String(clock()), id);
      await fs.mkdir(path.dirname(to), { recursive: true });
      await fs.rename(abs(id), to);
    },
  };
}

module.exports = { createFilesDrive };
