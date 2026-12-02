# Feature Specification: Component Templates

**Feature Branch**: `015-component-templates` | **Created**: 2026-10-12 | **Status**: Draft

**Input**: "Component templates in Liquid with partial overrides" (`docs/design/components.md`
§3 level 4 and §6.3).

## User Stories

1. **A theme changes one part of a component (P1).** A theme ships
   `components/teaser.title.liquid`. Every teaser of a site using that theme renders its
   title with that template; the image, text and buttons keep the core markup. Without
   templates the output is exactly what it is today.
2. **A site admin changes one part from Drive (P1).** An admin uploads
   `trip-teaser.pretitle.liquid` to `conf/components/`. Teasers written as `trip-teaser`
   (a derived component, `site.config` tab `components`) use it; plain teasers do not.
   Changing the file rebuilds the site.
3. **Templates cannot break the site's safety (P1).** A template with `<script>`, an
   `on…=` attribute, `javascript:` or an embedded frame is refused with a warning, and the
   core markup is used. Values from Docs are always escaped; the template cannot turn
   escaping off. A template that fails to parse or render gives a warning and the core
   markup.

## Requirements

- **FR-001**: A template is a file named `<component>.<part>.liquid`, in a theme's
  `components/` folder or in the site's `conf/components/` Drive folder.
- **FR-002**: The teaser parts are `media`, `pretitle`, `title`, `text` and `actions`.
  A part is only rendered when the teaser has it. Teasers inside carousels and page lists
  use the same parts.
- **FR-003**: For a block written as a derived component, its own name is looked up
  first, then the core name. For one name, Drive wins over the theme, and a theme wins
  over the theme it extends.
- **FR-004**: Each part template gets `component`, `variants`, `core` (the core markup of
  that part) and the part's own values (`image`, `pretitle`, `title` / `href` / `level`,
  `text`, `actions`). Values are escaped on output; `core`, `text` and the `html` of
  images and actions are markup the CMS already made safe.
- **FR-005**: A template is refused (`unsafe_component_template`) when its source holds
  `<script`, `<iframe`, `<object`, `<embed`, `srcdoc`, an `on…=` attribute or
  `javascript:`, or when its output puts a URL scheme other than `http`, `https`,
  `mailto` or `tel` in `href` or `src`. A template that does not parse or render gives
  `invalid_component_template`. Both name the file and fall back to the core markup.
- **FR-006**: A change to any template (Drive or theme) MUST rebuild every page.
- **FR-007**: Rendering a template is bounded in time and memory, with no file or network
  access.

## Success Criteria

- **SC-001**: With no templates, every existing test and page renders unchanged.
- **SC-002**: A one-line Drive template changes the pretitle of the derived teasers on
  the Senda site after a Preview, without a code change.
