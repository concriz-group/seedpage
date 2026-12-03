'use strict';

/**
 * A component's example as a Google Doc: the same Docs API JSON shape the
 * parser reads from the real API, so examples are built and checked by the
 * real pipeline (catalog test, component library).
 */

const IMAGE_URI = 'https://seedpage.invalid/example-image.png';

const run = (content, { link, bold, italic } = {}) => ({
  textRun: { content, textStyle: { ...(link ? { link: { url: link } } : {}), ...(bold ? { bold: true } : {}), ...(italic ? { italic: true } : {}) } },
});
// a run of a text: a string, a link ({ link, href | page }), or written text ({ text, bold, href })
const itemRun = (item, hrefOf = (v) => v.href) => {
  if (typeof item !== 'object') return run(String(item));
  if ('text' in item) return run(String(item.text), { bold: item.bold, italic: item.italic, link: item.href || item.page || item.fragment ? hrefOf(item) : undefined });
  return run(item.link, { link: hrefOf(item) });
};

function paragraph(elements, { style = 'NORMAL_TEXT', bullet = false } = {}) {
  const out = { elements: [...elements, run('\n')], paragraphStyle: { namedStyleType: style } };
  if (bullet) out.bullet = { listId: 'example.list' };
  return { paragraph: out };
}

// a paragraph as the author interface writes one (doc-edits.js): text, a heading, a bullet, bold, a link, or its styled parts (runs)
const written = (p) => {
  const item = typeof p === 'string' ? { text: p } : p;
  const runs = item.runs ? item.runs.map((r) => run(String(r.text ?? ''), { link: r.href, bold: r.bold, italic: r.italic })) : [run(String(item.text ?? ''), { link: item.href, bold: item.bold })];
  return paragraph(runs, { style: item.style || 'NORMAL_TEXT', bullet: Boolean(item.bullet) });
};

function cellOf(value, addImage, hrefOf) {
  if (Array.isArray(value)) return { content: value.length ? value.map(written) : [paragraph([run('')])] };
  if (value && typeof value === 'object' && 'image' in value) return { content: [paragraph([addImage(value.image, value.alt)])] };
  if (value && typeof value === 'object' && 'link' in value) return { content: [paragraph([run(value.link, { link: hrefOf(value) })])] };
  if (value && typeof value === 'object' && 'list' in value) {
    return { content: value.list.map((item) => paragraph([itemRun(item, hrefOf)], { bullet: true })) };
  }
  if (value && typeof value === 'object' && 'title' in value) {
    const body = value.text ? [paragraph([run(value.text)])] : [];
    // a title with a level is a heading (a hero's h1), else a bold line
    const title = value.level ? paragraph([run(value.title)], { style: `HEADING_${value.level}` }) : paragraph([run(value.title, { bold: true })]);
    return { content: [title, ...body] };
  }
  if (value && typeof value === 'object' && 'text' in value) return { content: [written(value)] };
  return { content: [paragraph([run(String(value ?? ''))])] };
}

function tableOf(rows, addImage, hrefOf = (v) => v.href) {
  const columns = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((r) => [...r, ...Array(columns - r.length).fill('')]);
  return {
    table: {
      rows: padded.length,
      columns,
      tableRows: padded.map((r) => ({ tableCells: r.map((value) => cellOf(value, addImage, hrefOf)) })),
    },
  };
}

const HEADINGS = { h1: 'HEADING_1', h2: 'HEADING_2', h3: 'HEADING_3' };

/**
 * exampleDoc({ documentId, title, blocks, imageUri, hrefOf }) -> Docs API JSON
 * blocks: component tables ({ heading?, name, variants?, rows, id? }) and running
 * text ({ h1 }, { h2 }, { h3 }, { p }, { ul: [items] }, { hr: true }, each with an id? naming its run); a paragraph is a string or
 * a list of strings and links ({ link, href }). imageUri(name) gives an image
 * cell's address and hrefOf(link) a link's, so starter sites can point at their
 * own files and pages.
 */
