'use strict';

/**
 * The pieces of a Docs API document as SeedPage reads them: paragraphs as HTML,
 * cells classified (image, link, rich text), tables as rows, component names.
 * JSON in, JSON out: no Drive, no rendering.
 */

const HEADING_MAP = {
  TITLE: 'h1',
  SUBTITLE: 'p',
  HEADING_1: 'h1',
  HEADING_2: 'h2',
  HEADING_3: 'h3',
  HEADING_4: 'h4',
  HEADING_5: 'h5',
  HEADING_6: 'h6',
  NORMAL_TEXT: 'p',
};

const { escapeHtml } = require('./html');

const DOC_ID_RE = /(?:document|spreadsheets|file)\/d\/([a-zA-Z0-9_-]{10,})|drive\.google\.com\/open\?(?:[^#]*&)?id=([a-zA-Z0-9_-]{10,})/;

function slugify(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** "hero (dark, full)" -> { name: "hero", variants: ["dark", "full"] } */
function parseBlockName(raw) {
  const m = String(raw).trim().match(/^([^(]+?)\s*(?:\(([^)]*)\))?$/);
  if (!m) return { name: slugify(raw), variants: [] };
  return {
    name: slugify(m[1]),
    variants: (m[2] || '')
      .split(',')
      .map((v) => slugify(v))
      .filter(Boolean),
  };
}

// a file of a store that is not Drive (a folder, Git), named by its id (storage.md)
const REF = 'cms-ref:';
const refUrl = (id) => `${REF}${encodeURIComponent(id)}`;

function fileIdFromUrl(url) {
  const text = String(url || '');
  if (text.startsWith(REF)) {
    try {
      return decodeURIComponent(text.slice(REF.length)) || null;
    } catch {
      return null;
    }
  }
  const m = text.match(DOC_ID_RE);
  return m ? m[1] || m[2] : null;
}

function inlineHtml(paragraph, doc, ctx) {
  let html = '';
  // the words of one link, styled apart in Docs, stay one link
  let open = null;
  const close = () => {
    if (open !== null) html += '</a>';
    open = null;
  };
  for (const el of paragraph.elements || []) {
    if (el.inlineObjectElement) {
      close();
      const img = resolveInlineImage(el.inlineObjectElement.inlineObjectId, doc);
      if (img) {
        ctx.images.push(img);
        html += `<img src="${img.src}" alt="${escapeHtml(img.alt)}">`;
      }
      continue;
    }
    if (el.horizontalRule) continue;
    if (!el.textRun) continue;

    let text = el.textRun.content.replace(/\n$/, '');
    if (!text) continue;
    text = escapeHtml(text);

    const st = el.textRun.textStyle || {};
    if (st.bold) text = `<strong>${text}</strong>`;
    if (st.italic) text = `<em>${text}</em>`;
    if (st.underline && !st.link) text = `<u>${text}</u>`;
    const href = st.link?.url || null;
    if (href !== open) {
      close();
      if (href) {
        ctx.links.push(href);
        html += `<a href="${escapeHtml(href)}">`;
        open = href;
      }
    }
    html += text;
  }
  close();
  return html;
}

function resolveInlineImage(objectId, doc) {
  const obj = (doc.inlineObjects || {})[objectId];
  if (!obj) return null;
  const emb = obj.inlineObjectProperties?.embeddedObject || {};
  const props = emb.imageProperties || {};
  return {
    src: props.contentUri || props.sourceUri || '',
    sourceUri: props.sourceUri || null,
    alt: emb.description || emb.title || '',
  };
}

/**
 * Splits a paragraph at its horizontal rules. Docs may keep the text after a
 * rule in the same paragraph, so the rule is a boundary, not a whole paragraph.
 * -> [paragraphItem | null, ...] with one entry more than there are rules
 */
function splitAtRules(item) {
  const parts = [[]];
  for (const el of item.paragraph.elements || []) {
    if (el.horizontalRule) parts.push([]);
    else parts[parts.length - 1].push(el);
  }
  const hasContent = (els) => els.some((el) => el.inlineObjectElement || (el.textRun?.content || '').trim());
  return parts.map((els) => (hasContent(els) ? { ...item, paragraph: { ...item.paragraph, elements: els } } : null));
}

function isListItem(paragraph) {
  return Boolean(paragraph.bullet);
}

function paragraphsToHtml(paragraphs, doc, ctx) {
  const out = [];
  let list = null;

  const flush = () => {
    if (list) {
      out.push(`<ul>${list.join('')}</ul>`);
      list = null;
    }
  };

  for (const p of paragraphs) {
    const inner = inlineHtml(p, doc, ctx);
    if (!inner.trim()) continue;

    if (isListItem(p)) {
      list = list || [];
      list.push(`<li>${inner}</li>`);
      continue;
    }
    flush();

    const style = p.paragraphStyle?.namedStyleType || 'NORMAL_TEXT';
    const tag = HEADING_MAP[style] || 'p';
    out.push(`<${tag}>${inner}</${tag}>`);
  }
  flush();
  return out.join('');
}

function plainText(paragraphs) {
  return paragraphs
    .map((p) =>
      (p.elements || [])
        .map((el) => el.textRun?.content || '')
        .join('')
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cellParagraphs(cell) {
  return (cell.content || [])
    .filter((c) => c.paragraph)
    .map((c) => c.paragraph);
}

/**
 * A cell's paragraphs as list items, for components built from a list of links
 * (nav, breadcrumb). Indented bullets keep their level; plain paragraphs are level 0.
 */
function cellList(cell) {
  return cellParagraphs(cell)
    .map((p) => {
      const links = (p.elements || [])
        .filter((el) => el.textRun?.textStyle?.link?.url && el.textRun.content.trim())
        .map((el) => {
          const href = el.textRun.textStyle.link.url;
          return { href, fileId: fileIdFromUrl(href), text: el.textRun.content.trim() };
        });
      return { level: p.bullet?.nestingLevel || 0, text: plainText([p]), links };
    })
    .filter((item) => item.text);
}

/**
 * Classifies a cell as image | link | richtext | empty, so each block renderer
 * knows what it received without re-parsing HTML.
 */
function parseCell(cell, doc, ctx) {
  const paragraphs = cellParagraphs(cell);
  const local = { images: [], links: [] };
  const html = paragraphsToHtml(paragraphs, doc, local);

  ctx.images.push(...local.images);
  ctx.links.push(...local.links);

  const text = plainText(paragraphs);

  if (!html.trim()) return { kind: 'empty' };

  if (local.images.length === 1 && !text) {
    return { kind: 'image', ...local.images[0] };
  }

  // a link only counts as a link cell when it covers the whole cell text
  if (local.links.length === 1) {
    const onlyLink = html.replace(/<\/?(p|h[1-6])>/g, '').trim();
    if (/^<a [^>]*>[^<]*<\/a>$/.test(onlyLink)) {
      return {
        kind: 'link',
        href: local.links[0],
        text,
        fileId: fileIdFromUrl(local.links[0]),
      };
    }
  }

  return { kind: 'richtext', html, text };
}

function tableRows(table, doc, ctx) {
  return (table.tableRows || []).map((row) =>
    (row.tableCells || []).map((cell) => parseCell(cell, doc, ctx))
  );
}

/** The block name is the text of the first cell of the first row. */
function tableBlockName(table) {
  const first = table.tableRows?.[0]?.tableCells?.[0];
  if (!first) return '';
  return plainText(cellParagraphs(first));
}

module.exports = {
  slugify,
  parseBlockName,
  fileIdFromUrl,
  refUrl,
  paragraphsToHtml,
  plainText,
  cellParagraphs,
  cellList,
  parseCell,
  tableRows,
  tableBlockName,
  splitAtRules,
};
