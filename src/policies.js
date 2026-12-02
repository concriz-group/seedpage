'use strict';

/** Policies (`conf/policies`): which components a container takes. Optional: without one, every component. */

const { records, list } = require('./sheet-tabs');

/** policiesOf(rows, componentTypes) -> { policies: { [name]: [type] }, warnings } */
function policiesOf(rows = [], componentTypes = []) {
  const policies = {};
  const warnings = [];
  for (const row of records(rows)) {
    const name = row.policy;
    if (!name) continue;
    if (policies[name]) warnings.push({ code: 'duplicate_policy', policy: name });
    const allowed = list(row.allowed).map((t) => t.toLowerCase());
    for (const type of allowed) if (!componentTypes.includes(type) && type !== 'container' && type !== 'fragment') warnings.push({ code: 'unknown_component', policy: name, type });
    policies[name] = allowed;
  }
  return { policies, warnings };
}

/** allows(policies, name, type) -> whether a container with that policy takes the type; no policy takes all. */
function allows(policies, name, type) {
  if (!name || !policies[name]) return true;
  return policies[name].includes(type);
}

module.exports = { policiesOf, allows };
