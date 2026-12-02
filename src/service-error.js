'use strict';

/** An expected refusal of the build service; `code` is what callers see. */
class ServiceError extends Error {
  constructor(code, reason = code) {
    super(code);
    this.code = code;
    this.reason = reason;
  }
}

/** Every code a build ends with or the service refuses with; each has a `service.error.<code>` text. */
const ERROR_CODES = ['unknown_site', 'drive_unavailable', 'internal', 'build_failed', 'publish_failed'];

module.exports = { ServiceError, ERROR_CODES };
