import { facets, translationLanguages, validateData, readState, writeState, selectResources, safeMaterialURL } from './model.js';
const $ = selector => document.querySelector(selector);
function el(tag, text, className) { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; }
function link(text, href, className) { const a = el('a', text, className); a.href = href; return a; }
// One clickable category tag, shared by cards and the resource detail page.
// The category name (Topic, Age group, …) is kept in the tooltip and for
// screen readers; the colored dot (see data-facet in CSS) is a visual cue.
function tagLink(key, tag, taxonomy) {
  const label = taxonomy[key][tag];
  const a = link(label, `resources.html?${new URLSearchParams({ [key]: tag })}`, 'tag');
  a.dataset.facet = key; a.title = `${facets[key]}: ${label}`;
  a.setAttribute('aria-label', `Browse resources with ${facets[key].toLowerCase()}: ${label}`);
  return a;
}
function tagList(entries, taxonomy) {
  const list = el('ul', '', 'tags');
  for (const [key, tag] of entries) { const item = el('li'); item.append(tagLink(key, tag, taxonomy)); list.append(item); }
  return list;
}
function categoryLinks(resource, key, taxonomy) {
  const value = el('dd');
  const tags = (resource[key] || []).map(tag => [key, tag]);
  if (tags.length) value.append(tagList(tags, taxonomy)); else value.textContent = 'Not specified';
  return value;
}
const mobile = window.matchMedia('(max-width: 760px)');
const menu = $('#menu-toggle');
const nav = $('#navigation');
function closeMenu() { menu.setAttribute('aria-expanded', 'false'); nav.hidden = mobile.matches; }
function syncMenu() { menu.hidden = !mobile.matches; closeMenu(); }
syncMenu();
mobile.addEventListener('change', syncMenu);
menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.hidden = !open; });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && mobile.matches && !nav.hidden) { closeMenu(); menu.focus(); } });
const page = document.body.dataset.page;
async function load() {
  const status = $('#data-state');
  status.replaceChildren(el('p', 'Loading resources…'));
  try {
    const response = await fetch(new URL('../data/resources.json', import.meta.url));
    if (!response.ok) throw new Error('Unable to fetch data');
    const data = validateData(await response.json());
    if (page === 'index') home(data); else if (page === 'resources') directory(data); else detail(data);
    status.replaceChildren();
  } catch {
    status.replaceChildren(el('h2', 'Resources could not be loaded'), el('p', 'Check your connection and try again. For a local preview, serve this folder over HTTP. If the problem continues, check data/resources.json for valid resource data.'));
    const retry = el('button', 'Retry loading resources'); retry.type = 'button'; retry.addEventListener('click', load); status.append(retry);
  }
}
function directory({ resources, taxonomy }) {
  let state = readState(location.search, taxonomy);
  const filters = $('#filters'); filters.replaceChildren();
  buildFilters(filters, taxonomy, () => {
    for (const key of Object.keys(facets)) state[key] = [...filters.querySelectorAll(`input[name="${key}"]:checked`)].map(input => input.value);
    update();
  });
  $('#filter-panel').open = Object.keys(facets).some(key => state[key].length);
  function update(push = true) {
    const query = writeState(state);
    if (push && query !== location.search.slice(1)) history.pushState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
    $('#query').value = state.q; $('#sort').value = state.sort;
    for (const box of filters.querySelectorAll('input')) box.checked = state[box.name].includes(box.value);
    const selected = selectResources(resources, state, taxonomy);
    $('#result-count').textContent = `${selected.length} of ${resources.length} resources`;
    const chips = $('#chips'); chips.replaceChildren();
    function chip(text, remove) {
      const button = el('button', `Remove ${text} ×`); button.type = 'button';
      button.addEventListener('click', () => { const index = [...chips.children].indexOf(button); remove(); update(); (chips.children[index] || chips.lastElementChild || $('#clear-all')).focus(); }); chips.append(button);
    }
    if (state.featured) chip('featured resources', () => { state.featured = false; });
    if (state.q) chip(`search: ${state.q}`, () => { state.q = ''; });
    for (const [key, label] of Object.entries(facets)) for (const value of state[key]) chip(`${label}: ${taxonomy[key][value]}`, () => { state[key] = state[key].filter(v => v !== value); });
    const results = $('#results'); results.replaceChildren();
    if (!selected.length) {
      const empty = el('div', '', 'panel'); empty.append(el('h2', 'No resources match'), el('p', 'Try a broader search, remove a filter, or clear all selections.'));
      const clear = el('button', 'Clear search and filters'); clear.type = 'button'; clear.addEventListener('click', () => { reset(); $('#query').focus(); }); empty.append(clear); results.append(empty);
    }
    for (const r of selected) results.append(resourceCard(r, taxonomy, query, 'h2'));
  }
  function reset() { state = readState('', taxonomy); update(); }
  $('#search-form').addEventListener('submit', event => { event.preventDefault(); state.q = $('#query').value.trim(); update(); });
  $('#sort').addEventListener('change', event => { state.sort = event.target.value; update(); });
  $('#clear-all').addEventListener('click', reset);
  window.addEventListener('popstate', () => { state = readState(location.search, taxonomy); update(false); });
  update(false); $('#directory').hidden = false;
}
function detail({ resources, taxonomy }) {
  const params = new URLSearchParams(location.search);
  const backQuery = writeState(readState(params.get('return') || '', taxonomy));
  $('#back-link').href = 'resources.html' + (backQuery ? '?' + backQuery : '');
  const target = $('#resource-detail'); target.replaceChildren(); target.hidden = false;
  const resource = resources.find(r => r.id === params.get('id'));
  if (!resource) { target.append(el('h1', 'Resource not found'), el('p', 'This link has a missing or unknown resource ID. Browse the directory to choose a resource.'), link('Browse resources', 'resources.html', 'button')); return; }
  // Text that changes with the language toggle. Category tags stay in English
  // because they match the site's filters.
  const text = {}; const translated = [];
  const tr = (node, key) => { text[key] = node; translated.push(node); return node; };
  target.append(tr(el('h1'), 'title'));
  const languages = Object.keys(resource.translations || {});
  if (languages.length) target.append(languageToggle(['en', ...languages], lang => setLanguage(lang)));
  if (resource.isSample) target.append(el('p', 'Demonstration resource — not a verified resource. Sample materials are unavailable.', 'notice'));
  target.append(tr(el('p'), 'summary'), tr(el('p'), 'description'));
  const metadata = el('dl', '', 'attributes');
  for (const [key, title] of Object.entries(facets)) { const term = el('dt', title); term.dataset.facet = key; metadata.append(term, categoryLinks(resource, key, taxonomy)); }
  metadata.append(el('dt', 'Provider / attribution'), el('dd', resource.provider || 'Not specified'));
  if (resource.lastReviewed) metadata.append(el('dt', 'Last reviewed'), el('dd', resource.lastReviewed));
  target.append(metadata, tr(el('h2'), 'howTo'), tr(el('p'), 'instructions'), tr(el('h2'), 'materials'));
  const materials = el('ul'); const materialLabels = []; const newTabNotes = [];
  for (const material of resource.materials || []) {
    const item = el('li'); const url = safeMaterialURL(material.url);
    if (resource.isSample || material.isPlaceholder || !url) item.textContent = `${material.label} — ${resource.isSample || material.isPlaceholder ? 'Sample material — unavailable in this prototype' : 'Material unavailable'}`;
    else {
      // Materials live on other websites, so open them in a new tab and say so.
      const external = link('', url, 'external-link');
      const label = el('span'); materialLabels.push(label); translated.push(label); external.append(label);
      if (/^https?:\/\//i.test(url)) {
        external.target = '_blank'; external.rel = 'noopener noreferrer';
        const icon = el('span', ' ↗', 'external-icon'); icon.setAttribute('aria-hidden', 'true');
        const note = el('span', '', 'visually-hidden'); newTabNotes.push(note); translated.push(note);
        external.append(icon, note);
      }
      item.append(external);
    }
    materials.append(item);
  }
  if (!materials.children.length) target.append(tr(el('p'), 'noLink')); else target.append(materials);

  function setLanguage(lang) {
    const t = lang === 'en' ? {} : resource.translations[lang]; const ui = uiText[lang];
    text.title.textContent = t.title || resource.title;
    text.summary.textContent = t.summary || resource.summary;
    text.description.textContent = t.description || resource.description;
    text.instructions.textContent = t.instructions || resource.instructions || 'Instructions not specified.';
    text.howTo.textContent = ui.howTo; text.materials.textContent = ui.materials;
    if (text.noLink) text.noLink.textContent = ui.noLink;
    materialLabels.forEach((label, i) => { label.textContent = (t.materials && t.materials[i]) || resource.materials[i].label; });
    newTabNotes.forEach(note => { note.textContent = ui.newTab; });
    for (const node of translated) if (lang === 'en') node.removeAttribute('lang'); else node.lang = lang;
    document.title = `${text.title.textContent} | Early Childhood Resource Guide`;
  }
  const saved = savedLanguage();
  setLanguage(languages.includes(saved) ? saved : 'en');
  if (languages.includes(saved)) target.querySelectorAll('.lang-toggle button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === saved)));
}
if (page === 'resources' || page === 'resource' || (page === 'index' && $('#data-state'))) load();

// ---- Resource page language toggle -----------------------------------------
const uiText = {
  en: { howTo: 'How to use this resource', materials: 'Materials', noLink: 'No public link is available yet.', newTab: ' (opens in a new tab)' },
  es: { howTo: 'Cómo usar este recurso', materials: 'Materiales', noLink: 'Todavía no hay un enlace público disponible.', newTab: ' (se abre en una pestaña nueva)' },
};
const LANG_KEY = 'ecrg-resource-language';
function savedLanguage() { try { return localStorage.getItem(LANG_KEY); } catch { return null; } }
function languageToggle(langs, onChange) {
  const group = el('div', '', 'lang-toggle'); group.setAttribute('role', 'group'); group.setAttribute('aria-label', 'Language / Idioma');
  group.append(el('span', 'Read in / Leer en:', 'lang-toggle-label'));
  for (const lang of langs) {
    const button = el('button', translationLanguages[lang]); button.type = 'button'; button.lang = lang; button.dataset.lang = lang;
    button.setAttribute('aria-pressed', String(lang === 'en'));
    button.addEventListener('click', () => {
      group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      try { localStorage.setItem(LANG_KEY, lang); } catch {}
      onChange(lang);
    });
    group.append(button);
  }
  return group;
}

// One set of filters and cards serves both concepts and both browsing entry points.
function buildFilters(target, taxonomy, onChange) {
  for (const [key, label] of Object.entries(facets)) {
    const group = el('fieldset'); group.dataset.facet = key; group.append(el('legend', label));
    for (const [value, title] of Object.entries(taxonomy[key])) {
      const row = el('label', '', 'check-label'); const box = el('input');
      box.type = 'checkbox'; box.name = key; box.value = value;
      if (onChange) box.addEventListener('change', onChange);
      row.append(box, document.createTextNode(title)); group.append(row);
    }
    target.append(group);
  }
}
// Cards show every category as one compact row of tags, without headings.
function cardTags(resource, taxonomy) {
  const list = tagList(Object.keys(facets).flatMap(key => (resource[key] || []).map(tag => [key, tag])), taxonomy);
  list.setAttribute('aria-label', 'Categories');
  return list;
}
function resourceCard(r, taxonomy, query = '', heading = 'h3') {
  const card = el('article', '', 'card');
  card.append(el('span', r.isSample ? 'Demonstration resource' : 'Resource', 'sample'), el(heading, r.title), el('p', r.summary));
  card.append(cardTags(r, taxonomy));
  const params = new URLSearchParams({ id: r.id }); if (query) params.set('return', query);
  const view = link('View resource', `resource.html?${params}`, 'button');
  view.setAttribute('aria-label', `View resource: ${r.title}`); card.append(view);
  return card;
}
function home({ resources, taxonomy }) {
  const filters = $('#home-filters'); filters.replaceChildren(); buildFilters(filters, taxonomy);
  const featured = resources.filter(r => r.featured === true);
  $('#featured-resources').replaceChildren(...featured.slice(0, 3).map(r => resourceCard(r, taxonomy, 'featured=1')));
  $('#featured-section').hidden = !featured.length;
}

// ---- Light / dark theme toggle --------------------------------------------
// The theme is applied to <html data-theme="..."> as early as possible by the
// inline head script (to avoid a flash). Here we keep the toggle buttons in
// sync and persist the user's choice. Values: "light", "dark". No stored value
// means "follow the OS" (handled by prefers-color-scheme in CSS).
(function themeToggle() {
  const STORAGE_KEY = 'ecrg-theme';
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

  function stored() {
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
  }
  function effectiveTheme() {
    const saved = stored();
    if (saved === 'light' || saved === 'dark') return saved;
    return prefersDark.matches ? 'dark' : 'light';
  }
  function apply(theme) {
    // theme is 'light' or 'dark'; persist and reflect on <html>.
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* ignore */ }
    syncButtons(theme);
  }
  function syncButtons(theme) {
    const isDark = theme === 'dark';
    for (const button of document.querySelectorAll('.theme-toggle')) {
      button.setAttribute('aria-pressed', String(isDark));
      const icon = button.querySelector('.theme-toggle-icon');
      const text = button.querySelector('.theme-toggle-text');
      if (icon) icon.textContent = isDark ? '☀️' : '🌙';
      if (text) text.textContent = isDark ? 'Light' : 'Dark';
      button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      button.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    }
  }

  // Reflect the current effective theme on the buttons at load.
  syncButtons(effectiveTheme());

  for (const button of document.querySelectorAll('.theme-toggle')) {
    button.addEventListener('click', () => {
      apply(effectiveTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  // If the user has not made an explicit choice, follow OS changes live.
  prefersDark.addEventListener('change', () => {
    if (stored() !== 'light' && stored() !== 'dark') syncButtons(effectiveTheme());
  });
})();
