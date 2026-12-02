'use strict';

/**
 * Declared components resolved into what the renderer needs. A component may
 * extend a core component, a template component, or another declared
 * component, in as many steps as needed (like `sling:resourceSuperType`):
 * the chain is kept, so every file is looked up from the component down to its
 * base, and variants and defaults add up along it.
 */

const { COMPONENTS } = require('./components');

const isTemplate = (spec) => Array.isArray(spec.fields);

/** resolveComponents({ name: spec }) -> { components, problems: [{ name, detail }] } */
function resolveComponents(declared) {
  const components = {};
  const problems = [];
  for (const name of Object.keys(declared)) {
    const chain = [name];
    let spec = declared[name];
    let problem = null;
    while (!isTemplate(spec) && !COMPONENTS[spec.extends]) {
      const next = declared[spec.extends];
      if (!next) {
        problem = { name, detail: `${name}: unknown base ${spec.extends}`, unknownBase: spec.extends };
        break;
      }
      if (chain.includes(spec.extends)) {
        problem = { name, detail: `${name}: extends itself (${[...chain, spec.extends].join(' → ')})` };
        break;
      }
      chain.push(spec.extends);
      spec = next;
    }
    if (problem) {
      problems.push(problem);
      continue;
    }
    // the base first, so a more specific component adds to it and wins
    const steps = chain.map((n) => declared[n]).reverse();
    const variants = [...new Set(steps.flatMap((s) => s.variants || []))];
    if (isTemplate(spec)) {
      components[name] = { ...spec, variants, chain };
      continue;
    }
    const defaults = Object.assign({}, ...steps.map((s) => s.defaults || {}));
    const allowed = COMPONENTS[spec.extends].defaults || [];
    const unknown = Object.keys(defaults).find((key) => !allowed.includes(key));
    if (unknown) {
      problems.push({ name, detail: `${name}: default ${unknown}` });
      continue;
    }
    components[name] = { extends: spec.extends, chain: chain.filter((n) => !COMPONENTS[n]), variants, defaults };
  }
  return { components, problems };
}

/**
 * The components a site uses: layers of declarations (theme, the legacy
 * components tab, conf/components folders), later layers winning by name,
 * resolved along their chains. Problems are warnings.
 */
function siteComponents(...layers) {
  const { components, problems } = resolveComponents(Object.assign({}, ...layers));
  return { components, warnings: problems.map((p) => ({ code: 'invalid_component', name: p.name, detail: p.detail })) };
}

module.exports = { resolveComponents, siteComponents };
