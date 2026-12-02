# Feature 078: llms.txt

Asked by the owner on 2026-12-02 (`docs/next-session.md`, open work: `llms.txt` and GEO).
AI answer engines (ChatGPT search, Perplexity, Google AI Overviews, Claude) read a site
better from a short map written for them: `/llms.txt` (llmstxt.org).

## Requirements

- FR-001 A published site with an address (`domain`) gets `/llms.txt`: `# <site name>`,
  a `> ` summary (the main home page's description), then a list of its pages as
  `- [title](absolute address): description`.
- FR-002 The pages are those of the sitemap (no `noindex`, no not-found page, no item
  published elsewhere), in address order. On a site in several languages each language
  is a `## <language name>` section, the main language first.
- FR-003 Titles and descriptions are kept to one line; brackets in a title do not break
  the link.
- FR-004 Previews (closed to search engines) and sites without an address get none.

## Already true (checked, nothing to build)

- robots.txt allows every crawler, the AI ones (GPTBot, OAI-SearchBot, PerplexityBot,
  ClaudeBot, Google-Extended) included.
- Pages carry descriptions, canonical addresses, hreflang, dates in the sitemap and
  JSON-LD (WebSite, Organization, BreadcrumbList).

## Later

- A site setting to leave `llms.txt` out, and `llms-full.txt` with the pages' text.
- Answer-shaped text on seedpage.uk's docs (a question as heading, the answer first).
