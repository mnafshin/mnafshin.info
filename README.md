# mnafshin.info

Personal hub and blogs for [Afshin Amini](https://github.com/mnafshin): SpringUniverse, Termsplained, SecurityPlained, and later Database, KubePlained, System Design, and AI sections. Built with [Astro](https://astro.build) and deployed to GitHub Pages.

The site is live at **https://mnafshin.info**.

## Local development

```sh
npm install
npm run dev
```

`npm run build` type-checks and writes the static site to `dist/`. `npm run preview` serves that build.

## How to add a post

For now, posts live in this repo:

- SpringUniverse: `src/content/spring/`
- Termsplained: `src/content/terms/`
- SecurityPlained (hidden from the nav until a post is published): `src/content/security/`
- Database (hidden until a post is published): `src/content/db/`
- KubePlained (hidden until a post is published): `src/content/k8s/`
- System Design (hidden until a post is published): `src/content/system-design/`
- DevTools (Neovim as a Java IDE, in the nav): `src/content/devtools/`
- AI (hidden from the nav until a post is published): `src/content/ai/`

Create a Markdown file, for example `src/content/spring/my-post.md`:

```md
---
title: My post
description: One or two sentences for listings, RSS, and search.
pubDate: 2026-11-20
draft: true
---

Write the article here.
```

The filename without the extension becomes the URL slug: `/spring/my-post/`. Optional fields are `updatedDate` and `tags`.

While `draft` is `true`, the post is omitted from listings, RSS, the sitemap, and page routes. After review and approval, set `draft` to `false` and push to `main`. The site rebuilds automatically.

Each section already has a `welcome.md` placeholder marked as a draft. Do not publish those placeholders. Blog posts will appear in each section once a real article is published.

## SpringUniverse: concept articles and weekly reviews

`/spring/` lists two things:

1. **Concept articles** (`src/content/spring/`), in learning order. Each article teaches one concept on its own. The related long videos from the SpringUniverse channel sit below the text (privacy-friendly `youtube-nocookie` embeds, lazy-loaded), followed by the companion code and related Shorts. The learning order is the `CONCEPT_ORDER` list in `src/lib/spring.ts`; an article that is not in that list appears after the others, newest first.
2. **Weekly reviews** (`src/content/videos/`, `series: weekly`), newest first. Each has its own page with the embed and the script, for example `/spring/w45-this-week-in-java-and-spring/`.

Long tutorials no longer have a page of their own. Their old URLs (`/spring/t0-1-…/` to `/spring/t6-3-…/`) redirect to the article that covers them; the table is `TUTORIAL_REDIRECTS` in `astro.config.mjs`. GitHub Pages is static hosting, so Astro writes each redirect as a small HTML page with an instant meta refresh and a canonical link to the new URL.

Concept article front matter:

```md
---
title: 'REST APIs with Spring Boot 4: CRUD, Useful Errors and API Versioning'
description: One or two sentences for listings, RSS, and search.
pubDate: '2026-11-06T12:00:01Z'   # earliest public related video
section: spring
topic: rest-apis
relatedVideos:
  - id: T6.1
    title: The public YouTube title
    youtubeId: ...........
    pubDate: '2026-11-06T12:00:01Z'
  - id: T6.3
    title: A video that is not public yet
    youtubeId: ...........
    draft: true        # hidden until both flags are removed
    published: false
relatedShorts:
  - title: A related Short that is already public
    youtubeId: ...........
codeUrl: https://github.com/mnafshin/springuniverse-code/tree/main/module-06-products
draft: false
---
```

Use `codeUrls` instead of `codeUrl` when there is more than one companion folder. A related video with `draft: true` or `published: false` is not shown anywhere (no embed, no link, not in the home page's latest videos); remove those flags once the video is public on YouTube. Empty sections (no videos, no code, no Shorts) are omitted.

Weekly review front matter:

```md
---
title: The public YouTube title
description: A short summary for listings, RSS, and search.
youtubeId: ...........
pubDate: 2026-11-09T07:27:21Z
series: weekly
seriesLabel: W45
order: 1010
shorts:
  - title: A related Short that is already public
    youtubeId: ...........
---
```

Keep `draft: true` for a weekly that is still private or scheduled. The filename without the extension is the slug for both kinds of page. The concept articles and the weekly review pages are included in the sitemap and in both the site RSS feed and `/spring/rss.xml`; the old tutorial URLs are not.

## Search, topic map and page extras

- **Search.** `npm run build` runs `astro check`, `astro build` and then [Pagefind](https://pagefind.app), which writes a static search index to `dist/pagefind/`. The GitHub Pages workflow runs the same build script, so the index is deployed with the site. The header has a Search button (also <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> or <kbd>/</kbd>) and there is a `/search/?q=…` page. Matches are highlighted in the results and on the page you open. Only pages with `data-pagefind-body` are indexed: published concept articles and weekly reviews. Drafts have no page, hidden related videos (`draft: true` / `published: false`) are never rendered, and the redirect pages are skipped. Search does not work under `npm run dev`; use `npm run build && npm run preview`.
- **Curriculum indexes.** Each section lists articles in the channel's learning order, grouped by chapter where the curriculum has chapters. Topics that do not yet have a published article appear greyed out and are not links. `/spring/` keeps its published articles as they are (those tutorials were combined or split) and lists later tutorials from the curriculum as upcoming. `/db/` lists the 22-topic, four-season curriculum in learning order.
- **Topic map.** `/spring/` and `/terms/` show a heatmap of the key terms the concept articles use (Spring annotations in inline code, terms in bold), against the articles in learning order. It is computed from the article text at build time (`src/lib/topics.ts`); there is nothing to maintain by hand. Empty sections omit the map.
- **Learning path.** Concept articles show breadcrumbs and previous/next links in the section's published-article order (for example `CONCEPT_ORDER` in `src/lib/spring.ts` or `TERMS_CONCEPT_ORDER` in `src/lib/terms.ts`). Weekly reviews get breadcrumbs but stay out of the previous/next chain.
- **On this page and code copy.** Articles with four or more sections get a table of contents from their headings; every code block gets a Copy button. On narrow screens the inline contents hide once JavaScript is available, and a small “On this page” button opens them as a bottom sheet (it highlights the current section and closes on a choice, Escape, or the backdrop). The desktop contents stay at the top of the article.
- **Callout boxes.** In article Markdown you can use GitHub-style alert blockquotes. They become labelled, theme-aware asides (the meaning is in the label, not only the colour):

  ```md
  > [!NOTE]
  > A short note.

  > [!TIP]
  > A helpful tip.

  > [!IMPORTANT]
  > Something the reader should not skip.

  > [!WARNING]
  > A warning. `[!CAUTION]` is an alias of Warning.

  > [!MISTAKE]
  > A common mistake. `[!COMMON MISTAKE]` also works.
  ```

  An optional title can follow the tag on the same line, for example `> [!TIP] Remember the letter`.
- **Diagrams.** A ` ```mermaid ` fence is rendered in the browser with Mermaid, using the current light or dark theme. Article images and diagrams open in a full-screen view on click or tap (Escape or Close returns focus). No Mermaid script is fetched on pages without a diagram.

- **Social previews.** Each public page has its own Open Graph image, generated at build time under `/og/…png` (`src/pages/og/[...key].png.ts`), plus Twitter card tags and JSON-LD (`BlogPosting`, `BreadcrumbList`).
- **Comments.** Published concept articles and weekly reviews end with a Comments section powered by [giscus](https://giscus.app): each page maps (by pathname) to a thread in this repo's GitHub Discussions, in the **General** category. Readers sign in with GitHub to comment. The [giscus GitHub App](https://github.com/apps/giscus) must be installed on this repo for the widget to load. Settings live in `src/lib/giscus.ts`; the widget follows the site's light/dark theme. A 👍 link near the top of those articles jumps to the existing giscus reactions (no separate like system).
- **View counts.** [GoatCounter](https://www.goatcounter.com) (`src/lib/goatcounter.ts`, default site code `mnafshin`) is loaded on every page. Articles show an "N views" line fetched from GoatCounter's public counter endpoint; if the account is missing or the request fails, the line stays hidden. In the GoatCounter dashboard, enable **Allow adding visitor counts on your website**.
- **Bookmarks.** Each article has a bookmark button stored in the reader's `localStorage`. The header links to `/saved/`, which lists those bookmarks. They do not sync across devices, and the page is kept out of the sitemap and search engines.
- **Reading progress.** Each article also stores scroll position and a last-visited time in `localStorage` (`src/scripts/progress.ts`). On return, a dismissible “Continue where you left off” prompt can restore the place (it does not auto-jump, and it stays hidden if the reader is still near the top or the URL has a hash). Reaching about 90% of the article, or the Recap heading, marks it as read; the actions bar has a Read toggle to mark unread. Section indexes show a ✓ on read articles, a small bar on started ones, and an “x of N read” line when any progress exists. `/saved/` can also list in-progress articles under Continue reading. The homepage can show a **Continue learning** pair (the last unfinished article and the next one in its learning path) when that data exists. Article pages also have a thin top reading bar (it respects reduced motion and follows the theme).
- **Learning map.** Each section index has a compact map of curriculum topics in learning order, with published vs coming soon decided at build time, and read or started state filled in from `localStorage`. The detailed article list stays below it.
- **Term tooltips.** On articles outside `/terms`, the first mention of a published Termsplained term (not in code, headings or links) gets a keyboard- and touch-friendly popover with the term article's one-line description and a link. Matching is done at build time.
- **Check yourself.** Every published article and weekly review (including Spring weekly videos and the AI section, when it has posts) ends with two or three multiple-choice questions in `src/data/check-questions.ts`. Feedback is instant. Answering all of them marks the article as read in this browser. `npm run build` runs `scripts/check-quizzes.mjs`, which fails the build and names the markdown file if a published page is missing questions. See `CONTRIBUTING.md` for the format channel bots should add with each article.
- **Related articles.** Each article can show two to four related pages from this section and others. They are chosen at build time from a manual `related` frontmatter list, or otherwise from shared tags, the same topic, and title/description overlap. The block is hidden when nothing is relevant enough.
- **Was this helpful?** Articles end with a Yes/No prompt. One vote per article is stored in `localStorage` and sent as a GoatCounter event (`helpful-yes/<slug>` or `helpful-no/<slug>`). A thank-you message replaces the buttons after voting.
- **Last updated and suggest an edit.** A "Last updated" date appears in the byline only when it differs from the publish date by at least a calendar day (Europe/Berlin). It uses frontmatter `updatedDate` when set, otherwise the last git commit of the source file (the deploy workflow fetches full history). "Suggest an edit" links to the markdown file on GitHub when that file lives in this repo. Content is not yet pulled from channel repos, so there is no fallback edit link for those.
- **Glossary.** Each section has an A–Z glossary at `/<section>/glossary/`. Termsplained is built from published concept articles; other sections use curated terms in `src/data/glossaries.ts`, kept only when the linked article is published. `/glossary/` is a hub that lists every section glossary. Each section index and the footer link here. See `CONTRIBUTING.md` for how to add terms.

- **Section colours and icons.** Each section has its own accent colour (WCAG AA in light and dark) and a small inline SVG icon, used on section headers, the learning map, article cards, breadcrumbs and the footer.
- **Article cards.** Section indexes and the homepage post list show each published article as a card: a YouTube or Open Graph thumbnail (or a section-coloured fallback), the title, a short description, reading time, and the existing read/started state. Images are lazy-loaded with width and height. Curriculum order is unchanged.
- **Click-to-play videos.** Related videos start as a thumbnail and play button. The youtube-nocookie player loads when you click or press the button. A noscript link remains for readers without JavaScript.
- **Footer.** The footer has a short intro, links to each learning path (coming-soon sections are marked), Saved, Search, RSS (site-wide and per section), a Keyboard shortcuts control that opens the existing <kbd>?</kbd> dialog, and the GitHub, LinkedIn and YouTube profiles already used on the site.
- **404 page.** Unknown URLs (GitHub Pages `404.html`) show a short explanation, a Pagefind search box, learning-path cards with published-article counts, Continue learning when this browser has progress, and a link home. If the path looks like a typo or a moved slug, a “Did you mean” suggestion is offered from a build-time list of published pages. The page is noindexed.
- **Keyboard shortcuts.** <kbd>/</kbd> and <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> still open search. On a concept article, <kbd>J</kbd> or <kbd>→</kbd> goes to the next item in the learning path, and <kbd>K</kbd> or <kbd>←</kbd> to the previous one. <kbd>?</kbd> shows a short help dialog. Shortcuts are ignored while typing or when a modifier key is held.

## Content from channel repos (later)


The long-term plan is for the canonical markdown to live in the channel repos and to be pulled in at build time. The deploy workflow in `.github/workflows/deploy.yml` has a commented checkout example for that. Until those checkouts are enabled, this repo’s `src/content/` folders are the source.

## Custom domain (already cut over)

The site URL is controlled by one flag in `astro.config.mjs`:

```js
const CUSTOM_DOMAIN = false;
```

This flag is already `true`: `site` is `https://mnafshin.info` and `base` is `/`. The notes below are the cutover record, kept for reference:


1. **Hashnode.** In the Hashnode dashboard, remove `mnafshin.info` as the custom domain *around the same time* as the DNS change. Today `https://springuniverse.hashnode.dev` redirects to `https://mnafshin.info`. After the domain is detached, the 14 existing posts should be reachable again on the Hashnode host (this was not logged-in-verified). Those posts are not being migrated to this site; they can be rewritten later with companion videos. Do not delete the Hashnode publication until you have decided what should happen to those URLs. Removing the custom domain may be hard to undo if custom domains are now a Pro feature.
2. **Add `public/CNAME`** in this repo, with a single line: `mnafshin.info`. Do not add this file before the cutover; it would move the GitHub Pages site off the github.io preview.
3. **GitHub Pages custom domain.** In the repository Settings → Pages, set the custom domain to `mnafshin.info`. Optionally verify the domain on the GitHub account first, which GitHub recommends to prevent takeover. Then enable **Enforce HTTPS** after GitHub has issued the certificate (this can take a little while once DNS checks pass). GitHub will redirect `www` to the apex if the apex is the configured domain.
4. **IONOS DNS.** Change only the apex and `www`. Leave nameservers, MX, SPF, the Google site-verification TXT, and `files.mnafshin.info` (Nextcloud, A record `82.165.40.230`) untouched.

   | Name | Type | Current (Hashnode / Vercel) | Change to |
   | --- | --- | --- | --- |
   | `@` (`mnafshin.info`) | A | `76.76.21.21` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
   | `@` | AAAA | none | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
   | `www` | A | `76.76.21.21` | remove |
   | `www` | CNAME | none | `mnafshin.github.io` |
   | `files` | A | `82.165.40.230` | do not change |

5. After cutover, submit `https://mnafshin.info/sitemap-index.xml` in Google Search Console (the domain is already verified with a TXT record). While the site is on github.io, `robots.txt` disallows crawlers and pages send `noindex`.

Do not change DNS or the Hashnode custom domain until the Astro site has been reviewed on github.io.