function exampleDoc({ documentId, title, blocks, imageUri = () => IMAGE_URI, hrefOf = (v) => v.href }) {
  const inlineObjects = {};
  const addImage = (name, alt = name) => {
    const id = `example.img${Object.keys(inlineObjects).length + 1}`;
    const uri = /^(https?:|cms-ref:)/.test(name) ? name : imageUri(name);
    inlineObjects[id] = {
      objectId: id,
      inlineObjectProperties: { embeddedObject: { description: alt, imageProperties: { contentUri: uri, sourceUri: uri } } },
    };
    return { inlineObjectElement: { inlineObjectId: id } };
  };
  const runs = (text) => (Array.isArray(text) ? text : [text]).map((item) => itemRun(item, hrefOf));
  const content = [{ sectionBreak: {} }];
  const named = [];
  // where each block's elements are in content: [first, last]
  const spans = [];
  for (const item of blocks) {
    const first = content.length;
    const level = Object.keys(HEADINGS).find((h) => h in item);
    if (level) content.push(paragraph(runs(item[level]), { style: HEADINGS[level] }));
    else if ('p' in item) content.push(paragraph(runs(item.p)));
    else if ('ul' in item) content.push(...item.ul.map((entry) => paragraph(runs(entry), { bullet: true })));
    else if (item.hr) content.push({ paragraph: { elements: [{ horizontalRule: {} }, run('\n')], paragraphStyle: { namedStyleType: 'NORMAL_TEXT' } } });
    else {
      const { heading, name, variants = [], rows } = item;
      if (heading) content.push(paragraph([run(heading)], { style: 'HEADING_2' }));
      const head = variants.length ? `${name} (${variants.join(', ')})` : name;
      content.push(tableOf([[head], ...rows], addImage, hrefOf));
    }
    spans.push([first, content.length - 1]);
  }
  const end = indexContent(content, 0);
  const isText = (item) => !item.hr && !('rows' in item);
  // a component's id, as the author interface keeps it: a named range around its table; a text's, around its run of paragraphs
  blocks.forEach((item, i) => {
    if (!item.id) return;
    let last = i;
    while (isText(item) && blocks[last + 1] && isText(blocks[last + 1]) && !blocks[last + 1].id) last += 1;
    const table = content[spans[i][1]];
    const startIndex = isText(item) ? content[spans[i][0]].startIndex : table.startIndex;
    const endIndex = isText(item) ? Math.min(content[spans[last][1]].endIndex, end - 1) : table.endIndex;
    named.push([item.id, { startIndex, endIndex }]);
  });
  const namedRanges = Object.fromEntries(named.map(([id, range]) => [`cms:${id}`, { namedRanges: [{ ranges: [range] }] }]));
  // where each block starts and ends, for a store that edits blocks by their place (files-write.js)
  const places = spans.map(([first, last]) => ({ start: content[first].startIndex, end: content[last].endIndex }));
  return { documentId, title, body: { content }, inlineObjects, places, ...(named.length ? { namedRanges } : {}) };
}

/** Positions as the Docs API gives them (UTF-16 units; a table, row and cell take one each). */
function indexContent(content, from) {
  let at = from;
  for (const el of content) {
    el.startIndex = at;
    if (el.sectionBreak) at += 1;
    else if (el.paragraph) {
      for (const e of el.paragraph.elements) {
        e.startIndex = at;
        at += e.textRun ? e.textRun.content.length : 1;
        e.endIndex = at;
      }
    } else if (el.table) {
      at += 1;
      for (const row of el.table.tableRows) {
        at += 1;
        for (const cell of row.tableCells) at = indexContent(cell.content, at + 1);
      }
      at += 1;
    }
    el.endIndex = at;
  }
  return at;
}

module.exports = { exampleDoc, IMAGE_URI };
