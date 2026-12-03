// The author interface's pure rules: spans from a width dragged on the grid, the
// breakpoint of an emulated width, where a dragged component lands, and a
// component's cells as dialog values and back. Loaded by the page and by tests.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorModel = api;
})((function () {
  var COLUMNS = 12;
  var PHONE = 375;

  /** The span (1 to 12) a component dragged to `width` takes in a row `rowWidth` wide. */
  function spanFor(width, rowWidth) {
    var span = Math.round(width / (rowWidth / COLUMNS));
    return Math.max(1, Math.min(COLUMNS, span));
  }

  /** The breakpoint that applies at a width: the widest whose minimum it reaches. */
  function breakpointFor(width, breakpoints) {
    var found = breakpoints[0];
    breakpoints.forEach(function (bp) {
      if (width >= bp.px) found = bp;
    });
    return found;
  }

  /** The emulated devices: a phone, a tablet at the grid's md, and the desktop at the window's own width (null). */
  function devices(breakpoints) {
    var px = function (name, fallback) {
      var bp = breakpoints.filter(function (b) { return b.name === name; })[0];
      return bp ? bp.px : fallback;
    };
    return [
      { name: 'phone', width: PHONE },
      { name: 'tablet', width: px('md', 768) },
      { name: 'desktop', width: null },
    ];
  }

  /** The span of a component at a breakpoint: the nearest set one at or below it, else 12. */
  function spanAt(layout, bp, breakpoints) {
    var span = COLUMNS;
    for (var i = 0; i < breakpoints.length; i += 1) {
      var name = breakpoints[i].name;
      if (layout && layout.spans && layout.spans[name]) span = layout.spans[name];
      if (name === bp) break;
    }
    return span;
  }

  /** A component's layout with a span set at a breakpoint (12 below every set one is not written). */
  function withSpan(layout, bp, span) {
    var spans = Object.assign({}, (layout && layout.spans) || {});
    spans[bp] = span;
    return Object.assign({}, layout || {}, { spans: spans, hidden: (layout && layout.hidden) || [] });
  }

  /** The columns left empty before a component at a breakpoint: the nearest set one at or below it, else 0. */
  function offsetAt(layout, bp, breakpoints) {
    var offset = 0;
    for (var i = 0; i < breakpoints.length; i += 1) {
      var name = breakpoints[i].name;
      if (layout && layout.offsets && layout.offsets[name] !== undefined) offset = layout.offsets[name];
      if (name === bp) break;
    }
    return offset;
  }

  /** A component's layout with its offset set at a breakpoint, kept within the row beside its span. */
  function withOffset(layout, bp, offset, breakpoints) {
    var offsets = Object.assign({}, (layout && layout.offsets) || {});
    offsets[bp] = Math.max(0, Math.min(offset, COLUMNS - spanAt(layout, bp, breakpoints)));
    return Object.assign({}, layout || {}, { spans: (layout && layout.spans) || {}, offsets: offsets, hidden: (layout && layout.hidden) || [] });
  }

  /** A component's layout hidden, or shown again, at a breakpoint. */
  function toggledHidden(layout, bp) {
    var hidden = ((layout && layout.hidden) || []).slice();
    var at = hidden.indexOf(bp);
    if (at >= 0) hidden.splice(at, 1);
    else hidden.push(bp);
    return Object.assign({}, layout || {}, { spans: (layout && layout.spans) || {}, hidden: hidden });
  }

  /** Where a component dropped at height `y` goes among children whose boxes are `rects` (top, height): its index. */
  function dropIndex(y, rects) {
    for (var i = 0; i < rects.length; i += 1) if (y < rects[i].top + rects[i].height / 2) return i;
    return rects.length;
  }

  function decode(s) {
    return String(s).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }

  /**
   * A parsed cell as a dialog value: { kind: 'text', paragraphs } (each line keeps its style),
   * { kind: 'link', text, href }, { kind: 'image', src, alt } (a Doc's own image: changed only in Docs), or empty text.
   */
  function cellToValue(cell) {
    if (!cell || cell.kind === 'empty') return { kind: 'text', paragraphs: [] };
    if (cell.kind === 'link') return { kind: 'link', text: cell.text || '', href: cell.href || '' };
    if (cell.kind === 'image') return { kind: 'image', src: cell.src, alt: cell.alt || '' };
    var paragraphs = [];
    var re = /<(p|h[1-6]|li)>([\s\S]*?)<\/\1>/g;
    var m;
    while ((m = re.exec(String(cell.html)))) {
      var p = { runs: runsOf(m[2]) };
      if (/^h[1-6]$/.test(m[1])) p.style = 'HEADING_' + m[1].slice(1);
      if (m[1] === 'li') p.bullet = true;
      paragraphs.push(compactParagraph(p));
    }
    return { kind: 'text', paragraphs: paragraphs };
  }

  /** The styled parts of a paragraph's HTML (strong, em, a; other tags are dropped): [{ text, bold?, italic?, href? }] */
  function runsOf(html) {
    var runs = [];
    var bold = 0;
    var italic = 0;
    var links = [];
    var tag = /<(\/?)([a-z]+)\b([^>]*)>|([^<]+)/gi;
    var m;
    while ((m = tag.exec(String(html)))) {
      if (m[4] !== undefined) {
        var run = { text: decode(m[4]) };
        if (bold) run.bold = true;
        if (italic) run.italic = true;
        if (links.length) run.href = links[links.length - 1];
        runs.push(run);
        continue;
      }
      var name = m[2].toLowerCase();
      var step = m[1] ? -1 : 1;
      if (name === 'strong' || name === 'b') bold += step;
      else if (name === 'em' || name === 'i') italic += step;
      else if (name === 'a' && step > 0) links.push(decode((m[3].match(/href="([^"]*)"/) || [])[1] || ''));
      else if (name === 'a') links.pop();
    }
    return runs;
  }

  var sameStyle = function (a, b) { return Boolean(a.bold) === Boolean(b.bold) && Boolean(a.italic) === Boolean(b.italic) && (a.href || '') === (b.href || ''); };

  /** Where a link in a text may go: a page of the site (by reference or address, or a place in it), the web, an e-mail, a phone. */
  function allowedHref(href) {
    return /^(cms-ref:|\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(String(href || '').trim());
  }

  /** The rich text editor's document (Tiptap, ProseMirror JSON) for a text's paragraphs; bullets next to each other are one list. */
  function paragraphsToDoc(paragraphs) {
    var inline = function (p) {
      return (p.runs || [{ text: p.text, bold: p.bold, href: p.href }]).filter(function (r) { return r.text; }).map(function (r) {
        var marks = [];
        if (r.bold) marks.push({ type: 'bold' });
        if (r.italic) marks.push({ type: 'italic' });
        if (r.href) marks.push({ type: 'link', attrs: { href: r.href } });
        var node = { type: 'text', text: r.text };
        if (marks.length) node.marks = marks;
        return node;
      });
    };
    var block = function (type, p, attrs) {
      var node = { type: type };
      if (attrs) node.attrs = attrs;
      var content = inline(p);
      if (content.length) node.content = content;
      return node;
    };
    var content = [];
    (paragraphs || []).forEach(function (p) {
      var heading = /^HEADING_([1-6])$/.exec(p.style || '');
      if (p.bullet) {
        var last = content[content.length - 1];
        if (!last || last.type !== 'bulletList') content.push((last = { type: 'bulletList', content: [] }));
        last.content.push({ type: 'listItem', content: [block('paragraph', p)] });
      } else content.push(heading ? block('heading', p, { level: Number(heading[1]) }) : block('paragraph', p));
    });
    return { type: 'doc', content: content };
  }

  /** A text's paragraphs from the rich text editor's document: empty paragraphs dropped, list items at any depth bullets. */
  function docToParagraphs(doc) {
    var out = [];
    var runs = function (node) {
      return (node.content || []).filter(function (n) { return n.type === 'text'; }).map(function (n) {
        var run = { text: n.text };
        (n.marks || []).forEach(function (mark) {
          if (mark.type === 'bold') run.bold = true;
          if (mark.type === 'italic') run.italic = true;
          if (mark.type === 'link' && mark.attrs && mark.attrs.href) run.href = mark.attrs.href;
        });
        return run;
      });
    };
    var walk = function (nodes, bullet) {
      (nodes || []).forEach(function (node) {
        if (node.type === 'paragraph' || node.type === 'heading') {
          var p = { runs: runs(node) };
          if (node.type === 'heading') p.style = 'HEADING_' + node.attrs.level;
          if (bullet) p.bullet = true;
          var compact = compactParagraph(p);
          if (compact.text.trim()) out.push(compact);
        } else walk(node.content, bullet || node.type === 'bulletList');
      });
    };
    walk(doc && doc.content, false);
    return out;
  }

  /**
   * A paragraph with its runs joined where their styles are the same and empty ones dropped; with one
   * run and no italic, the shape kept before runs existed ({ text, bold?, href? }), so a text saved
   * unchanged is stored as it was.
   */
  function compactParagraph(p) {
    var runs = [];
    (p.runs || [{ text: p.text, bold: p.bold, href: p.href }]).forEach(function (r) {
      if (!r.text) return;
      var last = runs[runs.length - 1];
      if (last && sameStyle(last, r)) last.text += r.text;
      else runs.push(Object.assign({}, r));
    });
    var out = {};
    Object.keys(p).forEach(function (k) { if (k !== 'runs' && k !== 'text' && k !== 'bold' && k !== 'href') out[k] = p[k]; });
    out.text = runs.map(function (r) { return r.text; }).join('');
    if (runs.length > 1 || (runs.length === 1 && runs[0].italic)) {
      out.runs = runs.map(function (r) {
        var run = { text: r.text };
        if (r.bold) run.bold = true;
        if (r.italic) run.italic = true;
        if (r.href) run.href = r.href;
        return run;
      });
      return out;
    }
    if (runs.length && runs[0].bold) out.bold = true;
    if (runs.length && runs[0].href) out.href = runs[0].href;
    return out;
  }

  /** A dialog value as what the service writes into the cell; text edited line by line keeps each line's style. */
  function valueToCell(value, lines) {
    if (value.kind === 'link') return { text: value.text, href: value.href };
    if (value.kind === 'image') return null;
    if (value.kind === 'moved') return { image: value.src };
    var source = lines === undefined ? value.paragraphs.map(function (p) { return p.text; }) : lines;
    return source.map(function (text, i) {
      var before = value.paragraphs[i] || {};
      var out = Object.assign({}, before, { text: text });
      // a line typed again loses the styles of its parts
      if (before.runs && before.text !== text) delete out.runs;
      return out;
    });
  }

  /**
   * A text whose first line is its title (a hero's heading, a card's bold line), as the dialog
   * shows it apart: { title: that paragraph or null, body: the rest as a text value }.
   */
  function titleParts(value) {
    var ps = (value && value.paragraphs) || [];
    var first = ps[0];
    var isTitle = Boolean(first && (/^HEADING_/.test(first.style || '') || first.bold));
    return { title: isTitle ? first : null, body: { kind: 'text', paragraphs: isTitle ? ps.slice(1) : ps } };
  }

  /**
   * The paragraphs back from the title and the text lines: the title keeps its look, and a new one
   * takes the field's (level: a heading of that level; else a bold line).
   */
  function withTitle(parts, title, lines, level) {
    var made = level ? { style: 'HEADING_' + level } : { bold: true };
    var head = String(title || '').trim() ? [Object.assign({}, parts.title || made, { text: String(title).trim() })] : [];
    // the text's paragraphs as read from its marks, or lines that keep each line's look
    var body = lines.length && typeof lines[0] === 'object' ? lines : valueToCell(parts.body, lines);
    return head.concat(body);
  }

  /** The text a dialog shows for a text value: one line per paragraph. */
  var textOf = function (value) {
    return value.paragraphs.map(function (p) { return p.text; }).join('\n');
  };

  /** A component as the dialog edits it: its rows of values. */
  var formOf = function (block) {
    return (block.rows || []).map(function (row) { return row.map(cellToValue); });
  };

  var EMPTY = function () { return { kind: 'text', paragraphs: [] }; };
  var isEmpty = function (value) {
    if (!value || value.kind === 'image') return !value;
    if (value.kind === 'link') return !value.text && !value.href;
    return !value.paragraphs.some(function (p) { return p.text; });
  };
  /** warningTexts(warnings, t) -> each warning of a page in words (editor.warning.<code>), its code when it has none */
  function warningTexts(warnings, t) {
    return (warnings || []).map(function (w) {
      var key = 'editor.warning.' + w.code;
      var text = t(key, w);
      return text === key ? w.code : text;
    });
  }
  /** missingRequired(fields, values) -> the names of the required fields left empty (a space alone is empty), in order */
  function missingRequired(fields, values) {
    return fields.filter(function (f) {
      var v = values[f.name];
      return f.required && (isEmpty(v) || (v.kind === 'text' && !textOf(v).trim()));
    }).map(function (f) { return f.name; });
  }
  var keyOfRow = function (row, names) {
    if (row.length !== 2 || !row[0] || row[0].kind === 'image' || row[0].kind === 'link') return null;
    var key = textOf(cellToValue(row[0])).trim().toLowerCase();
    return names.indexOf(key) >= 0 ? key : null;
  };
  var optionsOf = function (entry) { return (entry.fields || []).filter(function (f) { return f.kind === 'option'; }); };
  var contentFields = function (entry) { return (entry.fields || []).filter(function (f) { return f.kind !== 'option'; }); };
  var itemFields = function (entry) {
    if (entry.items && entry.items.length) return entry.items;
    return entry.form === 'items' || entry.form === 'cells' ? contentFields(entry) : [];
  };

  /**
   * A component's table as its dialog shows it, by the component's form (row: one row of
   * fields; keyed: a field per row; items: repeated rows; cells: repeated cells of one row):
   * { values: { field: value }, items: [[value]], options: { name: text }, order, extra }.
   */
  function contentOf(block, entry) {
    var options = optionsOf(entry).map(function (f) { return f.name; });
    var keyed = entry.form === 'keyed' ? contentFields(entry).map(function (f) { return f.name; }) : [];
    var out = { values: {}, items: [], options: {}, order: [], extra: [], picked: [] };
    var others = [];
    // a keyed component's lone image or link, without its key, is the field of that kind, as the build reads it (teaser)
    var keyedHere = (block.rows || []).map(function (row) { return keyOfRow(row, keyed); });
    var looseField = function (cells) {
      // a wider table's empty cells after it do not count (a photo beside an empty cell)
      var row = cells.slice();
      while (row.length > 1 && (!row[row.length - 1] || row[row.length - 1].kind === 'empty')) row.pop();
      if (!keyed.length || row.length !== 1 || !row[0] || (row[0].kind !== 'image' && row[0].kind !== 'link')) return null;
      var kind = row[0].kind;
      var f = contentFields(entry).filter(function (x) { return x.kind === kind; });
      return f.length === 1 && keyedHere.indexOf(f[0].name) < 0 && !(f[0].name in out.values) ? f[0].name : null;
    };
    (block.rows || []).forEach(function (row, r) {
      var key = keyOfRow(row, options.concat(keyed));
      // an image remembers its cell: written again only when it ends up in another one
      var value = function (cell, c) {
        var v = cellToValue(cell);
        if (v.kind === 'image') v.at = r + ':' + c;
        return v;
      };
      // a list's page or item chosen by hand: a row of one link (list-pages)
      if (entry.picks && row[0] && row[0].kind === 'link' && !key) {
        out.picked.push(cellToValue(row[0]));
      } else if (key && options.indexOf(key) >= 0) {
        out.options[key] = textOf(cellToValue(row[1])).trim();
        out.order.push({ option: key });
      } else if (key) {
        out.values[key] = value(row[1], 1);
        out.order.push({ key: key });
      } else if (looseField(row)) {
        var name = looseField(row);
        out.values[name] = value(row[0], 0);
        out.order.push({ key: name, loose: true });
      } else {
        others.push(row.map(value));
      }
    });
    if (entry.form === 'row') {
      contentFields(entry).forEach(function (f, i) { if (others[0] && others[0][i]) out.values[f.name] = others[0][i]; });
      out.extra = others.slice(1);
    } else if (entry.form === 'cells') {
      out.items = (others[0] || []).map(function (v) { return [v]; });
      out.extra = others.slice(1);
    } else if (entry.form === 'items' || itemFields(entry).length) {
      out.items = others;
    } else {
      others.forEach(function (row) { out.order.push({ extra: row }); });
    }
    return out;
  }

  /**
   * The rows the service writes for a dialog's content (contentOf); a row keeps its place,
   * an image still in its own cell stays as it is, one now in another cell is written there again.
   */
  function rowsOf(content, entry) {
    var cell = function (value) { return value || EMPTY(); };
    var rows = [];
    var placedOptions = [];
    var placedKeys = [];
    if (entry.form === 'row') rows.push(contentFields(entry).map(function (f) { return cell(content.values[f.name]); }));
    if (entry.form === 'cells') rows.push(content.items.map(function (item) { return cell(item[0]); }));
    if (entry.form === 'keyed') {
      content.order.forEach(function (o) {
        if (o.key) placedKeys.push(o.key);
        // written back without its key, as it was; emptied, its row goes
        if (o.key && o.loose && !isEmpty(content.values[o.key])) rows.push([cell(content.values[o.key])]);
        if (o.key && !o.loose) rows.push([o.key, cell(content.values[o.key])]);
        if (o.option) { placedOptions.push(o.option); if (content.options[o.option]) rows.push([o.option, content.options[o.option]]); }
        if (o.extra) rows.push(o.extra.map(cell));
      });
      contentFields(entry).forEach(function (f) {
        if (placedKeys.indexOf(f.name) < 0 && !isEmpty(content.values[f.name])) rows.push([f.name, cell(content.values[f.name])]);
      });
    }
    if (entry.form === 'items' || (entry.form === 'keyed' && itemFields(entry).length)) content.items.forEach(function (item) { rows.push(item.map(cell)); });
    content.extra.forEach(function (row) { rows.push(row.map(cell)); });
    optionsOf(entry).forEach(function (f) {
      if (placedOptions.indexOf(f.name) < 0 && content.options[f.name]) rows.push([f.name, content.options[f.name]]);
    });
    (content.picked || []).forEach(function (link) { rows.push([link]); });
    return rows.map(function (row, r) {
      return row.map(function (v, c) {
        if (typeof v === 'string') return v;
        if (v.kind === 'image' && v.at !== r + ':' + c) return valueToCell({ kind: 'moved', src: v.src });
        return valueToCell(v);
      });
    });
  }


  // a template's structure: rows { id, type, parent, ... }; a parent's children in array order
  var descendants = function (nodes, id) {
    var out = [];
    nodes.forEach(function (n) { if (n.parent === id) out = out.concat([n.id], descendants(nodes, n.id)); });
    return out;
  };

  /** A name SeedPage gives a new piece of a template: its type and the first free number. */
  function newNodeId(nodes, type) {
    var taken = nodes.map(function (n) { return n.id; });
    for (var i = 1; ; i += 1) if (taken.indexOf(type + '-' + i) < 0) return type + '-' + i;
  }

  /** The structure with `node` at `index` among the children of `parent` (null: the page itself). */
  function insertNode(nodes, node, parent, index) {
    var out = nodes.slice();
    var placed = Object.assign({}, node, { parent: parent || null });
    var siblings = out.filter(function (n) { return n.parent === (parent || null); });
    var before = siblings[index];
    if (before) out.splice(out.indexOf(before), 0, placed);
    else out.push(placed);
    return out;
  }

  /** The structure with a piece (and what it holds) moved; not into itself. */
  function moveNode(nodes, id, parent, index) {
    if (parent === id || descendants(nodes, id).indexOf(parent) >= 0) return nodes;
    var node = nodes.filter(function (n) { return n.id === id; })[0];
    if (!node) return nodes;
    return insertNode(nodes.filter(function (n) { return n !== node; }), node, parent, index);
  }

  /** The structure without a piece and what it holds. */
  function removeNode(nodes, id) {
    var gone = [id].concat(descendants(nodes, id));
    return nodes.filter(function (n) { return gone.indexOf(n.id) < 0; });
  }

  // a file of the site's store named in a link: a reference of any store (cms-ref:, doc-content.js refUrl) or a Drive link
  var REF = 'cms-ref:';
  var refUrl = function (id) { return REF + encodeURIComponent(id); };
  function fileIdOf(href) {
    var text = String(href || '');
    if (text.indexOf(REF) === 0) {
      try {
        return decodeURIComponent(text.slice(REF.length)) || null;
      } catch (e) {
        return null;
      }
    }
    var m = text.match(/^https:\/\/(?:docs|drive)\.google\.com\/(?:open\?id=|file\/d\/|document\/d\/)([A-Za-z0-9_-]+)/);
    return m ? m[1] : null;
  }
  /** openUrl(site, kind, id) -> where a person opens a page's, settings' or asset's own file, or null when its store has no such place */
  function openUrl(site, kind, id) {
    var pattern = site && site.openUrls ? site.openUrls[kind] : null;
    return pattern && id ? pattern.replace('{id}', id) : null;
  }

  /** An asset of the site as an image field's value: a link to its file, which the build shows as the image. */
  var assetValue = function (asset) { return { kind: 'link', text: asset.name, href: refUrl(asset.fileId) }; };

  /** The file of the site an image field's link names, or null. */
  var assetIdOf = function (value) {
    if (!value || value.kind !== 'link') return null;
    return /^(cms-ref:|https:\/\/drive\.google\.com\/)/.test(String(value.href || '')) ? fileIdOf(value.href) : null;
  };

  // an image of the site's own files, kept as { image, alt } in a folder site's page
  var isFileImage = function (value) { return Boolean(value && value.kind === 'image' && String(value.src || '').indexOf(REF) === 0); };

  /** The description (alt text) an image field shows; a Doc's own image is described in Google Docs only. */
  function imageAlt(value) {
    if (value && value.kind === 'link') return { text: value.text || '', editable: true };
    if (value && value.kind === 'image') return { text: value.alt || '', editable: isFileImage(value) };
    return { text: '', editable: false };
  }

  /**
   * The image field's value with a new description: the text of the link to the image, which the
   * build publishes as its alt; empty, the file's name, since a link in a Doc needs a text.
   */
  function withImageAlt(value, alt) {
    var text = String(alt || '').trim();
    if (value && value.kind === 'image') {
      if (!isFileImage(value) || text === (value.alt || '')) return value;
      return { kind: 'link', text: text || fileNameOf(value.src), href: value.src };
    }
    if (value && value.kind === 'link') return Object.assign({}, value, { text: text || fileNameOf(value.href) });
    return value;
  }

  var fileNameOf = function (href) {
    var id = fileIdOf(href);
    return String(id || href || '').split('?')[0].split('/').pop();
  };

  var folderOf = function (path) { return path.split('/').slice(0, -1).join('/'); };

  /** assetsIn(assets, folders, here, filter) -> { folders, files }: a folder's own, or every file matching the filter. */
  function assetsIn(assets, folders, here, filter) {
    var q = String(filter || '').trim().toLowerCase();
    return {
      folders: q ? [] : folders.filter(function (f) { return folderOf(f.path) === here; }),
      files: assets.filter(function (a) { return q ? a.path.toLowerCase().indexOf(q) >= 0 || a.name.toLowerCase().indexOf(q) >= 0 : folderOf(a.path) === here; }),
    };
  }

  /** The folders from the top down to `here`: [{ path, name }]. */
  function trailOf(here, folders) {
    var walked = [];
    return String(here || '').split('/').filter(Boolean).map(function (part) {
      walked.push(part);
      var path = walked.join('/');
      var folder = folders.filter(function (f) { return f.path === path; })[0];
      return { path: path, name: folder ? folder.name : part };
    });
  }

  /** An image field's value: an asset (a Drive link), an external address, a Doc's image, or nothing. */
  function imageSource(value) {
    var asset = assetIdOf(value);
    if (asset) return { kind: 'asset', id: asset, name: value.text };
    // an image of the site's own images, read from a file that names it (a folder site)
    if (value && value.kind === 'image' && String(value.src || '').indexOf(REF) === 0) {
      var id = fileIdOf(value.src);
      return { kind: 'asset', id: id, name: String(id || '').split('/').pop() };
    }
    if (value && value.kind === 'link' && /^https:\/\//.test(value.href || '')) return { kind: 'external', href: value.href, name: value.text };
    if (value && value.kind === 'image') return { kind: 'doc', src: value.src };
    return { kind: 'none' };
  }

  var EDITORS = { page: 'editor.html', template: 'template.html', fragment: 'fragment.html' };

  /** The address of the editor of a page ('/en/about/') or a template ('article'): the page or template after the editor's file, as in a path. */
  // the console's views; the advanced options (off by default) show the ones for whoever builds the site
  var CONSOLE_VIEWS = ['pages', 'templates', 'fragments', 'tags', 'assets', 'content', 'data', 'settings', 'agents'];
  var ADVANCED_VIEWS = ['templates'];
  /** consoleView(hash, advanced) -> the view an address opens: Pages for an unknown one or a hidden one */
  function consoleView(hash, advanced) {
    // a view may name what it opens after a slash (#data/en/menu)
    var view = String(hash || '').replace(/^#/, '').split('/')[0];
    if (CONSOLE_VIEWS.indexOf(view) < 0) return 'pages';
    return !advanced && ADVANCED_VIEWS.indexOf(view) >= 0 ? 'pages' : view;
  }

  var editorUrl = function (kind, target) {
    var rest = kind === 'page' ? String(target).replace(/^\//, '') : String(target);
    return '/' + EDITORS[kind] + '/' + rest.split('/').map(encodeURIComponent).join('/');
  };

  /** What an editor's address names: the page address or template name after its file (an older ?page= / ?name= too), or null. */
  var editorTarget = function (kind, pathname, search) {
    var file = '/' + EDITORS[kind];
    var at = pathname.indexOf(file + '/');
    if (at >= 0) {
      var rest = pathname.slice(at + file.length + 1).split('/').map(decodeURIComponent).join('/');
      return kind === 'page' ? '/' + rest : rest || null;
    }
    return new URLSearchParams(search || '').get(kind === 'page' ? 'page' : 'name');
  };

  /** The tags of a list of languages as written in conf/site: 'pt-BR, es' -> ['pt-BR', 'es'] */
  var languageList = function (value) { return String(value || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); };

  /** settingsChanges(before, after) -> the site settings to write: only what changed, trimmed */
  var settingsChanges = function (before, after) {
    var out = {};
    Object.keys(after).forEach(function (key) {
      var value = String(after[key] || '').trim();
      if (value !== String(before[key] || '').trim()) out[key] = value;
    });
    return out;
  };

  /** languagesLeaving(before, after, pages) -> [{ tag, pages }]: languages taken out that still have pages */
  var languagesLeaving = function (before, after, pages) {
    var of = function (v) { return [v.default_language].concat(languageList(v.other_languages)).filter(Boolean); };
    var kept = of(after);
    return of(before).filter(function (tag) { return kept.indexOf(tag) < 0; }).map(function (tag) {
      return { tag: tag, pages: pages.filter(function (p) { return p.language === tag; }).length };
    }).filter(function (l) { return l.pages > 0; });
  };

  var GROUPS = ['text', 'media', 'navigation', 'lists', 'layout', 'site'];

  /** variantLabel(t, component, name) -> its label: the component's own, the shared one, or the name made readable */
  function variantLabel(t, component, name) {
    var own = 'component.' + component + '.variant.' + name;
    var shared = 'component.variant.' + name;
    if (component && t(own) !== own) return t(own);
    if (t(shared) !== shared) return t(shared);
    var words = name.replace(/-/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  /** groupsOf(components) -> [{ group, items }] in the side panel's order; without a group, the site's */
  function groupsOf(components) {
    return GROUPS.map(function (g) {
      return { group: g, items: components.filter(function (c) { return (GROUPS.indexOf(c.group) >= 0 ? c.group : 'site') === g; }) };
    }).filter(function (g) { return g.items.length; });
  }

  // the pages of one language: those under its prefix ('/' without languages)
  var inLanguage = function (pages, prefix) { return pages.filter(function (p) { return p.address.indexOf(prefix) === 0 && p.address !== prefix; }); };

  /**
   * folderChoices(pages, prefix) -> [{ value, label, depth }]: the pages of a language that have pages
   * under them, by their address inside it ('magazine', 'magazine/trips'), as a list of pages names a folder
   */
  function folderChoices(pages, prefix) {
    var mine = inLanguage(pages, prefix);
    return mine
      .filter(function (p) { return mine.some(function (q) { return q.address !== p.address && q.address.indexOf(p.address) === 0; }); })
      .sort(function (a, b) { return a.address < b.address ? -1 : 1; })
      .map(function (p) {
        var rel = p.address.slice(prefix.length).replace(/\/$/, '');
        return { value: rel, label: (p.title || rel) + ' — /' + rel + '/', depth: rel.split('/').length - 1 };
      });
  }

  // a tag's slug: each part of its path a slug, as the build reads it (tags.js)
  var tagSlug = function (written) {
    return String(written || '').split('/').map(function (part) {
      return part.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }).filter(Boolean).join('/');
  };

  /** tagOf(tags, written) -> the site's tag a page names (by slug or by one of its titles), else null */
  function tagOf(tags, written) {
    var key = tagSlug(written);
    var same = function (a) { return a && a.trim().toLowerCase() === String(written).trim().toLowerCase(); };
    return (tags || []).filter(function (t) { return t.key === key; })[0] ||
      (tags || []).filter(function (t) { return same(t.title) || Object.keys(t.titles || {}).some(function (l) { return same(t.titles[l]); }); })[0] || null;
  }

  /** tagTitle(tag, language) -> its title in that language, else its title */
  var tagTitle = function (tag, language) { return (tag.titles && tag.titles[language]) || tag.title || tag.key; };

  /**
   * tagChoices(pages, prefix, tags, language) -> [{ value, label, depth }]: the site's tags as a tree (a slug's path),
   * in the language, with how many of the language's pages have each; then the tags pages write that the site
   * does not have, as written
   */
  function tagChoices(pages, prefix, tags, language) {
    var counts = {};
    var loose = {};
    inLanguage(pages, prefix).forEach(function (p) {
      (p.tags || []).forEach(function (written) {
        if (!written.trim()) return;
        var tag = tagOf(tags, written);
        if (tag) counts[tag.key] = (counts[tag.key] || 0) + 1;
        else {
          var key = written.trim().toLowerCase();
          loose[key] = loose[key] || { value: written.trim(), count: 0 };
          loose[key].count += 1;
        }
      });
    });
    var counted = function (label, n) { return n ? label + ' (' + n + ')' : label; };
    var own = (tags || []).slice().sort(function (a, b) { return a.key < b.key ? -1 : 1; }).map(function (t) {
      return { value: t.key, label: counted(tagTitle(t, language), counts[t.key]), depth: t.key.split('/').length - 1 };
    });
    return own.concat(Object.keys(loose).sort().map(function (k) { return { value: loose[k].value, label: counted(loose[k].value, loose[k].count) }; }));
  }

  /**
   * linkedPage(pages, link, prefix) -> the site's page a link leads to (its Doc or its address), the one
   * in the language of prefix when there is one there, as the build reads a teaser; null outside the site
   */
  function linkedPage(pages, link, prefix) {
    var href = link && link.kind === 'link' ? String(link.href || '').trim() : '';
    if (!href) return null;
    var doc = fileIdOf(href);
    var address = href.replace(/[?#].*$/, '').replace(/\/?$/, '/');
    var page = (pages || []).filter(function (p) { return doc ? p.fileId === doc : p.address === address; })[0];
    if (!page) return null;
    var here = page.local ? pages.filter(function (p) { return p.address === prefix + page.local.slice(1); })[0] : null;
    return here || page;
  }

  /**
   * How a link's address is shown: a page of the site by its address (/en/contact/), a fragment by
   * its key, anything else as written.
   */
  function linkShown(href, pages, fragmentFiles) {
    var id = fileIdOf(href);
    if (!id) return String(href || '');
    var page = (pages || []).filter(function (p) { return p.fileId === id; })[0];
    if (page) return page.address;
    var files = fragmentFiles || {};
    var key = Object.keys(files).filter(function (k) { return files[k] === id; })[0];
    return key ? '/fragments/' + key : String(href || '');
  }

  /**
   * fragmentTranslations(key, keys, languages) -> [{ language, key, exists }]: a fragment kept in a
   * language's folder, the same fragment in each other language's folder and whether it is there
   */
  function fragmentTranslations(key, keys, languages) {
    var folderOf = function (l) { return l.prefix.replace(/^\/|\/$/g, ''); };
    var parts = String(key).split('/');
    var own = (languages || []).filter(function (l) { return folderOf(l) === parts[0]; })[0];
    if (!own || languages.length < 2) return [];
    var rest = parts.slice(1).join('/');
    return languages.filter(function (l) { return l !== own; }).map(function (l) {
      var other = folderOf(l) + '/' + rest;
      return { language: l, key: other, exists: (keys || []).indexOf(other) >= 0 };
    });
  }

  /**
   * markedText(value, shown) -> a text as the editor shows it: a line a paragraph, "## " a heading,
   * "- " a bullet, **bold**, [text](address) a link (shown: the address a link shows, a page's own)
   */
  function markedText(value, shown) {
    return ((value && value.paragraphs) || []).map(function (p) {
      var text = p.href ? '[' + p.text + '](' + (shown ? shown(p.href) : p.href) + ')' : p.bold ? '**' + p.text + '**' : p.text;
      if (p.style && /^HEADING_\d$/.test(p.style)) return '#'.repeat(Number(p.style.slice(8))) + ' ' + text;
      return p.bullet ? '- ' + text : text;
    }).join('\n');
  }

  /**
   * hrefFor(typed, before, shown, pages) -> the link an address typed in a text stands for: the link it
   * showed before, a page of the site by its address, or the address as typed
   */
  function hrefFor(typed, before, shown, pages) {
    var known = ((before && before.paragraphs) || []).filter(function (p) { return p.href && shown(p.href) === typed; })[0];
    if (known) return known.href;
    var page = (pages || []).filter(function (p) { return p.address === typed; })[0];
    return page ? refUrl(page.fileId) : typed;
  }

  /** markedParagraphs(text, hrefOf, { list }) -> the paragraphs of a marked text (a list: every line an item) */
  function markedParagraphs(text, hrefOf, options) {
    var list = Boolean(options && options.list);
    return String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (line) {
      var p = {};
      var heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) { p.style = 'HEADING_' + heading[1].length; line = heading[2]; }
      var bullet = !heading && line.match(/^[-*]\s+(.*)$/);
      if (bullet) line = bullet[1];
      var link = line.match(/^\[(.*)\]\((.*)\)$/);
      var bold = !link && line.match(/^\*\*(.*)\*\*$/);
      var out = { text: link ? link[1] : bold ? bold[1] : line };
      if (p.style) out.style = p.style;
      if (bold) out.bold = true;
      if (link) out.href = hrefOf ? hrefOf(link[2].trim()) : link[2].trim();
      if (bullet || (list && !heading)) out.bullet = true;
      return out;
    });
  }

  /** storageKey(key, storage) -> the text's key for where the site is kept: as written for Drive, `.files` otherwise */
  function storageKey(key, storage) {
    return storage === 'drive' ? key : key + '.files';
  }

  /**
   * publishingLine({ url, host }) -> { key, params, action }: the settings' line on where the site is
   * published (an address with no host recorded is on GitHub Pages, as before hosts were chosen) and
   * what its button offers.
   */
  function publishingLine(state) {
    if (!state || !state.url) return { key: 'author.settings.publishing.never', params: {}, action: 'author.settings.publishing.choose' };
    return { key: 'author.settings.publishing.live', params: { host: state.host || 'github-pages', url: state.url }, action: 'author.settings.publishing.change' };
  }

  /** linkedValues(entry, page) -> { field: value } the page gives the fields left empty (entry.linked) */
  function linkedValues(entry, page) {
    var out = {};
    var fields = (entry.linked && entry.linked.fields) || {};
    Object.keys(fields).forEach(function (name) {
      var v = page[fields[name]];
      if (!v) return;
      out[name] = fields[name] === 'image' ? { kind: 'image', src: v, alt: '' } : { kind: 'text', paragraphs: [{ text: v }] };
    });
    return out;
  }

  /** linkMode(entry, values, page) -> 'linked' (all its linked fields empty, a page linked) | 'own' | null (takes nothing from a link) */
  function linkMode(entry, values, page) {
    if (!entry.linked) return null;
    var own = Object.keys(entry.linked.fields).some(function (name) { return !isEmpty(values[name]); });
    return page && !own ? 'linked' : 'own';
  }

  /**
   * fragmentKeyOf({ ref, name }, files, prefix) -> the key of the fragment a component shows (its Doc, or its
   * name in the language of prefix), from files { key: fileId }; null when the site has none
   */
  function fragmentKeyOf(fragment, files, prefix) {
    var keys = Object.keys(files || {});
    if (fragment.ref) return keys.filter(function (k) { return files[k] === fragment.ref; })[0] || null;
    var folder = prefix.replace(/^\/|\/$/g, '');
    var wanted = folder ? folder + '/' + fragment.name : fragment.name;
    return keys.indexOf(wanted) >= 0 ? wanted : null;
  }

  /**
   * fragmentLevel(keys, folders, here, languages) -> [{ kind: 'folder', path, name, count } | { kind: 'fragment', key, name }]:
   * the open folder of content/fragments ('' its top): its folders (a language's named by the language), with how many
   * fragments are inside, then its fragments, each by name
   */
  function fragmentLevel(keys, folders, here, languages) {
    var inside = function (path) { return here ? path.indexOf(here + '/') === 0 : true; };
    var rest = function (path) { return here ? path.slice(here.length + 1) : path; };
    var paths = {};
    (folders || []).forEach(function (f) { if (inside(f.path) && rest(f.path).indexOf('/') < 0 && rest(f.path)) paths[f.path] = true; });
    keys.forEach(function (k) {
      if (!inside(k)) return;
      var parts = rest(k).split('/');
      if (parts.length > 1) paths[(here ? here + '/' : '') + parts[0]] = true;
    });
    var langName = function (path) {
      var lang = here ? null : (languages || []).filter(function (l) { return l.prefix === '/' + path + '/'; })[0];
      return lang ? lang.name : path.split('/').pop();
    };
    var out = Object.keys(paths).sort().map(function (path) {
      return { kind: 'folder', path: path, name: langName(path), count: keys.filter(function (k) { return k.indexOf(path + '/') === 0; }).length };
    });
    return out.concat(keys.filter(function (k) { return inside(k) && rest(k).indexOf('/') < 0; }).sort().map(function (k) { return { kind: 'fragment', key: k, name: rest(k) }; }));
  }

  /**
   * pageLevel(pages, here) -> [{ page, count }] the pages right under the one at `here` ('' the top: the pages
   * with none above them), by title, with how many pages each has under it
   */
  function pageLevel(pages, here) {
    var have = {};
    pages.forEach(function (p) { have[p.address] = true; });
    var above = function (address) {
      var up = address.replace(/[^/]+\/$/, '');
      while (up && up !== address && !have[up]) { address = up; up = up.replace(/[^/]+\/$/, ''); }
      return up && up !== address ? up : '';
    };
    var under = function (address) { return pages.filter(function (p) { return p.address !== address && p.address.indexOf(address) === 0; }).length; };
    return pages
      .filter(function (p) { return above(p.address) === here; })
      .sort(function (a, b) { return (a.title || a.address).localeCompare(b.title || b.address); })
      .map(function (p) { return { page: p, count: under(p.address) }; });
  }

  /**
   * translations(pages, languages, page) -> [{ language, address, exists, above }] the page's place in each
   * other language: whether it is there, and the page above it still missing there (null when there is one)
   */
  function translations(pages, languages, page) {
    var have = {};
    pages.forEach(function (p) { have[p.address] = true; });
    return languages.filter(function (l) { return l.tag !== page.language; }).map(function (l) {
      var address = l.prefix + String(page.local || '/').slice(1);
      var up = address === l.prefix ? null : address.replace(/[^/]+\/$/, '');
      return { language: l, address: address, exists: Boolean(have[address]), above: up && !have[up] ? up : null };
    });
  }

  var SERVER = 'seedpage';
  /**
   * agentSetups({ key, url, bridge: { command, args, env } }) -> [{ id, text }] what to paste in each AI agent: the bridge
   * command (which finds the port and key itself) for the agents that start one, the address and key for the others
   */
  function agentSetups(state) {
    var b = state.bridge;
    var server = { command: b.command, args: b.args, env: b.env };
    var asJson = JSON.stringify({ mcpServers: { [SERVER]: server } }, null, 2);
    var q = JSON.stringify;
    var envPairs = Object.keys(b.env).map(function (k) { return k + '=' + b.env[k]; });
    return [
      { id: 'claude-code', text: 'claude mcp add --scope user ' + SERVER + ' ' + envPairs.map(function (p) { return '-e ' + q(p); }).join(' ') + ' -- ' + [b.command].concat(b.args).map(function (x) { return q(x); }).join(' ') },
      { id: 'claude-desktop', text: asJson },
      { id: 'codex', text: '[mcp_servers.' + SERVER + ']\ncommand = ' + q(b.command) + '\nargs = [' + b.args.map(function (x) { return q(x); }).join(', ') + ']\nenv = { ' + Object.keys(b.env).map(function (k) { return k + ' = ' + q(b.env[k]); }).join(', ') + ' }' },
      { id: 'gemini', text: asJson },
      { id: 'antigravity', text: asJson },
      { id: 'http', text: 'URL: ' + state.url + '\nHeader: Authorization: Bearer ' + state.key },
    ];
  }

  var folded = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  /** matches(typed, texts) -> whether any of the texts has what was typed, ignoring case and accents */
  function matches(typed, texts) {
    var q = folded(typed).trim();
    return !q || texts.some(function (x) { return folded(x).indexOf(q) >= 0; });
  }

  // ---- the site's collections (content/data), edited as tables ----

  /** The collection a component's `source` names for a page whose language has this prefix ('/en/'), or null. */
  function collectionKey(collections, source, prefix) {
    var folder = String(prefix || '/').replace(/^\/|\/$/g, '');
    var key = folder ? folder + '/' + source : String(source || '');
    return source && (collections || []).some(function (c) { return c.key === key; }) ? key : null;
  }

  /** A collection's key as the console names it: 'en/menu' -> { name: 'menu', folder: 'en' } */
  function collectionName(key) {
    var parts = String(key).split('/');
    return { name: parts.pop(), folder: parts.join('/') };
  }

  var IMAGE_LABEL = /image|imagem|imagen|photo|foto|picture|bild/i;
  var IMAGE_FILE = /\.(png|jpe?g|gif|webp|svg)$/i;
  /** Whether a column holds images of the site: by its name, or every value an image's file name. */
  function isImageColumn(label, values) {
    var filled = (values || []).filter(Boolean);
    return IMAGE_LABEL.test(label) || (filled.length > 0 && filled.every(function (v) { return IMAGE_FILE.test(v); }));
  }

  /** The rows with one moved by delta (-1 up, 1 down), or as they were at an end. */
  function moveRow(rows, index, delta) {
    var to = index + delta;
    if (to < 0 || to >= rows.length) return rows.slice();
    var out = rows.slice();
    var row = out.splice(index, 1)[0];
    out.splice(to, 0, row);
    return out;
  }

  // ---- a Git site's sync (site-sync.js) ----

  /** What the sync button says for a site's state: null (not a Git site) or { key, params, tone }. */
  function syncView(state) {
    if (!state) return null;
    if (state.conflicts) return { key: 'author.sync.conflicts', params: { count: state.conflicts }, tone: 'warn' };
    if (state.error === 'auth') return { key: 'author.sync.signIn', params: {}, tone: 'error' };
    if (state.error === 'merge_failed') return { key: 'author.sync.mergeFailed', params: {}, tone: 'error' };
    if (state.error) return { key: 'author.sync.retrying', params: { count: state.ahead }, tone: 'warn' };
    if (state.busy) return { key: 'author.sync.sending', params: {}, tone: 'busy' };
    if (state.ahead) return { key: 'author.sync.ahead', params: { count: state.ahead }, tone: 'busy' };
    return { key: 'author.sync.synced', params: {}, tone: 'ok' };
  }

  // a written cell as words: paragraphs, a link, an image's name
  function cellText(cell) {
    if (cell === null || cell === undefined) return '';
    if (typeof cell === 'string') return cell;
    if (Array.isArray(cell)) return cell.map(cellText).join('\n');
    if (cell.image) return String(cell.image).replace(/^cms-ref:/, '').split(/%2F|\//).pop();
    if (cell.href !== undefined) return cell.text ? cell.text + ' (' + cell.href + ')' : String(cell.href);
    if (cell.text !== undefined) return cell.text;
    return JSON.stringify(cell);
  }

  /**
   * A conflict as the fields that differ, side by side: [{ key, params, ours, theirs }] with words
   * for each side (null: that side removed it). A component shows its name, variants and cells.
   */
  function conflictFields(conflict) {
    var ours = conflict.ours;
    var theirs = conflict.theirs;
    var isComponent = function (v) { return v && typeof v === 'object' && Array.isArray(v.rows); };
    var isRecord = function (v) { return v && typeof v === 'object' && !Array.isArray(v) && !isComponent(v) && v.text === undefined && v.href === undefined && v.image === undefined; };
    // a collection's item (a dish, a product): its fields that differ, by their names
    if (isRecord(ours) && isRecord(theirs)) {
      var keys = Object.keys(ours).concat(Object.keys(theirs).filter(function (k) { return !(k in ours); }));
      return keys.filter(function (k) { return cellText(ours[k]) !== cellText(theirs[k]); }).map(function (k) {
        return { key: 'author.sync.field.named', params: { name: k }, ours: cellText(ours[k]), theirs: cellText(theirs[k]) };
      });
    }
    if (ours === null || theirs === null || !isComponent(ours) || !isComponent(theirs)) {
      var words = function (v) { return v === null ? null : isComponent(v) ? [v.name].concat(v.rows.map(function (r) { return r.map(cellText).join(' | '); })).join('\n') : cellText(v); };
      return [{ key: 'author.sync.field.value', params: {}, ours: words(ours), theirs: words(theirs) }];
    }
    var fields = [];
    if (ours.name !== theirs.name) fields.push({ key: 'author.sync.field.name', params: {}, ours: ours.name, theirs: theirs.name });
    var variants = function (v) { return (v.variants || []).join(', '); };
    if (variants(ours) !== variants(theirs)) fields.push({ key: 'author.sync.field.variants', params: {}, ours: variants(ours), theirs: variants(theirs) });
    var rows = Math.max(ours.rows.length, theirs.rows.length);
    for (var r = 0; r < rows; r++) {
      var a = ours.rows[r] || [];
      var b = theirs.rows[r] || [];
      for (var c = 0; c < Math.max(a.length, b.length); c++) {
        var x = cellText(a[c]);
        var y = cellText(b[c]);
        if (x !== y) fields.push({ key: 'author.sync.field.cell', params: { row: r + 1, column: c + 1 }, ours: x, theirs: y });
      }
    }
    return fields;
  }

  // ---- items of a content model (specs/037-content-types) ----

  var YES = ['yes', 'true', 'x', '1', 'sim', 'sí', 'oui', 'ja'];
  // the field types whose value is written as text (an item field: the other item's name)
  var TEXT_TYPES = ['text', 'date', 'datetime', 'number', 'boolean', 'option', 'tags', 'item'];
  var NO = ['no', 'false', '0', 'não', 'nao', 'non', 'nein', ''];
  var DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var DATETIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})$/;

  function validDate(text) {
    var m = String(text).match(DATE);
    if (!m) return false;
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
  }

  /**
   * An item's written value as its typed value, by the field's type (model-sheet.js):
   * { value } (null when empty) or { error } when it is not one. Text values are trimmed
   * strings; date 'YYYY-MM-DD'; datetime 'YYYY-MM-DDTHH:MM'; number; boolean; option one of
   * the field's options (as the model writes it); tags a list.
   */
  function parseItemValue(field, raw) {
    var text = String(raw === null || raw === undefined ? '' : raw).trim();
    if (field.type === 'boolean') {
      var lower = text.toLowerCase();
      if (YES.indexOf(lower) >= 0) return { value: true };
      if (NO.indexOf(lower) >= 0) return { value: text ? false : null };
      return { error: 'boolean' };
    }
    if (!text) return { value: null };
    if (field.type === 'date') return validDate(text) ? { value: text } : { error: 'date' };
    if (field.type === 'datetime') {
      var m = text.match(DATETIME);
      if (m && validDate(m[1]) && Number(m[2]) < 24 && Number(m[3]) < 60) return { value: m[1] + 'T' + m[2] + ':' + m[3] };
      return validDate(text) ? { value: text + 'T00:00' } : { error: 'datetime' };
    }
    if (field.type === 'number') {
      var n = text.replace(/\s/g, '');
      if (/^-?\d+([.,]\d+)?$/.test(n)) return { value: Number(n.replace(',', '.')) };
      return { error: 'number' };
    }
    if (field.type === 'option') {
      var found = (field.options || []).filter(function (o) { return o.toLowerCase() === text.toLowerCase(); })[0];
      return found ? { value: found } : { error: 'option' };
    }
    if (field.type === 'tags') return { value: text.split(',').map(function (t) { return t.trim(); }).filter(Boolean) };
    // another item, by its name in its folder (the last part of its address)
    if (field.type === 'item') return { value: tagSlug(text.replace(/\/+$/, '').split('/').pop()) };
    return { value: text };
  }

  /** What is wrong with a value written for a field, or null: 'required' or the type it is not. */
  function itemValueError(field, raw) {
    var parsed = parseItemValue(field, raw);
    if (parsed.error) return parsed.error;
    var empty = parsed.value === null || (Array.isArray(parsed.value) && !parsed.value.length);
    return field.required && empty ? 'required' : null;
  }

  var copy = function (value) { return JSON.parse(JSON.stringify(value)); };

  /**
   * modelForm(info, template) -> a content model as the console's form edits it (author-models.js
   * takes it back): labels as written, each field with the name it was saved under (`from`), a
   * channel's site '' for this one. No info: a new model with a required title.
   */
  function modelForm(info, template) {
    if (!info) return { name: '', created: true, label: '', labels: {}, template: template || '', roles: { title: 'title' }, fields: [{ name: 'title', from: null, type: 'text', label: '', labels: {}, required: true, translated: true, options: [] }], channels: [] };
    return {
      name: info.name,
      created: false,
      label: info.base,
      labels: copy(info.labels || {}),
      template: info.template || '',
      roles: copy(info.roles || {}),
      fields: info.fields.map(function (f) { return { name: f.name, from: f.name, type: f.type, label: f.base, labels: copy(f.labels || {}), required: f.required, translated: f.translated, options: (f.options || []).slice() }; }),
      channels: info.channels.map(function (c) { return { site: c.site || '', parent: c.parent, canonical: c.canonical }; }),
    };
  }

  /** itemPages(site) -> the content items with a page on the site, as pages a window picks from (under their parent). */
  function itemPages(site) {
    return ((site && site.items) || []).filter(function (i) { return i.address; }).map(function (i) {
      return { address: i.address, title: i.title || i.slug, language: i.language, item: true };
    });
  }

  /** bindingOf(written) -> { target: [item field] }: a template component's binding (`image=cover; text=title,description`) */
  function bindingOf(written) {
    var out = {};
    String(written || '').split(';').forEach(function (part) {
      var at = part.indexOf('=');
      if (at < 1) return;
      out[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    });
    return out;
  }

  /** bindingText(binding) -> the binding as the template's Sheet writes it; targets showing nothing are left out */
  function bindingText(binding) {
    return Object.keys(binding).filter(function (k) { return binding[k] && binding[k].length; }).map(function (k) { return k + '=' + binding[k].join(','); }).join('; ');
  }

  /**
   * bindingTargets(component, type) -> [{ name, kind }]: what of a component an item's fields may fill: its
   * fields (not its options), its repeated rows (`items`) when it has them; the page's own text, its text
   */
  function bindingTargets(component, type) {
    if (type === 'text') return [{ name: 'text', kind: 'richtext' }];
    if (!component) return [];
    var out = (component.fields || []).filter(function (f) { return f.kind !== 'option'; }).map(function (f) { return { name: f.name, kind: f.kind }; });
    if (component.form === 'items' || component.form === 'cells') out.push({ name: 'items', kind: 'items' });
    return out;
  }

  /** bindable(target, fields) -> the model's fields that may fill it: an image an image, a link a link, text anything but an image */
  function bindable(target, fields) {
    return fields.filter(function (f) {
      if (target.kind === 'image' || target.kind === 'link') return f.type === target.kind;
      return f.type !== 'image';
    });
  }

  /** fieldName(label) -> a field's name from its label: lowercase letters, digits and _, starting with a letter. */
  function fieldName(label) {
    return String(label || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '');
  }

  /** modelChanges(impact) -> [[change, field, count]]: what a model's save does to its items (removed, type, required). */
  function modelChanges(impact) {
    return (impact.fields || []).map(function (f) { return [f.change, f.field, f.count]; });
  }

  /** needsGoogle(sites) -> whether a site in the list is kept in Google Drive, so signing in to Google opens it */
  function needsGoogle(sites) {
    return sites.some(function (s) { return s.storage === 'drive'; });
  }

  // translating SeedPage: a row's part is its key's first word ("site", "wizard"), the config words their own
  var areaOf = function (row) { return row.id.indexOf('keywords.') === 0 ? 'keywords' : row.id.split('.')[0]; };

  /** translationAreas(rows) -> the parts of SeedPage the rows belong to, in their order */
  function translationAreas(rows) {
    var out = [];
    rows.forEach(function (r) { if (out.indexOf(areaOf(r)) < 0) out.push(areaOf(r)); });
    return out;
  }

  /** translationShown(rows, { area, text, missing, problems }, problemIds) -> the rows the filters let through */
  function translationShown(rows, filter, problemIds) {
    var text = String(filter.text || '').toLowerCase();
    return rows.filter(function (r) {
      if (filter.area && areaOf(r) !== filter.area) return false;
      if (filter.missing && (r.optional || String(r.value).trim())) return false;
      if (filter.problems && problemIds.indexOf(r.id) < 0) return false;
      if (!text) return true;
      var all = [r.id, r.value].concat(Object.keys(r.source).map(function (l) { return r.source[l]; }));
      return all.some(function (s) { return String(s).toLowerCase().indexOf(text) >= 0; });
    });
  }

  return { translationAreas: translationAreas, translationShown: translationShown, needsGoogle: needsGoogle, TEXT_TYPES: TEXT_TYPES, bindingOf: bindingOf, bindingText: bindingText, bindingTargets: bindingTargets, bindable: bindable, itemPages: itemPages, modelForm: modelForm, fieldName: fieldName, modelChanges: modelChanges, parseItemValue: parseItemValue, itemValueError: itemValueError, titleParts: titleParts, withTitle: withTitle, collectionKey: collectionKey, linkShown: linkShown, publishingLine: publishingLine, storageKey: storageKey, markedText: markedText, markedParagraphs: markedParagraphs, hrefFor: hrefFor, fragmentTranslations: fragmentTranslations, collectionName: collectionName, isImageColumn: isImageColumn, moveRow: moveRow, fileIdOf: fileIdOf, syncView: syncView, conflictFields: conflictFields, refUrl: refUrl, openUrl: openUrl, consoleView: consoleView, CONSOLE_VIEWS: CONSOLE_VIEWS, ADVANCED_VIEWS: ADVANCED_VIEWS, pageLevel: pageLevel, translations: translations, agentSetups: agentSetups, matches: matches, tagSlug: tagSlug, fragmentLevel: fragmentLevel, tagOf: tagOf, tagTitle: tagTitle, folderChoices: folderChoices, fragmentKeyOf: fragmentKeyOf, linkedPage: linkedPage, linkedValues: linkedValues, linkMode: linkMode, tagChoices: tagChoices, languageList: languageList, settingsChanges: settingsChanges, languagesLeaving: languagesLeaving, editorUrl: editorUrl, editorTarget: editorTarget, offsetAt: offsetAt, withOffset: withOffset, assetsIn: assetsIn, trailOf: trailOf, imageSource: imageSource, imageAlt: imageAlt, withImageAlt: withImageAlt, groupsOf: groupsOf, variantLabel: variantLabel, assetValue: assetValue, assetIdOf: assetIdOf, newNodeId: newNodeId, insertNode: insertNode, moveNode: moveNode, removeNode: removeNode, contentOf: contentOf, rowsOf: rowsOf, itemFields: itemFields, contentFields: contentFields, optionsOf: optionsOf, isEmpty: isEmpty, missingRequired: missingRequired, warningTexts: warningTexts, emptyValue: EMPTY, spanFor: spanFor, breakpointFor: breakpointFor, devices: devices, spanAt: spanAt, withSpan: withSpan, toggledHidden: toggledHidden, dropIndex: dropIndex, cellToValue: cellToValue, valueToCell: valueToCell, compactParagraph: compactParagraph, paragraphsToDoc: paragraphsToDoc, allowedHref: allowedHref, docToParagraphs: docToParagraphs, textOf: textOf, formOf: formOf, COLUMNS: COLUMNS };
})());
