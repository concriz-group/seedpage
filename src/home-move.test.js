'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { moveHome, settleHome } = require('./home-move');

// the old home as start.bat made it: a folder beside SeedPage, its paths written relative to it
function setup() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-home-'));
  const from = path.relative(process.cwd(), path.join(tmp, 'old', '.seedpage'));
  const to = path.join(tmp, 'user', '.seedpage');
  const elsewhere = path.relative(process.cwd(), path.join(tmp, 'my-site'));
  const site = path.join(from, 'sites', 'bistro');
  fs.mkdirSync(site, { recursive: true });
  fs.writeFileSync(path.join(site, 'site.json'), '{}');
  fs.writeFileSync(path.join(from, 'google-user.json'), '{"token":"x"}');
  fs.writeFileSync(
    path.join(from, 'sites.json'),
    JSON.stringify({
      sites: [
        { name: 'Bistro', root: site, folder: site },
        { name: 'Drive', root: '1AbC' },
        { name: 'Mine', root: elsewhere, folder: elsewhere },
      ],
      removed: [{ name: 'Gone', root: path.join(from, 'sites', 'gone'), folder: path.join(from, 'sites', 'gone'), trashedFolder: path.join(from, 'trash', '1-gone') }],
    })
  );
  return { tmp, from, to, elsewhere };
}

test('moveHome: moves SeedPage home and points its sites at their new folders', () => {
  const { tmp, from, to } = setup();
  assert.strictEqual(moveHome({ from, to }), 'moved');
  assert.strictEqual(fs.existsSync(from), false);
  assert.strictEqual(fs.readFileSync(path.join(to, 'google-user.json'), 'utf8'), '{"token":"x"}');
  assert.ok(fs.existsSync(path.join(to, 'sites', 'bistro', 'site.json')));
  const { sites, removed } = JSON.parse(fs.readFileSync(path.join(to, 'sites.json'), 'utf8'));
  const bistro = path.join(to, 'sites', 'bistro');
  assert.deepStrictEqual(sites, [
    { name: 'Bistro', root: bistro, folder: bistro },
    { name: 'Drive', root: '1AbC' },
    { name: 'Mine', root: path.join(tmp, 'my-site'), folder: path.join(tmp, 'my-site') },
  ]);
  assert.deepStrictEqual(removed, [{ name: 'Gone', root: path.join(to, 'sites', 'gone'), folder: path.join(to, 'sites', 'gone'), trashedFolder: path.join(to, 'trash', '1-gone') }]);
});

test('moveHome: copies across drives, where a rename cannot go', () => {
  const { from, to } = setup();
  const crossDrive = () => {
    throw Object.assign(new Error('cross-device link not permitted'), { code: 'EXDEV' });
  };
  assert.strictEqual(moveHome({ from, to, rename: crossDrive }), 'moved');
  assert.strictEqual(fs.existsSync(from), false);
  assert.ok(fs.existsSync(path.join(to, 'sites', 'bistro', 'site.json')));
});

test('moveHome: any other failure to move stops it, the old home untouched', () => {
  const { from, to } = setup();
  const busy = () => {
    throw Object.assign(new Error('busy'), { code: 'EBUSY' });
  };
  assert.throws(() => moveHome({ from, to, rename: busy }), /busy/);
  assert.ok(fs.existsSync(path.join(from, 'sites.json')));
});

test('moveHome: nothing to move, or a home already there, changes nothing', () => {
  const { from, to } = setup();
  assert.strictEqual(moveHome({ from: path.join(from, 'none'), to }), null);
  fs.mkdirSync(to, { recursive: true });
  assert.strictEqual(moveHome({ from, to }), 'left');
  assert.ok(fs.existsSync(path.join(from, 'sites.json')));
  assert.deepStrictEqual(fs.readdirSync(to), []);
});

test('moveHome: a home without a list of sites moves as it is', () => {
  const { from, to } = setup();
  fs.rmSync(path.join(from, 'sites.json'));
  assert.strictEqual(moveHome({ from, to }), 'moved');
  assert.strictEqual(fs.existsSync(path.join(to, 'sites.json')), false);
});

test('settleHome: moves a former home and says so; a home with none is left alone', () => {
  const said = [];
  const say = (key, params) => said.push([key, params]);
  const moves = [];
  const move = (args) => (moves.push(args), 'moved');
  const google = { home: '/u/.seedpage', formerHome: '.seedpage' };
  assert.strictEqual(settleHome(google, say, move), google);
  assert.deepStrictEqual(moves, [{ from: '.seedpage', to: '/u/.seedpage' }]);
  assert.deepStrictEqual(said, [['cli.home.moved', { from: path.resolve('.seedpage'), to: '/u/.seedpage' }]]);
  settleHome({ home: '/u/.seedpage' }, say, move);
  settleHome(google, say, () => null);
  assert.strictEqual(moves.length, 1);
  assert.strictEqual(said.length, 1);
  const { from, to } = setup();
  settleHome({ home: to, formerHome: from }, say);
  assert.ok(fs.existsSync(path.join(to, 'sites.json')));
});
