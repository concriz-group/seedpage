# Contract: modules

```js
// chrome.js (pure)
resolveChrome({ config, siteMap, template, pageRegions })
  // -> { header: fileId|null, footer: fileId|null, logo: imageCell|null, warnings }
withChrome(tree, chrome)          // adds header/footer regions holding one fragment block each

// components/nav.js (pure)
renderNav(block, { t, path })     // -> HTML
navCss(collapseBreakpoint)        // -> CSS for layer cms.blocks
collapseBreakpoint({ grid, layouts, theme, config }) // -> breakpoint or null

// parse-doc.js
cellList(cell)                    // -> [{ level, text, links: [{ href, fileId, text }] }]

// themes.js (adapter)
loadTheme(name, dir = THEMES_DIR) // -> { manifest, files: Map<path, Buffer> } | throws ThemeError
THEMES_DIR

// theme-manifest.js (pure)
resolveTheme(name, load)          // -> resolved theme (extends applied), throws ThemeError
validateOptions(theme, rows)      // -> { classes: [], warnings: [] }
class ThemeError extends Error { code, params }

// theme-output.js (pure)
publishTheme(theme)               // -> { files: [{ path, content, integrity, binary }], byId, fingerprint }
publishFiles(prefix, entries)     // shared with CMS component scripts

// theme-assets.js (pure)
selectEntries(theme, { template, blocks, optional })  // -> { styles, scripts, fonts, warnings }
headTags(selection, published), bodyEndTags(selection, published) // -> HTML strings

// styles.js
buildStylesheet({ theme, grid, layouts, blocksUsed, themeTokens, navBreakpoint })
  // emits the @layer order statement and wraps sections in cms.* / theme.base / site

// render.js
renderPage(tree, { layout, site, t, path, head, bodyEnd, bodyClasses, chrome })
```
