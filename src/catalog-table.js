// A catalog entry's example as the table an editor pastes into a Doc: HTML,
// which Google Docs pastes as a table, and plain text as a fallback.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageCatalogTable = api;
})((function () {
  var CELL_STYLE = 'border:1px solid #999;padding:4px';

  function escape(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function isObject(value) {
    return value !== null && typeof value === 'object';
  }

  function imageLabel(t) {
    return '[' + t('component.field.image') + ']';
  }

  function itemHtml(item) {
    return isObject(item) ? '<a href="' + escape(item.href) + '">' + escape(item.link) + '</a>' : escape(item);
  }

  function itemText(item) {
    return isObject(item) ? item.link + ' (' + item.href + ')' : String(item);
  }

  function cellHtml(cell, t) {
    if (isObject(cell) && 'image' in cell) return escape(imageLabel(t));
    if (isObject(cell) && 'link' in cell) return '<a href="' + escape(cell.href) + '">' + escape(cell.link) + '</a>';
    if (isObject(cell) && 'list' in cell) return '<ul>' + cell.list.map(function (item) { return '<li>' + itemHtml(item) + '</li>'; }).join('') + '</ul>';
    if (isObject(cell) && 'title' in cell) return '<b>' + escape(cell.title) + '</b>' + (cell.text ? '<br>' + escape(cell.text) : '');
    return escape(cell);
  }

  function cellText(cell, t) {
    if (isObject(cell) && 'image' in cell) return imageLabel(t);
    if (isObject(cell) && 'link' in cell) return cell.link + ' (' + cell.href + ')';
    if (isObject(cell) && 'list' in cell) return cell.list.map(itemText).join(', ');
    if (isObject(cell) && 'title' in cell) return cell.title + (cell.text ? ' — ' + cell.text : '');
    return String(cell);
  }

  /** clipboardTable(entry, t) -> { html, text } */
  function clipboardTable(entry, t) {
    var fixed = entry.fixed || [];
    var first = fixed.length ? entry.name + ' (' + fixed.join(', ') + ')' : entry.name;
    var rows = [[first]].concat(entry.example || []);
    // Docs pastes a table without borders unless the cells carry them.
    var html = '<table style="border-collapse:collapse">' + rows.map(function (row) {
      return '<tr>' + row.map(function (cell) { return '<td style="' + CELL_STYLE + '">' + cellHtml(cell, t) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</table>';
    var text = rows.map(function (row) {
      return row.map(function (cell) { return cellText(cell, t); }).join('\t');
    }).join('\n');
    return { html: html, text: text };
  }

  return { clipboardTable: clipboardTable };
})());
