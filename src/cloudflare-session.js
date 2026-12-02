'use strict';

/**
 * The Cloudflare token kept on this computer (an owner-only file beside the GitHub sign-in):
 * checked before it is kept, never given back, forgotten on request or when Cloudflare refuses it.
 */

const { readSecret, writeSecret } = require('./local-secrets');
const { createCloudflare } = require('./cloudflare');

// Cloudflare's own refusals of the token, not those of other services the work may call
const REFUSED = ['cloudflare_token_invalid', 'cloudflare_permission'];
const refusal = (code, details = {}) => Object.assign(new Error(code), { code, details });

/**
 * cloudflareSession({ file, makeCloudflare }) -> { connect(token, account?), state(), forget(), withCloudflare(work) }
 *   work(cloudflare, account) runs with the kept token; none kept -> cloudflare_token_needed.
 */
function cloudflareSession({ file, makeCloudflare = createCloudflare }) {
  const kept = () => readSecret(file) || {};
  return {
    /** -> { account } once kept, or { accounts } to choose from when the token reaches several */
    async connect(pasted, accountId = null) {
      const token = String(pasted || '').trim();
      if (!token) throw refusal('cloudflare_token_invalid');
      const cloudflare = makeCloudflare({ token });
      await cloudflare.verify();
      const accounts = await cloudflare.accounts();
      if (!accountId && accounts.length > 1) return { accounts };
      const account = accountId ? accounts.find((a) => a.id === accountId) : accounts[0];
      if (!account) throw refusal('cloudflare_permission');
      // a token that cannot read Pages projects is refused here, not at the first publish
      await cloudflare.project(account.id, 'seedpage-check');
      writeSecret(file, { token, account });
      return { account };
    },
    state: () => (kept().token ? { connected: true, account: kept().account } : { connected: false }),
    forget() {
      writeSecret(file, {});
      return { connected: false };
    },
    async withCloudflare(work) {
      const { token, account } = kept();
      if (!token) throw refusal('cloudflare_token_needed');
      try {
        return await work(makeCloudflare({ token }), account);
      } catch (err) {
        // revoked, expired or narrowed since it was kept: a new one is asked, the site's host stays
        if (!REFUSED.includes(err.code)) throw err;
        writeSecret(file, {});
        throw refusal('cloudflare_token_needed');
      }
    },
  };
}

module.exports = { cloudflareSession };
