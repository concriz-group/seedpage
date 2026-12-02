// The author interface's icons: simple 18px line drawings of our own, as inline SVG.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorIcons = api;
})((function () {
  var PATHS = {
    sites: 'M3 4h12v10H3z M3 7h12 M6 4v3',
    templates: 'M3 3h12v12H3z M3 7h12 M8 7v8',
    page: 'M5 2h6l3 3v11H5z M11 2v3h3',
    folder: 'M2 5h5l2 2h7v8H2z',
    edit: 'M3 15l1-4 8-8 3 3-8 8z M11 4l3 3',
    properties: 'M3 4h12 M3 9h12 M3 14h12 M6 2v4 M12 7v4 M8 12v4',
    plus: 'M9 3v12 M3 9h12',
    trash: 'M4 5h10 M7 5V3h4v2 M5 5l1 10h6l1-10',
    table: 'M2 3h14v12H2z M2 7h14 M2 11h14 M7 3v12',
    wrench: 'M11 3a3 3 0 0 0-3 4L3 12l3 3 5-5a3 3 0 0 0 4-3l-2 1-2-2 1-2z',
    up: 'M9 14V4 M5 8l4-4 4 4',
    down: 'M9 4v10 M5 10l4 4 4-4',
    lockClosed: 'M5 8h8v7H5z M7 8V6a2 2 0 0 1 4 0v2',
    lockOpen: 'M5 8h8v7H5z M7 8V6a2 2 0 0 1 4 0',
    rail: 'M3 3h12v12H3z M7 3v12',
    info: 'M9 2a7 7 0 1 0 0 14A7 7 0 0 0 9 2z M9 8v5 M9 5v1',
    devices: 'M2 4h10v8H2z M5 15h4 M13 7h3v8h-3z',
    phone: 'M6 2h6v14H6z M8 13h2',
    tablet: 'M4 2h10v14H4z M8 13h2',
    desktop: 'M2 3h14v9H2z M6 15h6 M9 12v3',
    components: 'M3 3h5v5H3z M10 3h5v5h-5z M3 10h5v5H3z M10 10h5v5h-5z',
    tree: 'M4 3v12 M4 6h5 M4 12h5 M9 4h6v4H9z M9 10h6v4H9z',
    eye: 'M1 9s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z M9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    chevronRight: 'M7 4l5 5-5 5',
    chevronDown: 'M4 7l5 5 5-5',
    chevronUp: 'M4 11l5-5 5 5',
    columns: 'M3 3h4v12H3z M8 3h4v12H8z M13 3h2v12h-2z',
    list: 'M3 4h12 M3 9h12 M3 14h12',
    close: 'M4 4l10 10 M14 4L4 14',
    user: 'M9 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M3 16c0-3 3-5 6-5s6 2 6 5',
    sparkle: 'M9 2l1.6 4.4L15 8l-4.4 1.6L9 14l-1.6-4.4L3 8l4.4-1.6z M14.5 12.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z',
    power: 'M9 2v7 M5.2 4.8a6 6 0 1 0 7.6 0',
    check: 'M3 9l4 4 8-8',
    doc: 'M5 2h6l3 3v11H5z M7 9h5 M7 12h5',
    layout: 'M3 3h12v12H3z M3 9h12 M9 9v6',
    search: 'M8 3a5 5 0 1 0 0 10A5 5 0 0 0 8 3z M12 12l4 4',
    container: 'M3 3h12v12H3z M3 3l12 12',
    fragment: 'M3 6l6-3 6 3-6 3z M3 9l6 3 6-3 M3 12l6 3 6-3',
    open: 'M10 3h5v5 M15 3l-7 7 M13 11v4H3V5h4',
    move: 'M9 2v14 M2 9h14 M7 4l2-2 2 2 M7 14l2 2 2-2 M4 7L2 9l2 2 M14 7l2 2-2 2',
    copy: 'M6 6h9v9H6z M3 12V3h9',
    upload: 'M9 12V3 M5 7l4-4 4 4 M3 12v3h12v-3',
    sync: 'M3 8a6 6 0 0 1 11-3 M14 2v3h-3 M15 10a6 6 0 0 1-11 3 M4 16v-3h3',
    folderPlus: 'M2 5h5l2 2h7v8H2z M9 9v4 M7 11h4',
    globe: 'M9 2a7 7 0 1 0 0 14A7 7 0 0 0 9 2z M2 9h14 M9 2c-2 2-3 4.5-3 7s1 5 3 7 M9 2c2 2 3 4.5 3 7s-1 5-3 7',
    image: 'M2 3h14v12H2z M2 12l4-4 4 4 2-2 4 4 M12 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  };

  /** icon(name) -> an <svg> element */
  function icon(name, label) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 18 18');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('class', 'icon');
    if (label) svg.setAttribute('aria-label', label);
    else svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', PATHS[name] || PATHS.page);
    svg.appendChild(path);
    return svg;
  }

  /** Every element with data-icon gets its icon first. */
  function paint(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('[data-icon]'), function (el) {
      if (el.querySelector(':scope > svg.icon')) return;
      el.insertBefore(icon(el.getAttribute('data-icon')), el.firstChild);
    });
  }

  return { icon: icon, paint: paint, NAMES: Object.keys(PATHS) };
})());
