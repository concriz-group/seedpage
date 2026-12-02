# Translating SeedPage

SeedPage speaks English, Spanish and Portuguese (Brazil). A new site can be made only in a
language SeedPage speaks, because its texts for visitors (the menu, search, buttons) come
from SeedPage. To add a language, translate SeedPage into it.

## In SeedPage (the easy way)

1. Start SeedPage (`npm start`) and open **Translate SeedPage**: the link "Don't see your
   language?" under the languages when creating a site, or the address `/translate` in the
   list of sites.
2. Pick **New language…** and type its code (`fr`, `de`, `it`, `ja`, `pt-PT`...), or pick a
   language SeedPage already speaks to review it.
3. Each row is one text: its key, the languages SeedPage already speaks, and a box for
   yours. What you type is saved on this computer as you go (in SeedPage home,
   `translations/<code>.json`), so you can stop and come back.
   - **Part** shows one part at a time. `site` is what visitors of a published site read:
     start there.
   - **Only missing** and **Only with problems** narrow the list.
   - Keep the words in braces as they are: `{name}`, `{count}`. A row whose braces differ
     from English is marked as a problem.
   - A text with plural forms has a row per form your language uses (`#one`, `#few`,
     `#other`). A form English does not have is optional: "other" is used without it.
   - The `keywords` rows are optional: words a site may use in its settings in your
     language, separated by commas.
4. When every row is done, **Use in this SeedPage** writes `locales/<code>.json` into your
   copy. Start SeedPage again: the new language is offered for sites and for the interface.
5. **Download file** gives the same file at any time.

## Sending it to the project

Send the file so everyone gets the language:

- Open a pull request adding `locales/<code>.json` to
  [concriz-group/seedpage](https://github.com/concriz-group/seedpage), or
- open an issue or discussion there with the file attached.

## By hand

Copy `locales/en.json` to `locales/<code>.json` and translate every value of `messages`
(keep the keys and the `{placeholders}`; a plural is an object of forms, `one` and
`other` at least) and, if you like, the `keywords`. `npm test` checks that the file has
every key with the same placeholders as English.
