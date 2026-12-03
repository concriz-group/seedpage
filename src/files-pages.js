'use strict';

/**
 * A page's content in a page file of a site folder ({ title, content: [blocks] }), as the
 * author's operations change it: the same operations doc-pages.js does in a Google Doc
 * (see its contract), done on the list of blocks. A component keeps its cells as the
 * author interface writes them (doc-edits.js values), which the page file reads back.
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { parseDocBlocks } = require('./doc-blocks');
const { exampleDoc } = require('./example-doc');
const { refUrl } = require('./doc-content');

const PAGES = 'content/pages';
const FRAGMENTS = 'content/fragments';
const ASSETS = 'content/assets';

const isComponent = (item) => item && typeof item === 'object' && Array.isArray(item.rows);
const isText = (item) => item && !item.hr && !isComponent(item);

/** modelDoc(model, id) -> the page file as the Doc it stands for: its links and images references of the store */
function modelDoc(model, id) {
  const hrefOf = (link) => (link.page ? refUrl(`${PAGES}/${link.page}.json`) : link.fragment ? refUrl(`${FRAGMENTS}/${link.fragment}.json`) : link.href);
  return exampleDoc({ documentId: id, title: model.title, blocks: model.content || [], imageUri: (name) => refUrl(`${ASSETS}/${name}`), hrefOf });
}

// a component as its name row says it: "cards (dark, wide)"; a marker's name as written ("/main")
const named = (row) => {
  const [, name = '', list = ''] = String(row?.[0] ?? '').trim().match(/^([^(]*?)\s*(?:\(([^)]*)\))?$/) || [];
  const variants = list.split(',').map((v) => v.trim()).filter(Boolean);
  return { name, ...(variants.length ? { variants } : {}) };
};

function createFilesPages({ dir, newId }) {
  const root = path.resolve(dir);
  const abs = (id) => path.join(root, ...id.split('/'));
  const read = async (id) => JSON.parse(await fs.readFile(abs(id), 'utf8'));
  const write = (id, model) => fs.writeFile(abs(id), `${JSON.stringify(model, null, 2)}\n`);
  const parsed = (model, id) => {
    const doc = modelDoc(model, id);
    return { doc, ...parseDocBlocks(doc) };
  };

  // the place in the list after a block of the page (null: the start)
  const after = (doc, block) => (block ? doc.places.filter((p) => p.start < block.end).length : 0);
  // the block of the list a block of the page starts in
  const at = (doc, block) => doc.places.findIndex((p) => p.start <= block.start && block.start < p.end);

  async function change(id, edit) {
    const model = await read(id);
    const content = [...(model.content || [])];
    const out = await edit(content, model);
    await write(id, { ...model, content });
    return out;
  }

  async function identified(id) {
    const model = await read(id);
    const missing = (model.content || []).some((item) => isComponent(item) && !item.id);
    if (missing) {
      model.content = model.content.map((item) => (isComponent(item) && !item.id ? { ...item, id: newId() } : item));
      await write(id, model);
    }
    return parsed(model, id);
  }

  const component = (id, rows, before = null) => ({
    ...named(rows[0]),
    id,
    // a cell left null keeps what it had (an image the author did not change)
    rows: rows.slice(1).map((row, r) => row.map((cell, c) => (cell === null ? before?.rows?.[r]?.[c] ?? '' : cell))),
  });

  const update = (id, componentId, rows) => change(id, (content) => {
    const i = content.findIndex((item) => item.id === componentId);
    if (i >= 0) content[i] = component(componentId, rows, content[i]);
  });

  async function append(id, item) {
    await change(id, (content) => {
      content.push(item.title ? { h1: item.title } : { name: item.marker, id: newId(), rows: [] });
    });
  }

  return {
    blocks: async (id) => parsed(await read(id), id),
    identified,
    async create({ folder, path: parts = [], name }) {
      const id = [folder, ...parts, `${name}.json`].filter((p) => p && p !== '.').join('/');
      await fs.mkdir(path.dirname(abs(id)), { recursive: true });
      await fs.writeFile(abs(id), `${JSON.stringify({ title: '', content: [] }, null, 2)}\n`, { flag: 'wx' });
      return { id };
    },
    async insertAt(id, anchor, componentId, rows) {
      const { doc } = parsed(await read(id), id);
      await change(id, (content) => content.splice(after(doc, anchor), 0, component(componentId, rows)));
    },
    update,
    fill: update,
    // a component, or a run of text: its first paragraph, named, and the paragraphs after it
    remove: (id, componentId) => change(id, (content) => {
      const i = content.findIndex((item) => item.id === componentId);
      if (i < 0) return;
      let end = i + 1;
      if (isText(content[i])) while (end < content.length && isText(content[end]) && !content[end].id) end += 1;
      content.splice(i, end - i);
    }),
    relabel: (id, componentId, labels) => change(id, (content) => {
      const item = content.find((c) => c.id === componentId);
      if (!item) return;
      item.rows = item.rows.flatMap((row, r) => (!(r in labels) ? [row] : labels[r] === null ? [] : [[labels[r], ...row.slice(1)]]));
    }),
    has: async (id, componentId) => (await read(id)).content?.some((item) => item.id === componentId) || false,
    append,
    async fix(id, { kind, name, start }, { nested }) {
      if (kind === 'insert-marker' || kind === 'close') {
        for (const marker of kind === 'close' ? [`/${name}`] : [name, ...(nested ? [`/${name}`] : [])]) await append(id, { marker });
        return true;
      }
      const { doc, blocks } = parsed(await read(id), id);
      const block = blocks.find((b) => b.start === start);
      if (!block || ((kind === 'remove' || kind === 'rename') && block.type === 'text')) return false;
      const i = at(doc, block);
      await change(id, (content) => {
        if (kind === 'remove') content.splice(i, 1);
        else if (kind === 'rename') content[i] = { ...content[i], name, rows: [] };
        else {
          content.splice(i, 0, { name, id: newId(), rows: [] });
          // the marker moved: the one it was is taken out
          const old = kind === 'move-marker-before' ? content.findIndex((item, k) => k > i && isComponent(item) && item.name === name && !item.rows.length) : -1;
          if (old >= 0) content.splice(old, 1);
        }
      });
      return true;
    },
    async nameTexts(id) {
      await identified(id);
      await change(id, (content) => {
        content.forEach((item, i) => {
          if (isText(item) && !item.id && !isText(content[i - 1])) content[i] = { ...item, id: newId() };
        });
      });
    },
    // a named run of text written again: its paragraphs as the page file keeps text (h1..h6, p, ul)
    text: (id, textId, paragraphs) => change(id, (content) => {
      const i = content.findIndex((item) => isText(item) && item.id === textId);
      if (i < 0) return false;
      let last = i;
      while (isText(content[last + 1]) && !content[last + 1].id) last += 1;
      const items = [];
      for (const p of paragraphs) {
        const run = p.runs || (p.bold || p.href ? [{ text: p.text, ...(p.bold ? { bold: true } : {}), ...(p.href ? { href: p.href } : {}) }] : p.text);
        const heading = /^HEADING_([1-6])$/.exec(p.style || '');
        // bullets next to each other are one list
        if (p.bullet && items.at(-1)?.ul) items.at(-1).ul.push(run);
        else items.push(heading ? { [`h${heading[1]}`]: run } : p.bullet ? { ul: [run] } : { p: run });
      }
      if (items.length) items[0] = { ...items[0], id: textId };
      content.splice(i, last - i + 1, ...items);
      return true;
    }),
    linkTo: (id) => refUrl(id),
  };
}

module.exports = { createFilesPages, modelDoc };
