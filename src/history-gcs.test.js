'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { createGcsHistory } = require('./history-gcs');

function fakeStorage() {
  const objects = new Map();
  return {
    objects,
    objects_: {
      insert: async ({ bucket, name, media }) => objects.set(`${bucket}/${name}`, media.body),
      list: async ({ bucket, prefix, maxResults }) => ({
        data: {
          items: [...objects.keys()]
            .filter((k) => k.startsWith(`${bucket}/${prefix}`))
            .sort()
            .slice(0, maxResults)
            .map((k) => ({ name: k.slice(bucket.length + 1) })),
        },
      }),
      get: async ({ bucket, object }) => ({ data: JSON.parse(objects.get(`${bucket}/${object}`)) }),
    },
  };
}

test('gcs history: one object per entry, latest first, no secrets', async () => {
  const fake = fakeStorage();
  let now = Date.parse('2026-10-10T10:00:00Z');
  const history = createGcsHistory({ storage: { objects: fake.objects_ }, bucket: 'cms-history', clock: () => (now += 1000) });
  await history.append({ id: 'b1', site: 'senda', status: 'published', authorization: 'Bearer secret' });
  await history.append({ id: 'b2', site: 'senda', status: 'unchanged' });
  await history.append({ id: 'c1', site: 'loja', status: 'failed' });

  assert.deepStrictEqual((await history.latest('senda', 10)).map((e) => e.id), ['b2', 'b1']);
  assert.deepStrictEqual((await history.latest('senda', 1)).map((e) => e.id), ['b2']);
  assert.deepStrictEqual(await history.latest('nobody', 5), []);
  const names = [...fake.objects.keys()];
  assert.ok(names.every((n) => /^cms-history\/history\/(senda|loja)\/\d{13}-[\w-]+\.json$/.test(n)), names.join());
  assert.ok([...fake.objects.values()].every((body) => !body.includes('secret')));
});

test('gcs history: site names cannot leave their prefix', async () => {
  const history = createGcsHistory({ storage: { objects: fakeStorage().objects_ }, bucket: 'b' });
  await assert.rejects(history.append({ site: '../x' }), /invalid site/);
  await assert.rejects(history.latest('a/b', 1), /invalid site/);
});
