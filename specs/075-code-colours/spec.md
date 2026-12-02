# Feature 075: code colours at build time

Phase 1 of the documentation plan (`docs/design/documentation.md` §4): code blocks are
coloured by kind of token, with no script for visitors.

## Requirements

- FR-001 The `code` component colours its text by its language label: JSON, JavaScript,
  CSS, shell (Bash, sh, zsh, terminal), HTML (also Liquid, XML, SVG). Other labels stay plain.
- FR-002 Tokens are spans `code__comment`, `code__string`, `code__keyword`, `code__key`,
  `code__number`; everything is escaped; the copy button still copies the text.
- FR-003 Colours mix a hue with the text colour, so they follow light and dark variants and
  keep the contrast Lighthouse asks for.
