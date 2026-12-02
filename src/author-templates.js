'use strict';

/**
 * Templates made and removed in the console (specs/045), as AEM's template console: a new
 * template starts blank (one container) or as a copy of another (its pieces, containers,
 * policies and widths), under its own name; a template goes to Drive's trash only while no page and no content type uses it.
 */

const { slugify } = require('./doc-content');
const { withKeys } = require('./sheet-edits');
const { pageSettings } = require('./page-settings');
const { templateFor, FALLBACK_TEMPLATE } = require('./site-context');
const { structureRows } = require('./sheet-edits');
const { notFound } = require('./author-read');

const refused = (code, fields = {}) => Object.assign(new Error(code), { code, ...fields });
// what a page without a template of its own takes: never removed
const DEFAULTS = ['page', 'home'];

function createTemplateWrites({ drive }) {
  const templateOf = (site, name) => {
    const template = site.context.templates[name];
    if (!template?.fileId) throw notFound(`template ${name}`);
    return template;
  };

  /**
   * createTemplate(site, { label, from }) -> { name }: blank (one container the pages fill, the
   * site's grid) or a copy of the template `from`
   */
  async function createTemplate(site, { label, from = '' }) {
    const name = slugify(label || '');
    if (!name) throw refused('invalid_name');
    if (site.context.templates[name]) throw refused('exists');
    const tabs = from ? await drive.getSheet(templateOf(site, from).fileId) : { structure: structureRows(FALLBACK_TEMPLATE.structure) };
    // a copy takes no content types: item pages keep the parent they have
    const own = { ...tabs, template: withKeys(tabs.template, { label: String(label).trim(), allowed_models: '' }) };
    const { id } = await drive.createFile({ folder: site.siteMap.folders.conf, path: ['templates'], name, kind: 'sheet' });
    await drive.setSheetTabs(id, own, { replaceFirst: true });
    return { name };
  }

  /** The pages that use a template, read from their settings as the build does. */
  async function pagesUsing(site, name) {
    const found = await Promise.all(site.context.languages.pages.map(async (page) => {
      const entry = site.siteMap.pageSettings[page.path];
      const tabs = entry ? await drive.getSheet(entry.fileId).catch(() => ({})) : {};
      return templateFor(site.context, page, pageSettings(tabs, site.context.breakpoints).properties).template.name === name;
    }));
    return found.filter(Boolean).length;
  }

  /** deleteTemplate(site, { name }): to the trash, refused for a default or a template in use */
  async function deleteTemplate(site, { name }) {
    const template = templateOf(site, name);
    if (DEFAULTS.includes(name)) throw refused('template_default', { template: name });
    const model = Object.values(site.context.models || {}).find((m) => m.template === name);
    if (model) throw refused('template_of_model', { template: name, model: model.name });
    const count = await pagesUsing(site, name);
    if (count) throw refused('template_in_use', { template: name, count });
    await drive.trashFile(template.fileId);
  }

  return { createTemplate, deleteTemplate };
}

module.exports = { createTemplateWrites };
