# Early Childhood Resource Guide

A functional, low-fidelity wireframe in HTML, CSS, and vanilla JavaScript, presented as a **polished visual design concept** over a shared wireframe structure, content, navigation, and functionality.

The root `index.html` is a neutral **concept selector** that links to the concept.

## Design concept

- **COA 1 — Warm & Child-Centered** (`/independent/`): A distinct, warmer standalone identity (teal/coral/golden-yellow/sage palette, rounded cards, sleek modern Inter type) that stays professional and research-appropriate.

## Structure

```
index.html              Concept selector (root)
independent/            COA 1 pages (index, resources, resource, about)
css/
  base.css              Shared layout, components, responsive rules (theme-agnostic, CSS variables)
  independent.css       COA 1 theme (colors, fonts, borders, accents)
  selector.css          Neutral styling for the root selector page
assets/
  app.js                Shared homepage, listing, and detail UI
  model.js              Data/filter/URL-state logic
  styles.css            Original wireframe stylesheet (original root pages)
data/resources.json     11 faculty-submitted resources + taxonomy + optional featured flag
tests/model.test.mjs    Logic tests (run with Node 18+: `node tests/model.test.mjs`)
```

The original wireframe pages (`resources.html`, `resource.html`, `about.html`) remain at the root in their original styling and use the shared directory logic.

## Running locally

Serve the folder over HTTP (the app fetches `data/resources.json`):

```
python -m http.server 8000
```

Then open http://localhost:8000/ and open the concept. Compatible with GitHub Pages.

## Revised browsing flow

The concept homepage offers a welcome, search, collapsed **Advanced Search** with all five existing filter groups, **Browse All Resources**, and three compact featured cards. Search and browse use the same `resources.html` listing within the concept. An unfiltered visit starts with filters collapsed; links containing filters open them so the audience and other choices are visible. Active chips, Clear all, empty-result recovery, title sorting, browser Back/Forward, and details return links preserve the browsing flow. Audience remains an editable filter; this project has no separate audience-path navigation.

The concept uses a teal/warm palette, rounded cards, and Inter typography (loaded from Google Fonts, with a system-font fallback offline). No backend or dependencies were added.

### Updating resources

Edit `data/resources.json`; the concept uses this one file. Keep a unique stable `id`, title, summary, description, metadata arrays using keys from `taxonomy`, and the existing materials/sample fields. Resources are external: each entry in `materials` is a link (`url`, `isPlaceholder: false`) that opens in a new tab on the resource page. Preserve verified links and attribution (`provider` records the submitting PI). Entries came from the "Psych & HD resource list" form responses; the Serenade Parent-Child Home Toolkit (PI Lense) is pending the submitter's confirmation and is not yet listed. Google Drive files attached to the form were left out because they require a Google sign-in; Legacy Interventions for Grieving Classrooms (PI Boles) has no public link until its file is shared publicly. Add a new taxonomy key/label in its existing group when needed; filter options are generated automatically.

Resources available in a language other than English (Spanish-only or bilingual) can include a `translations.es` object with Spanish `title`, `summary`, `description`, `instructions`, and `materials` (link labels, in the same order as `materials`). The resource page then shows an English / Español toggle and remembers the reader's choice; category tags stay in English to match the filters. The current Spanish text was drafted for this prototype and should be reviewed by a fluent speaker before launch.

Set `"featured": true` on a resource to include it in Featured Resources. The homepage shows the first three featured entries in JSON order; **View all featured resources** opens `resources.html?featured=1`. Current selections are provisional, pending team/client approval. Omit the flag or set it to false to remove an entry.

**Recently Added** is omitted because no actual added dates exist (`lastReviewed` is null and is not an added date). To enable it later, supply verified `dateAdded` dates (ISO `YYYY-MM-DD`) and implement newest-first selection/sorting from that field; do not use file order or review dates as substitutes. **Most Popular** is omitted because the project has no usage data; it would require a defined popularity metric and real usage counts.

### Verification

Run `node tests/model.test.mjs` with Node 18+ for search, filter combinations, sorting, featured URL state, data validation, and safe material links. Node is only needed for tests, not hosting.

For a browser smoke test, run `python3 -m http.server 8000`, open `http://localhost:8000/`, and check the concept: submit a search, expand/collapse advanced filters, choose an audience/language, clear selections, try an unmatched query and reset, open a card and return, and use Browse All Resources. Check phone (375px), tablet (768px), and desktop widths with keyboard navigation.

To simulate a GitHub Pages repository prefix, serve the parent folder: `python3 -m http.server 8001 --directory ..` and open `http://localhost:8001/Early-Childhood-Resource-Guide/`. Page/asset links are relative; shared data is fetched relative to `assets/app.js` using `import.meta.url`, so the concept does not assume the domain root.
