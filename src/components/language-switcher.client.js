// Browser script for the language-switcher component, published as its own hashed file.
// The switcher's markup is the same on every page of a language (each link to its home), so a
// header is built once; this leads each link to the page's translation, named on <html>.
(function (enhance) {
  if (typeof module === 'object' && module.exports) module.exports = enhance;
  else document.querySelectorAll('[data-language-switcher]').forEach(function (nav) { enhance(nav, document.documentElement); });
})(function enhance(nav, root) {
  Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
    var tag = String(a.getAttribute('hreflang') || '').toLowerCase();
    var translation = tag && root.getAttribute('data-translation-' + tag);
    if (translation) a.setAttribute('href', translation);
  });
});
