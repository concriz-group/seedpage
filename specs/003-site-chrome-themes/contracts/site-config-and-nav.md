# Contract: editor-facing configuration and the `nav` block

## `site.config`

`site` tab:

```
header        | header                 (fragment name, or a Drive link written as text)
footer        | footer
logo          | logo                   (asset name in /assets, or a Drive link)
theme         | senda
nav_collapse  | lg                     (optional)
```

`theme-options` tab (optional):

```
header | sticky
```

## Template Doc (`template-metadata`)

```
layout | two-column
header | none            (or another fragment name or link)
footer | footer-minimal
```

## Page or template `metadata`

```
styles  | gallery-lightbox
scripts | maps
```

## `nav` block

| nav |
|-----|
| • [Magazine](link to /pages/magazine/index)<br>  ◦ [Surfing the Cold North](link)<br>• [Adventures](link)<br>• [FAQs](link)<br>• [About us](link) |

- One cell holding a bulleted list. An indented item is a submenu entry, and only one level
  is kept. Plain paragraphs of links work too.
- Output: a `<nav>` landmark labeled by `site.nav.label`; the current page gets
  `aria-current="page"`; a menu button labeled by `site.nav.menu` appears on narrow screens
  when scripts run.
- Warnings: `nav_item_not_link`, `nav_too_deep`.

## Visitor texts (all catalogs)

`site.nav.label` ("Main navigation"), `site.nav.menu` ("Menu"), `site.logo.home`
("{site} home", accessible name of the logo link).
