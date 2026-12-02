'use strict';

/** A configuration error the CLI shows as `<namespace>.<code>` from the catalogs. */
class ConfigError extends Error {
  constructor(namespace, code, params = {}) {
    super(`${code}: ${JSON.stringify(params)}`);
    this.namespace = namespace;
    this.code = code;
    this.params = params;
  }
}

module.exports = { ConfigError };
