// Drawer view: search and filter logic (pure, tested) and the small DOM wiring.
import MiniSearch from 'minisearch';

/** One repository as inlined into the page (short keys keep the JSON small). */
export interface Item {
  i: string;       // slug
  n: string;       // display name
  r: string;       // repository name
  d: string;       // description
  l: string;       // language, '' when none
  c: string;       // category title
  g: string;       // category id
  a: 0 | 1;        // has release
  w: 0 | 1;        // has website
  t: number;       // pushedAt, ms since epoch
  // Used by the phone sheet only (see sheet.ts); all optional.
  s?: number;      // stars
  u?: string;      // repository address
  rl?: string;     // latest release address
  rt?: string;     // latest release tag
  h?: string;      // website
  k?: string;      // clone command
}

export interface State { q: string; cat: string; rel: boolean; web: boolean; recent: boolean; lang: string }

export const DAY_MS = 86_400_000;
export const RECENT_DAYS = 30;

export const emptyState = (): State => ({ q: '', cat: 'all', rel: false, web: false, recent: false, lang: '' });

/** Read a saved state back; anything unexpected falls back to the empty value for that field. */
export function parseState(raw: string | null | undefined): State | null {
  if (!raw) return null;
  let o: any;
  try { o = JSON.parse(raw); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  const d = emptyState();
  return {
    q: typeof o.q === 'string' ? o.q.slice(0, 200) : d.q,
    cat: typeof o.cat === 'string' ? o.cat : d.cat,
    rel: o.rel === true, web: o.web === true, recent: o.recent === true,
    lang: typeof o.lang === 'string' ? o.lang : d.lang,
  };
}

export function activeFilterCount(s: State): number {
  return Number(s.rel) + Number(s.web) + Number(s.recent) + Number(!!s.lang);
}

/** Search over name, repo name, description, language and category: prefix match plus a small fuzzy margin. */
export function createSearch(items: Item[]): (q: string) => Set<string> | null {
  const ms = new MiniSearch<Item>({
    idField: 'i',
    fields: ['n', 'r', 'd', 'l', 'c'],
    storeFields: [],
    searchOptions: { prefix: true, fuzzy: 0.2, combineWith: 'AND', boost: { n: 3, r: 2 } },
  });
  ms.addAll(items);
  const hay = new Map(items.map((it) => [it.i, `${it.n} ${it.r} ${it.l}`.toLowerCase()]));
  return (q) => {
    const text = q.trim().toLowerCase();
    if (!text) return null;
    const out = new Set<string>(ms.search(text).map((h) => String(h.id)));
    // Plain substring on names: "mind" finds "AgentMindStudio", which the word index cannot.
    for (const [id, h] of hay) if (h.includes(text)) out.add(id);
    return out;
  };
}

/** Slugs that pass the search and every filter. */
export function visibleSlugs(items: Item[], s: State, search: (q: string) => Set<string> | null, now = Date.now()): Set<string> {
  const hit = search(s.q);
  const out = new Set<string>();
  for (const it of items) {
    if (hit && !hit.has(it.i)) continue;
    if (s.cat !== 'all' && it.g !== s.cat) continue;
    if (s.rel && !it.a) continue;
    if (s.web && !it.w) continue;
    if (s.recent && now - it.t > RECENT_DAYS * DAY_MS) continue;
    if (s.lang && it.l !== s.lang) continue;
    out.add(it.i);
  }
  return out;
}

export function countText(shown: number, total: number, filtered: boolean): string {
  const noun = (n: number) => `${n} ${n === 1 ? 'repository' : 'repositories'}`;
  return filtered ? `${shown} of ${noun(total)} shown` : noun(total);
}

// ---------------------------------------------------------------------------
// DOM wiring. Everything below runs in the browser only.

interface Ctx {
  root: HTMLElement;
  input: HTMLInputElement;
  focusHint: HTMLElement | null;
  items: Item[];
  state: State;
  render: () => void;
  closeMenus: () => boolean;
}

let ctx: Ctx | null = null;
let bound = false;
let calls = 0;
let traversing = false;
const SAVE_KEY = 'launchpad-drawer';

/** Saved search and filters come back only when the visitor arrives by the back or forward button. */
function takeSaved(): State | null {
  const first = calls++ === 0;
  let back = traversing;
  traversing = false;
  if (first) {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    back = back || nav?.type === 'back_forward';
  }
  if (!back) return null;
  try { return parseState(sessionStorage.getItem(SAVE_KEY)); } catch { return null; }
}

function save(s: State): void {
  try { sessionStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage may be blocked */ }
}

export function initDrawer(): void {
  const root = document.getElementById('drawer');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const raw = document.getElementById('lp-data')?.textContent ?? '[]';
  const items: Item[] = JSON.parse(raw);
  const search = createSearch(items);
  const state = emptyState();
  const saved = takeSaved();
  if (saved) Object.assign(state, saved);
  else {
    const q = new URLSearchParams(location.search).get('q');
    if (q) state.q = q.slice(0, 200);
  }

  const input = root.querySelector<HTMLInputElement>('#q')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('button.tab[data-cat]')];
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-chip]')];
  const langBtn = root.querySelector<HTMLButtonElement>('[data-lang-btn]')!;
  const langLabel = langBtn.querySelector<HTMLElement>('.lbl')!;
  const langMenu = root.querySelector<HTMLElement>('[data-lang-menu]')!;
  const langOpts = [...langMenu.querySelectorAll<HTMLButtonElement>('[data-lang]')];
  const tiles = [...root.querySelectorAll<HTMLElement>('main .tile')];
  const groups = [...root.querySelectorAll<HTMLElement>('.group')];
  const empty = root.querySelector<HTMLElement>('#empty')!;
  const emptyQ = root.querySelector<HTMLElement>('#empty-q')!;
  const live = root.querySelector<HTMLElement>('#live')!;
  const toggle = root.querySelector<HTMLButtonElement>('#filters-toggle')!;
  const toggleN = toggle.querySelector<HTMLElement>('.n')!;
  const panel = root.querySelector<HTMLElement>('#chips')!;
  const total = items.length;
  const label = langLabel.textContent ?? 'Language';
  let first = true;

  const closeMenus = (): boolean => {
    const was = !langMenu.hidden || toggle.getAttribute('aria-expanded') === 'true';
    langMenu.hidden = true;
    langBtn.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-expanded', 'false');
    panel.classList.remove('open');
    return was;
  };

  input.value = state.q;

  const render = () => {
    const vis = visibleSlugs(items, state, search);
    for (const t of tiles) t.hidden = !vis.has(t.dataset.slug!);
    for (const g of groups) {
      const n = [...g.querySelectorAll<HTMLElement>('.tile')].filter((t) => !t.hidden).length;
      g.hidden = n === 0;
      const c = g.querySelector<HTMLElement>('.count');
      if (c) c.textContent = String(n);
    }
    for (const b of tabs) b.setAttribute('aria-pressed', String(b.dataset.cat === state.cat));
    for (const b of chips) b.setAttribute('aria-pressed', String(state[b.dataset.chip as 'rel' | 'web' | 'recent']));
    langBtn.setAttribute('aria-pressed', String(!!state.lang));
    langLabel.textContent = state.lang || label;
    for (const o of langOpts) o.setAttribute('aria-pressed', String((o.dataset.lang ?? '') === state.lang));
    const n = activeFilterCount(state);
    toggleN.textContent = n ? ` · ${n}` : '';
    toggle.classList.toggle('on', n > 0);
    empty.hidden = vis.size > 0;
    emptyQ.textContent = state.q.trim() ? ` for “${state.q.trim()}”` : '';
    live.textContent = countText(vis.size, total, !!state.q.trim() || state.cat !== 'all' || n > 0);
    if (first) { first = false; live.textContent = ''; }
    save(state);
  };

  input.addEventListener('input', () => { state.q = input.value; render(); });
  root.querySelector('form')?.addEventListener('submit', (e) => e.preventDefault());
  for (const b of tabs) b.addEventListener('click', () => { state.cat = b.dataset.cat!; render(); });
  for (const b of chips) b.addEventListener('click', () => {
    const k = b.dataset.chip as 'rel' | 'web' | 'recent';
    state[k] = !state[k];
    render();
  });
  langBtn.addEventListener('click', () => {
    const open = langMenu.hidden;
    closeMenus();
    langMenu.hidden = !open;
    langBtn.setAttribute('aria-expanded', String(open));
    if (open) panel.classList.add('open');
  });
  for (const o of langOpts) o.addEventListener('click', () => {
    state.lang = o.dataset.lang ?? '';
    closeMenus();
    langBtn.focus();
    render();
  });
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    closeMenus();
    toggle.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('open', open);
  });
  root.querySelector('[data-reset]')?.addEventListener('click', () => {
    Object.assign(state, emptyState());
    input.value = '';
    render();
    input.focus();
  });
  document.addEventListener('click', (e) => {
    if (!ctx || ctx.root !== root) return;
    const t = e.target as Node;
    if (!langMenu.hidden && !langMenu.contains(t) && !langBtn.contains(t)) { langMenu.hidden = true; langBtn.setAttribute('aria-expanded', 'false'); }
  });

  ctx = { root, input, focusHint: root.querySelector('.search .key'), items, state, render, closeMenus };
  render();
  if (!bound) {
    bound = true;
    bindGlobalKeys();
    document.addEventListener('astro:before-preparation', (e) => { traversing = (e as any).navigationType === 'traverse'; });
  }
}

