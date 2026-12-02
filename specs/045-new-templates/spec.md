# Feature 045: New templates in the console

The console could edit templates but not make or remove one: a new template meant copying its
Sheet in `conf/templates` in Drive. As in AEM's template console, the Templates section now has:

- **New template**: a title and what it starts from: blank (one editable `main` container, the site's grid; the default, so a site just made needs nothing to copy) or a copy of another template. A copy takes its pieces, containers, policies and widths; it takes no content types
  (`allowed_models` is cleared), so item pages stay under the parents they have. It opens in the
  template editor. A taken or empty name is refused in the console's words.
- **Copy** (a template selected): the same dialog, starting from that template.
- **Delete**: the template to Drive's trash, refused for `page` and `home` (what pages without a
  template take), for a template a content type makes its pages with, and while pages use it
  (the count is said).

Also: the channel field reads "Item pages go under" / "Páginas dos itens ficam em".

Code: `src/author-templates.js` (tests `src/author-templates.test.js`), routes `templates` and
`template-delete`, `author/console.js`, `author/index.html`, `author.templates.*` texts.
