'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const git = require('isomorphic-git');
const http = require('isomorphic-git/http/node');
const { createGitRepo } = require('./git-repo');
const { startGitServer } = require('../fixtures/git-server');

const PAGE = 'content/pages/en/index.json';
const c = (id, text) => ({ name: 'text', id, rows: [[text]] });

/** A site on the test server and two people's copies of it. */
async function twoCopies(t) {
  const server = await startGitServer();
  t.after(() => server.close());
  server.bare('site');
  const url = server.url('site');
  const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cms-git-'));
  const write = (dir, file, value) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
  };
  const read = (dir, file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const a = folder();
  write(a, PAGE, { title: 'Home', content: [c('x', 'X'), c('y', 'Y')] });
  write(a, 'conf/site.json', { site: [['key', 'value'], ['name', 'Folha']] });
  const repoA = createGitRepo({ dir: a, token: 'tok', author: { name: 'Ana', email: 'ana@example.com' } });
  await repoA.init({ url });
  await repoA.push();
  const b = folder();
  await git.clone({ fs, http, dir: b, url, onAuth: () => ({ username: 'x', password: 'tok2' }) });
  const repoB = createGitRepo({ dir: b, token: 'tok2' });
  return { server, url, a, b, repoA, repoB, write, read };
}

test('git repo: a change is a commit, sent to GitHub with the token, counted until sent', async (t) => {
  const { a, repoA, write, server } = await twoCopies(t);
  assert.strictEqual(await repoA.ahead(), 0);
  assert.ok(server.seen.some((auth) => auth && Buffer.from(auth.split(' ')[1], 'base64').toString().endsWith(':tok')));
  assert.strictEqual(fs.readFileSync(path.join(a, '.gitignore'), 'utf8'), '.trash/\n');
  assert.strictEqual(await repoA.commit('Nothing'), null);
  write(a, PAGE, { title: 'Home 2', content: [] });
  write(a, '.trash/1/old.json', {});
  fs.rmSync(path.join(a, 'conf/site.json'));
  assert.ok(await repoA.commit('Edit /en/'));
  assert.strictEqual(await repoA.ahead(), 1);
  const [last] = await git.log({ fs, dir: a, depth: 1 });
  assert.deepStrictEqual([last.commit.message, last.commit.author.name], ['Edit /en/\n', 'Ana']);
  await repoA.push();
  await repoA.push();
  assert.strictEqual(await repoA.ahead(), 0);
});

test('git repo: a GitHub branch pointing to a commit never fetched counts every change as not sent', async (t) => {
  const { a, repoA, write } = await twoCopies(t);
  fs.writeFileSync(path.join(a, '.git/refs/remotes/origin/main'), 'c581a196efdb1569efc6fb5e96fa5a0d5678cf70\n');
  write(a, PAGE, { title: 'Home 2', content: [] });
  await repoA.commit('Edit /en/');
  assert.strictEqual(await repoA.ahead(), 2);
});

test('git repo: two people\'s changes to different components merged; one sent after the other', async (t) => {
  const { a, b, repoA, repoB, write, read } = await twoCopies(t);
  write(a, PAGE, { title: 'Home', content: [c('x', 'X by A'), c('y', 'Y')] });
  await repoA.commit('A edits x');
  await repoA.push();
  write(b, PAGE, { title: 'Home', content: [c('x', 'X'), c('y', 'Y by B')] });
  await repoB.commit('B edits y');
  await repoB.push();
  assert.deepStrictEqual(read(b, PAGE).content, [c('x', 'X by A'), c('y', 'Y by B')]);
  assert.strictEqual(await repoB.ahead(), 0);
  const { conflicts } = await repoA.pull();
  assert.deepStrictEqual(conflicts, []);
  assert.deepStrictEqual(read(a, PAGE).content, [c('x', 'X by A'), c('y', 'Y by B')]);
});

test('git repo: one component changed by both is kept as ours, listed, and resolved by the person', async (t) => {
  const { a, b, repoA, repoB, write, read } = await twoCopies(t);
  write(a, PAGE, { title: 'Home', content: [c('x', 'Mine'), c('y', 'Y')] });
  await repoA.commit('A edits x');
  await repoA.push();
  write(b, PAGE, { title: 'Home', content: [c('x', 'Yours'), c('y', 'Y')] });
  write(b, 'conf/site.json', { site: [['key', 'value'], ['name', 'Leaf']] });
  await repoB.commit('B edits x');
  const { conflicts } = await repoB.pull();
  assert.deepStrictEqual(conflicts, [{ file: PAGE, at: ['content', 'id:x'], ours: c('x', 'Yours'), theirs: c('x', 'Mine') }]);
  assert.deepStrictEqual(read(b, PAGE).content[0], c('x', 'Yours'));
  assert.deepStrictEqual(repoB.conflicts(), conflicts);
  assert.ok(fs.existsSync(path.join(b, '.git', 'seedpage-conflicts.json')), 'the conflicts stay out of Git');
  await repoB.resolve(PAGE, ['nope'], 'theirs');
  await repoB.resolve(PAGE, ['content', 'id:x'], 'theirs');
  assert.deepStrictEqual(read(b, PAGE).content[0], c('x', 'Mine'));
  assert.deepStrictEqual(repoB.conflicts(), []);
  await repoB.push();
  assert.strictEqual(await repoB.ahead(), 0);
  assert.deepStrictEqual((await repoA.pull()).conflicts, []);
  assert.strictEqual(read(a, 'conf/site.json').site[1][1], 'Leaf');
});

