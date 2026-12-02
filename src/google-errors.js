'use strict';

/**
 * Whether a Google call failed because the person is no longer signed in: no sign-in kept,
 * or one Google refuses (`invalid_grant`: revoked, or expired after 7 days of a project in
 * Testing). Signing in again is the way out, not trying again.
 */
const isSignedOut = (err) =>
  Boolean(err) && (err.code === 'not_signed_in' || err.response?.data?.error === 'invalid_grant' || /\binvalid_grant\b/.test(String(err.message)));

module.exports = { isSignedOut };
