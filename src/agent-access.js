'use strict';

/**
 * Whether AI agents may use SeedPage's MCP server on this computer, and their key
 * (`agents.json` in SeedPage home's workspace), plus the port the service runs on
 * (`service.json`), which the stdio bridge reads to reach it.
 */

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const randomHex = () => crypto.randomBytes(16).toString('hex');

/** createAgentAccess({ dir, randomKey }) -> { state, turnOn, turnOff, newKey, allows(key), port, setPort(port) } */
function createAgentAccess({ dir, randomKey = randomHex }) {
  const file = (name) => path.join(dir, name);
  const readJson = (name) => fs.readFile(file(name), 'utf8').then(JSON.parse, () => ({}));
  const writeJson = async (name, value) => {
    await fs.mkdir(dir, { recursive: true });
    // the key lets a program write the person's Drive: readable by them only
    await fs.writeFile(file(name), JSON.stringify(value), { mode: 0o600 });
    return value;
  };
  const state = async () => {
    const saved = await readJson('agents.json');
    return { on: saved.on === true, key: typeof saved.key === 'string' ? saved.key : null };
  };
  const save = (value) => writeJson('agents.json', value);

  return {
    state,
    turnOn: async () => {
      const now = await state();
      return save({ on: true, key: now.key || randomKey() });
    },
    turnOff: async () => save({ ...(await state()), on: false }),
    newKey: async () => save({ ...(await state()), key: randomKey() }),
    allows: async (key) => {
      const now = await state();
      if (!now.on || !now.key || typeof key !== 'string' || key.length !== now.key.length) return false;
      return crypto.timingSafeEqual(Buffer.from(key), Buffer.from(now.key));
    },
    port: async () => (await readJson('service.json')).port || null,
    setPort: (port) => writeJson('service.json', { port }),
  };
}

module.exports = { createAgentAccess };