test('git repo: an image both replaced stops the pull; GitHub refusing the token is an auth error', async (t) => {
  const { a, b, repoA, repoB, write, url } = await twoCopies(t);
  write(a, 'content/assets/logo.png', 'A');
  await repoA.commit('A logo');
  await repoA.push();
  write(b, 'content/assets/logo.png', 'B');
  await repoB.commit('B logo');
  await assert.rejects(repoB.pull(), { code: 'merge_failed' });
  await repoA.resolve('x', [], 'ours');
  const refused = createGitRepo({ dir: a, http: { request: async () => ({ url, statusCode: 401, statusMessage: 'no', headers: {}, body: [] }) } });
  await assert.rejects(refused.pull(), { status: 401, code: 'auth' });
  const down = createGitRepo({ dir: a, http: { request: async () => { throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' }); } } });
  await assert.rejects(down.pull(), { code: 'ECONNREFUSED' });
});

test('git repo: a folder without GitHub yet keeps its commits', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-git-'));
  fs.writeFileSync(path.join(dir, 'a.json'), '{}\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), 'x\n');
  const repo = createGitRepo({ dir });
  await repo.init({});
  assert.strictEqual(await repo.ahead(), 1);
  await repo.push();
  assert.deepStrictEqual(await repo.pull(), { conflicts: [] });
  assert.strictEqual(await repo.head(), (await git.log({ fs, dir, depth: 1 }))[0].oid);
  assert.strictEqual(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'), 'x\n');
});

test('git repo: conflicts left in .cms/ by a copy from before SeedPage are still listed', async (t) => {
  const { a, repoA } = await twoCopies(t);
  const old = [{ file: PAGE, at: ['content', 'id:x'], ours: c('x', 'Yours'), theirs: c('x', 'Mine') }];
  fs.mkdirSync(path.join(a, '.cms'));
  fs.writeFileSync(path.join(a, '.cms', 'conflicts.json'), JSON.stringify(old));
  assert.deepStrictEqual(repoA.conflicts(), old);
});

test('git repo: a folder only on this computer gets GitHub\'s address and sends its whole history', async (t) => {
  const server = await startGitServer();
  t.after(() => server.close());
  server.bare('moved');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-git-'));
  fs.writeFileSync(path.join(dir, 'a.json'), '{}\n');
  const repo = createGitRepo({ dir, token: 'tok' });
  await repo.init({});
  for (const n of [1, 2]) {
    fs.writeFileSync(path.join(dir, 'a.json'), `{"n":${n}}\n`);
    await repo.commit(`Edit ${n}`);
  }
  assert.strictEqual(await repo.hasRemote(), false);
  await repo.setRemote(server.url('moved'));
  assert.strictEqual(await repo.hasRemote(), true);
  assert.strictEqual(await repo.ahead(), 3);
  await repo.push();
  assert.strictEqual(await repo.ahead(), 0);
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-copy-'));
  await git.clone({ fs, http, dir: copy, url: server.url('moved'), onAuth: () => ({ username: 'x', password: 'tok' }) });
  assert.deepStrictEqual((await git.log({ fs, dir: copy })).map((c) => c.commit.message.trim()), ['Edit 2', 'Edit 1', 'Start the site']);
});

test('git repo: GitHub refusing a push because the branch moved meanwhile: brought in and sent again', async (t) => {
  const { a, b, repoA, repoB, write, read } = await twoCopies(t);
  // B's copy sends through a GitHub that refuses its first push, as when another push lands between its fetch and its push
  let refused = false;
  const flaky = { request: async (req) => {
    if (!refused && req.method === 'POST' && req.url.endsWith('git-receive-pack')) {
      refused = true;
      throw Object.assign(new Error('One or more branches were not updated'), { code: 'GitPushError' });
    }
    return http.request(req);
  } };
  const repoFlaky = createGitRepo({ dir: b, token: 'tok2', http: flaky });
  write(a, PAGE, { title: 'Home', content: [c('x', 'X by A'), c('y', 'Y')] });
  await repoA.commit('A edits x');
  await repoA.push();
  write(b, PAGE, { title: 'Home', content: [c('x', 'X'), c('y', 'Y by B')] });
  await repoFlaky.commit('B edits y');
  await repoFlaky.push();
  assert.ok(refused);
  assert.strictEqual(await repoB.ahead(), 0);
  assert.deepStrictEqual(read(b, PAGE).content, [c('x', 'X by A'), c('y', 'Y by B')]);
});
