'use strict';

/** Browser scripts of SeedPage components (registry `client`), read once and published like theme files. */

const fs = require('fs');
const path = require('path');
const { COMPONENTS } = require('./components');

const read = (file) => fs.readFileSync(path.join(__dirname, 'components', file));

/** Keyed by component name, or `name--variant` for scripts only one variant needs. */
const CLIENT_SCRIPTS = Object.freeze(
  Object.fromEntries(
    Object.values(COMPONENTS).flatMap((c) => [
      ...(c.client ? [[c.name, read(c.client)]] : []),
      ...Object.entries(c.variantClients || {}).map(([variant, file]) => [`${c.name}--${variant}`, read(file)]),
    ])
  )
);

module.exports = { CLIENT_SCRIPTS };
