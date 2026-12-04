# Brand

Decided 2026-11-25.

## Name

The product is called **SeedPage** (domain `seedpage.uk`). It is for anyone who wants a
website without paying for hosting, simpler than WordPress: a Google Drive folder or a Git
repository is enough, a domain is optional. The name says that: a page grows from a seed,
small at first, and needs no server to live.

It is written SeedPage, with both capitals, so the two words read at a glance (as in
WordPress, the product it is measured against). Rejected: Seedpage, one capital, which
hides the second word.

Where the interface used to say "the CMS", it says "SeedPage" (`author.product` and the
texts that named the product). The technical names followed (2026-11-25):

- the service's own paths are under `/seedpage/` (they were under `/.cms/`). A dot kept
  them apart from every page address; now the author interface refuses a page named
  `seedpage` at a site's root instead. Old `/.cms/` addresses still open the author
  interface;
- the launchers are `start.sh`, `start.command` (macOS opens only a `.command` in Terminal
  on a double-click) and `start.bat`, and the settings file beside them is `seedpage.env`;
- settings are `SEEDPAGE_*` (`SEEDPAGE_HOME`, …), the default home `~/.seedpage`
  (`%USERPROFILE%\.seedpage` where there is no `HOME`, as in the cmd.exe `start.bat` runs in;
  decided 2026-12-04). Before that, such a computer made its home in a `.seedpage` folder
  beside SeedPage, with its sites' paths relative to it: SeedPage moves that folder to the
  new home once and makes those paths absolute (`home-move.js`). Rejected: keeping the home
  beside SeedPage (it went with that copy of SeedPage: another copy started without its sites
  and sign-ins), and merging into a home already in the person's folder (it
  could overwrite a sign-in; that folder is left as it is and SeedPage says so). The
  `CMS_*` names and `cms.env` are still read, so an installation from before keeps its
  sign-in and sites;
- the MCP server, the npm package and the author of the service's commits are `seedpage`
  / SeedPage;
- the GitHub repository is `seedpage` (it was `google-drive-cms`; GitHub sends the old
  address to the new one);
- `npm start` starts SeedPage on the computer (it was `npm run cms`); the cloud build
  service is `npm run serve`, and Cloud Run is told so (`GOOGLE_ENTRYPOINT`);
- a Git site's merge conflicts are kept in `.git/seedpage-conflicts.json`, where they
  never reach GitHub and need no `.gitignore` line (they were in `.cms/conflicts.json`,
  still read when a copy from before has one).

Alternatives rejected:

- Concriz: too close to Concrete CMS, another CMS.
- Print-shop words (Stet, Platen, Galley, Aldus, Prelo): taken by software or too obscure.
- Edgeleafy: free everywhere, but "leafy" recalls the cannabis brand Leafly.
- Ledgepress: "on the ledge" has a bad sense in English, and "-press" reads as one more
  static site generator.
- Draftlake: "lake" reads as a data platform, "draft" as unfinished.
- Paperboat, Kite, Freehold: real words already used by other products.

## Logo

Decided 2026-12-02: **two seeds forming an S**. Two long seeds, one pointing each way,
turned 25 degrees, read as the S of SeedPage. One colour, near-black graphite (`#1c1a17`):
seeds are expected to be green, and a single dark colour stays recognisable at 16 px and
on any background. Rejected on the way: a page with a folded corner (the old mark, a
shape thousands of apps use), a Victoria amazonica leaf (too much story for a mark), the
seeds close together or tilted the other way (that reads as a Z).

- `author/logo.svg`: the seeds in light on a graphite rounded square. The mark in the top
  bar of every author screen and their icon in the browser tab.
- The bare mark (graphite on transparent, `viewBox="9 9 82 82"`) is for light
  backgrounds; on a dark one it is drawn in the light colour.
- A site's theme keeps its own palette: the seedpage.uk site shows the square beside the
  name (`site-logo` variant `with-name`) and as its `favicon.png`.

The interface keeps its blue accent.
