# Feature Specification: Template Components

**Feature Branch**: `016-template-components` | **Created**: 2026-10-12 | **Status**: Draft

**Input**: "New components defined entirely by a template and a field schema"
(`docs/design/components.md` §6.3, after feature 015).

The CMS serves two groups: editors who use the components as they are, and people who
extend them. This feature lets the second group add a component without code, and the
first group use it exactly like a core one.

## User Stories

1. **An admin adds a component from Drive (P1).** In `site.config`, tab `components`, a
   row with no `extends` declares a new component:

   ```
   name      | extends | variants  | defaults | fields                                   | description
   price-box |         | highlight |          | title, price, text:richtext, photo:image | A price with a short text
   ```

   and `conf/components/price-box.liquid` holds its markup. Editors write a `price-box`
   table in a Doc (`title | Alps week`, `price | 900 €`, ...) and the page shows the
   template's markup inside `<div class="price-box">`.
2. **Editors find it like any other (P1).** The Components panel of the extension and the
   component library list it with its description, variants and fields, and Copy gives a
   ready table built from its fields.
3. **A theme ships components (P2).** A theme declares
   `"components": { "price-box": { "fields": ["title", "price"], "variants": [], "description": "..." } }`
   and ships `components/price-box.liquid`. Its CSS can be scoped to the new block.
4. **Mistakes are visible and safe (P1).** A component without its template file warns
   `missing_component_template`, and its blocks show as an unknown block, so no content
   is lost. A bad field list or a core name is `invalid_component`. Templates follow the
   rules of feature 015 (escaping, refused markup, fallback).

## Requirements

- **FR-001**: Field lists are `name` or `name:kind`, comma separated; kinds are `text`
  (default), `richtext`, `image` and `link`. The same syntax in Drive and in themes.
- **FR-002**: The template gets `component`, `variants` and one value per field: text as
  text, rich text as markup the CMS made safe, an image as `{ src, alt, html }`, a link as
  `{ href, text, html }`. A field the block does not have is empty.
- **FR-003**: The CMS writes the root `<div>` with the component's classes
  (`name name--variant`), so naming rules, theme scopes and derived classes still hold.
- **FR-004**: The catalog entry of a template component has its description as purpose,
  its variants, its fields, and an example made from the fields.
- **FR-005**: A component name may not repeat a core component. A Drive row wins over a
  theme declaration of the same name.

## Success Criteria

- **SC-001**: An admin adds a working component with one Sheet row and one file, with no
  code change and no CMS restart beyond a Preview.
- **SC-002**: An editor copies it from the Components panel and gets a correct page.