function visibleTiles(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('main .tile')].filter((t) => t.offsetParent !== null);
}

function bindGlobalKeys(): void {
  document.addEventListener('keydown', (e) => {
    if (!ctx || !document.contains(ctx.root)) return;
    const { root, input } = ctx;
    const target = e.target as HTMLElement | null;
    const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      input.focus();
      input.select();
      return;
    }
    if (e.key === 'Escape') {
      if (ctx.closeMenus()) return;
      if (target === input || input.value) {
        if (input.value) { input.value = ''; ctx.state.q = ''; ctx.render(); }
        else input.blur();
      }
      return;
    }
    // Arrow keys move between visible icons (and from the search box into the grid).
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const list = visibleTiles(root);
    if (!list.length) return;
    if (target === input) {
      if (e.key === 'ArrowDown') { e.preventDefault(); list[0].focus(); }
      return;
    }
    const cur = target?.closest<HTMLElement>('main .tile');
    if (!cur) return;
    e.preventDefault();
    const idx = list.indexOf(cur);
    if (e.key === 'ArrowRight') return void list[Math.min(idx + 1, list.length - 1)].focus();
    if (e.key === 'ArrowLeft') return void list[Math.max(idx - 1, 0)].focus();
    const r = cur.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const dir = e.key === 'ArrowDown' ? 1 : -1;
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const t of list) {
      const b = t.getBoundingClientRect();
      const dy = (b.top + b.height / 2 - (r.top + r.height / 2)) * dir;
      if (dy < r.height / 2) continue;
      const score = dy + Math.abs(b.left + b.width / 2 - cx) * 3;
      if (score < bestScore) { bestScore = score; best = t; }
    }
    if (best) best.focus();
    else if (dir < 0) input.focus();
  });
}
