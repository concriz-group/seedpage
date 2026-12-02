# Contract: grid preset file

Path: `presets/grid/<name>.json`. Adding a preset = adding one file (FR-001, SC-003).

```json
{
  "extends": null,
  "columns": 12,
  "gutter": "1.5rem",
  "container": null,
  "breakpoints": [
    { "name": "xs", "minWidth": "0" },
    { "name": "sm", "minWidth": "576px", "container": "540px" },
    { "name": "md", "minWidth": "768px", "container": "720px" }
  ]
}
```

Rules enforced by the preset consistency test:

1. `default.json` exists and has no `extends`.
2. Every preset validates with zero warnings through the same validator used for site
   input (Lengths, column range, unique names).
3. `extends` names an existing preset; no cycles.
4. File name is the preset name (lowercase, `[a-z0-9-]`).
