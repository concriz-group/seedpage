# Contract: derived components in a theme manifest

```json
{
  "components": {
    "article-teaser": { "extends": "teaser", "variants": ["featured"], "defaults": { "action": "Read more" } }
  },
  "styles": [{ "id": "article-teaser", "src": "css/article-teaser.css", "blocks": ["article-teaser"] }]
}
```

- `extends` must be a core component. A derived component cannot extend another derived
  one.
- The name must not be a core component name. `[a-z0-9-]`.
- `defaults` keys must be in the base component's `defaults` list. `teaser` accepts
  `action` (the label used when the primary link has no text of its own).
- The rendered root gets the derived name as an extra class.
- A child theme's declaration replaces the parent's with the same name.
