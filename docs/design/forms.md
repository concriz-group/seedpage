# Forms

Status: proposal (2026-10-13), asked by the owner; to be built after the starter sites.
Today the catalog has no form component (`docs/design/components.md` §2: "later, needs a
backend").

## 1. What editors get

A family of components, as AEM Forms or the EDS form block:

| Component | What it is |
|---|---|
| `form` | the container: where answers go, submit text, success and error messages |
| `form-fieldset` | groups fields under a legend; also one step of a multi-step form |
| `form-text`, `form-email`, `form-phone`, `form-url` | one-line inputs |
| `form-textarea` | long text |
| `form-number`, `form-money` | numbers, with min, max and step; money with currency and locale formatting |
| `form-date`, `form-time` | the browser's own date and time pickers, with min and max |
| `form-select` | dropdown |
| `form-multiselect`, `form-checkboxes` | several choices |
| `form-radio` | one choice |
| `form-checkbox` | yes/no, for example terms or consent (LGPD/GDPR) |
| `form-file` | upload, only with a backend that stores files |
| `form-hidden` | a fixed value (campaign, page) |
| `form-steps` | splits a form into steps with a progress bar |
| `form-submit` | the button |

Every field has a label, a name, required, a placeholder and help text, plus what its type
needs (options, min, max, pattern from a safe list). Fields are ordinary components:
folders with `component.json` and Liquid (feature 020), so sites can restyle or extend them.

## 2. Writing a form

Two ways, the same result:

1. **In the Doc**, one table per field inside a `form` section. This suits short forms.
2. **In a Sheet** in `content/forms/` (as EDS does), one row per field:

   ```
   name  | type   | label        | required | options
   name  | text   | Your name    | yes      |
   date  | date   | Arrival      | yes      |
   party | number | People       |          | min 1, max 12
   ```

   The Doc only has `form | source | booking`. This suits long forms and people who think
   in spreadsheets.

## 3. Where answers go (the open decision)

A static site cannot receive a POST itself. Options:

| Option | Cost | Notes |
|---|---|---|
| **Google Sheet through Apps Script** (recommended for the basic edition) | free | an Apps Script web app in the owner's account appends rows to a Sheet in the site folder. Drive stays the only store; the wizard can set it up. |
| Form services (Formspree, Getform, Basin) | free tier, then paid | an `action` address; nothing to run |
| Cloudflare Pages Function or Worker | free tier | writes to the Sheet with a service account, sends e-mail |
| SeedPage service (SaaS) | ours | for the premium tier: e-mail notifications, workflows |

Each option is an integration (`docs/design/metadata.md` §4): the `form-action` and
`connect-src` origins it needs are added to the CSP (feature 021) automatically.

## 4. Safety and quality

- The form works without JavaScript, as a plain POST. The script adds validation
  messages, input masks (money, phone), steps and sending without leaving the page.
- Spam: a honeypot field always; Cloudflare Turnstile or hCaptcha as an integration. The
  secret key never lives in Drive.
- Consent: a `form-checkbox` with the privacy page link, and only the fields the form
  declares are sent.
- Accessible by default: labels tied to inputs, errors announced, keyboard order.

## 5. Steps

1. Field components and `form`, posting to a form service (no backend of ours).
2. Sheet-defined forms (`form | source`).
3. Google Sheet backend through Apps Script, set up by the wizard.
4. Steps with a progress bar, masks, file upload.
