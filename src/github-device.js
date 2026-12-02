'use strict';

/**
 * Signing in to GitHub with a code (OAuth device flow): the application shows a
 * short code, the person types it at github.com/login/device and allows SeedPage.
 * No password, token or callback address on this computer.
 */

const SCOPE = 'public_repo';

class GitHubSignInError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

async function postForm(fetch, url, form) {
  const res = await fetch(url, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form).toString() });
  return res.json();
}

/**
 * signInWithCode({ clientId, fetch, sleep, show }) -> access token
 * show({ code, url }) tells the person the code and where to type it.
 */
async function signInWithCode({ clientId, fetch = globalThis.fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), show, now = () => Date.now(), scope = SCOPE }) {
  const start = await postForm(fetch, 'https://github.com/login/device/code', { client_id: clientId, scope });
  if (!start.device_code) throw new GitHubSignInError(start.error || 'device_flow_unavailable');
  show({ code: start.user_code, url: start.verification_uri });
  let interval = (start.interval || 5) * 1000;
  const deadline = now() + (start.expires_in || 900) * 1000;
  while (now() < deadline) {
    await sleep(interval);
    const answer = await postForm(fetch, 'https://github.com/login/oauth/access_token', { client_id: clientId, device_code: start.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' });
    if (answer.access_token) return answer.access_token;
    if (answer.error === 'slow_down') interval = (answer.interval || interval / 1000 + 5) * 1000;
    else if (answer.error !== 'authorization_pending') throw new GitHubSignInError(answer.error || 'failed');
  }
  throw new GitHubSignInError('expired_token');
}

module.exports = { signInWithCode, GitHubSignInError, SCOPE };
