'use strict';

/** The console chat's conversations, one per site (`chats/<site>.json` in SeedPage home's workspace). */

const fs = require('fs/promises');
const path = require('path');

const refused = (code, message) => Object.assign(new Error(message), { code });
const empty = () => ({ messages: [], shown: [], plans: {}, usage: { input: 0, output: 0, cost: 0 } });

/** createChatStore({ dir }) -> { load(site), save(site, chat), clear(site) } */
function createChatStore({ dir }) {
  const folder = path.join(dir, 'chats');
  const fileOf = (site) => {
    if (!/^[\w.-]+$/.test(site) || site.startsWith('.')) throw refused('unknown_site', `site ${site}`);
    return path.join(folder, `${site}.json`);
  };
  return {
    load: async (site) => {
      const file = fileOf(site);
      return { ...empty(), ...(await fs.readFile(file, 'utf8').then(JSON.parse, () => ({}))) };
    },
    save: async (site, chat) => {
      const file = fileOf(site);
      await fs.mkdir(folder, { recursive: true });
      await fs.writeFile(file, JSON.stringify(chat), { mode: 0o600 });
    },
    clear: (site) => fs.rm(fileOf(site), { force: true }),
  };
}

module.exports = { createChatStore };
