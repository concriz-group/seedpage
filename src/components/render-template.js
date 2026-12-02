'use strict';

/**
 * Renders a component's own template, `<name>/<name>.liquid`, looked up along
 * its chain (derived names first, then the core): the component's code finds
 * the values, the template writes the markup.
 */

const { namesOf } = require('../component-templates');
const { CORE_TEMPLATES } = require('../core-templates');
const { classList } = require('./markup');

/** renderTemplate(block, name, vars, templates) -> markup; `classes` is the root's class list. */
const renderTemplate = (block, name, vars, templates = CORE_TEMPLATES) =>
  templates.parts(namesOf(block, name), block.variants)(name, { classes: classList(name, block.variants), ...vars });

module.exports = { renderTemplate };
