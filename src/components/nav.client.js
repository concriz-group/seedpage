// Browser script for the nav component, published as its own hashed file.
// The page arrives collapsible (nav--enhanced) so nothing moves when this runs;
// it marks the links to the page shown (the markup is the same on every page, so a
// header is built once) and makes the toggle open and close the menu.
(function (enhance) {
  if (typeof module === 'object' && module.exports) module.exports = enhance;
  else document.querySelectorAll('[data-nav]').forEach(function (nav) { enhance(nav, location); });
})(function enhance(nav, here) {
  var page = function (pathname) { return String(pathname).replace(/index\.html$/, ''); };
  Array.prototype.forEach.call(nav.querySelectorAll('a.nav__link'), function (a) {
    if (page(a.pathname) === page(here.pathname)) a.setAttribute('aria-current', 'page');
  });
  var toggle = nav.querySelector('.nav__toggle');
  var list = nav.querySelector('.nav__list');
  if (!toggle || !list) return;

  function setOpen(open) {
    nav.classList.toggle('nav--open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  toggle.addEventListener('click', function () {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav.classList.contains('nav--open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  list.addEventListener('click', function (event) {
    if (event.target && event.target.closest && event.target.closest('a')) setOpen(false);
  });
});
