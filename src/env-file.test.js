'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { parseEnvFile, LOCAL_DEFAULTS } = require('./env-file');

test('parseEnvFile: NAME=value lines; comments, blanks and quotes are handled', () => {
  const text = '# local service\nPORT=8787\n\nSEEDPAGE_SITES_FILE="~/seedpage-local/sites.json"\nBAD LINE\nSEEDPAGE_X = spaced \n';
  assert.deepStrictEqual(parseEnvFile(text, { home: '/Users/ana' }), {
    PORT: '8787',
    SEEDPAGE_SITES_FILE: '/Users/ana/seedpage-local/sites.json',
    SEEDPAGE_X: 'spaced',
  });
});

test('LOCAL_DEFAULTS: the starting file names every setting the service needs except the token, with no environment values', () => {
  const parsed = parseEnvFile(LOCAL_DEFAULTS, { home: '/h' });
  assert.deepStrictEqual(Object.keys(parsed).sort(), ['PORT', 'SEEDPAGE_HISTORY_LOCATION', 'SEEDPAGE_SITES_FILE', 'SEEDPAGE_WORKSPACE']);
  assert.ok(!('SEEDPAGE_DEPLOY_TOKEN' in parsed), 'the token is never written to a file');
});
