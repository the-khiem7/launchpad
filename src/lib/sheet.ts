// Phone bottom sheet over the drawer. Browser only.
//  - Half open from the data already inlined in the drawer (no request).
//  - Expanding fetches the repository's own static page once and shows its content (hero, facts, clone, README start),
//    so the expanded sheet and the full page can never differ. If that fetch fails, the browser goes to the page.
//  - The address changes to the repository page (pushState); the back button, Esc, a swipe down or a tap outside close it.
//  - With JavaScript off, or on a wider screen, the icons are plain links to the page.
import type { Item } from './drawer.ts';
import { agoText, starsText } from './store.ts';

type Mode = 'half' | 'full';

interface Ctx {
  root: HTMLElement;
  drawer: HTMLElement;
  panel: HTMLElement;
  half: HTMLElement;
  full: HTMLElement;
  bar: HTMLElement;
  crumb: HTMLElement;
  handle: HTMLButtonElement;
  items: Map<string, Item>;
  base: string;
}

let ctx: Ctx | null = null;
let bound = false;
let isOpen = false;
let mode: Mode = 'half';
let current: Item | null = null;
let opener: HTMLElement | null = null;
let pushed = false;
let prevTitle = '';
let closeTimer = 0;
let busy = false;
let justDragged = false;
let closedAt = -1e9;
const pages = new Map<string, Node[]>();

const phone = () => window.matchMedia('(max-width: 699px)').matches;
const HALF = 0.55;     // share of the screen covered when half open
const GAP = 10;        // px left above the expanded sheet

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function slugFromPath(path: string, base: string): string | null {
  const p = `${base}r/`;
  if (!path.startsWith(p)) return null;
  const rest = path.slice(p.length).replace(/\/+$/, '');
  return rest && !rest.includes('/') ? decodeURIComponent(rest) : null;
}

function link(cls: string, href: string, text: string): HTMLAnchorElement {
  const a = el('a', cls, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

/** Half-open content, built from the inline index with text nodes only. */
function buildHalf(c: Ctx, it: Item, tile: HTMLElement | null): void {
  const head = el('div', 'sh-head');
  const icon = tile?.querySelector('.appicon')?.cloneNode(true) as HTMLElement | undefined;
  if (icon) head.append(icon);
  const txt = el('div', 'sh-text');
  const h = el('h2', 'name', it.n);
  h.id = 'sheet-title';
  h.tabIndex = -1;
  txt.append(h, el('p', 'lead', it.d));
  head.append(txt);

  const meta = el('p', 'meta');
  if (it.l) {
    const m = el('span', 'm');
    const dot = tile?.querySelector('.dot')?.cloneNode(true);
    if (dot) m.append(dot);
    m.append(it.l);
    meta.append(m);
  }
  meta.append(el('span', 'm', starsText(it.s ?? 0)), el('span', 'm soft', `Updated ${agoText(it.t)}`));

  const actions = el('div', 'actions');
  if (it.rl) actions.append(link('btn pri', it.rl, it.rt ? `Download ${it.rt}` : 'Download'));
  if (it.u) actions.append(link('btn glass', it.u, 'Open repo'));
  if (it.h) actions.append(link('btn glass', it.h, 'Website'));
  if (it.k) {
    const b = el('button', 'btn glass', 'Copy clone');
    b.type = 'button';
    b.dataset.copy = it.k;
    actions.append(b);
  }
  const status = el('p', 'copied');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.dataset.copyStatus = '';
  const hint = el('button', 'sh-hint', 'Swipe up for the full page');
  hint.type = 'button';
  hint.dataset.sheetExpand = '';
  c.half.replaceChildren(head, meta, actions, status, hint);
}

async function loadFull(c: Ctx, it: Item): Promise<Node[] | null> {
  const href = `${c.base}r/${it.i}/`;
  const hit = pages.get(href);
  if (hit) return hit.map((n) => n.cloneNode(true));
  try {
    const res = await fetch(href, { credentials: 'same-origin', headers: { Accept: 'text/html' } });
    if (!res.ok) return null;
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const store = doc.querySelector('#store');
    if (!store) return null;
    const nodes = [...store.children].map((n) => document.importNode(n, true));
    for (const n of nodes) for (const e of [n, ...n.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')]) (e as HTMLElement).style?.removeProperty('view-transition-name');
    pages.set(href, nodes);
    return nodes.map((n) => n.cloneNode(true));
  } catch { return null; }
}

function setPanelMode(c: Ctx, m: Mode): void {
  mode = m;
  c.panel.dataset.mode = m;
  c.panel.style.transition = '';
  c.panel.style.transform = '';
  c.bar.hidden = m !== 'full';
  c.handle.hidden = m === 'full';
  c.handle.setAttribute('aria-label', 'Expand to the full page');
}

function open(c: Ctx, slug: string, o: { push: boolean; from: HTMLElement | null }): void {
  const it = c.items.get(slug);
  if (!it) return;
  window.clearTimeout(closeTimer);
  current = it;
  opener = o.from;
  const tile = c.drawer.querySelector<HTMLElement>(`main .tile[data-slug="${CSS.escape(slug)}"]`) ?? c.drawer.querySelector<HTMLElement>(`.tile[data-slug="${CSS.escape(slug)}"]`);
  buildHalf(c, it, tile);
  c.full.replaceChildren();
  c.full.hidden = true;
  c.half.hidden = false;
  c.crumb.textContent = `/ r / ${slug}`;
  setPanelMode(c, 'half');
  prevTitle = isOpen ? prevTitle : document.title;
  document.title = `${it.n} · Launchpad`;
  if (o.push) { history.pushState(null, '', `${c.base}r/${slug}/`); pushed = true; }
  c.root.hidden = false;
  c.drawer.inert = true;
  document.documentElement.classList.add('sheet-open');
  void c.panel.offsetHeight;
  c.root.classList.add('open');
  isOpen = true;
  (document.getElementById('sheet-title') as HTMLElement | null)?.focus({ preventScroll: true });
}

function closeNow(c: Ctx, restoreFocus = true): void {
  if (!isOpen) return;
  isOpen = false;
  pushed = false;
  closedAt = performance.now();
  c.root.classList.remove('open');
  c.drawer.inert = false;
  document.documentElement.classList.remove('sheet-open');
  document.title = prevTitle || document.title;
  window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => { c.root.hidden = true; c.half.replaceChildren(); c.full.replaceChildren(); }, 300);
  if (restoreFocus) {
    const target = opener && document.contains(opener) && opener.offsetParent !== null ? opener : c.drawer.querySelector<HTMLElement>('#q');
    target?.focus({ preventScroll: true });
  }
  opener = null;
  current = null;
}

/** The one way to close from the sheet itself: step back in history when the sheet pushed an entry. */
function requestClose(c: Ctx): void {
  if (!isOpen) return;
  if (pushed) history.back();
  else closeNow(c);
}

async function expand(c: Ctx): Promise<void> {
  if (!isOpen || !current || mode === 'full' || busy) return;
  busy = true;
  c.panel.setAttribute('aria-busy', 'true');
  const nodes = await loadFull(c, current);
  c.panel.removeAttribute('aria-busy');
  busy = false;
  if (!isOpen || !current) return;
  if (!nodes) { location.href = `${c.base}r/${current.i}/`; return; }
  c.full.replaceChildren(...nodes);
  c.half.hidden = true;
  c.full.hidden = false;
  c.panel.scrollTop = 0;
  setPanelMode(c, 'full');
  c.bar.querySelector<HTMLElement>('[data-sheet-collapse]')?.focus({ preventScroll: true });
}

function collapse(c: Ctx): void {
  if (!isOpen || mode === 'half') return;
  c.full.hidden = true;
  c.half.hidden = false;
  setPanelMode(c, 'half');
  document.getElementById('sheet-title')?.focus({ preventScroll: true });
}

function bindDrag(c: Ctx): void {
  const { panel } = c;
  let d: { id: number; y0: number; t0: number; moved: boolean; vy: number; ly: number; lt: number } | null = null;
  const height = () => panel.getBoundingClientRect().height;
  const tHalf = () => Math.max(0, height() - window.innerHeight * HALF);

  panel.addEventListener('pointerdown', (e) => {
    if (!isOpen || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const inGrab = !!(e.target as Element).closest('.sheet-grab');
    if (mode === 'full' && !inGrab) return;
    d = { id: e.pointerId, y0: e.clientY, t0: mode === 'full' ? 0 : tHalf(), moved: false, vy: 0, ly: e.clientY, lt: e.timeStamp };
    // Listen on the window so the drag keeps working once the finger leaves the sheet.
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
  const move = (e: PointerEvent) => {
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0;
    if (!d.moved) {
      if (Math.abs(dy) < 8) return;
      d.moved = true;
      panel.style.transition = 'none';
    }
    const dt = e.timeStamp - d.lt;
    if (dt > 0) d.vy = (e.clientY - d.ly) / dt;
    d.ly = e.clientY; d.lt = e.timeStamp;
    const t = Math.min(height(), Math.max(0, d.t0 + dy));
    panel.style.transform = `translateY(${t}px)`;
  };
  const end = (e: PointerEvent) => {
    if (!d || e.pointerId !== d.id) return;
    const s = d;
    d = null;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    if (!s.moved) return;
    justDragged = true;
    window.setTimeout(() => { justDragged = false; }, 50);
    const t = Math.min(height(), Math.max(0, s.t0 + (e.clientY - s.y0))) + s.vy * 140;
    const targets: Array<[number, 'full' | 'half' | 'close']> = [[0, 'full'], [tHalf(), 'half'], [height(), 'close']];
    const best = targets.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
    panel.style.transition = '';
    panel.style.transform = '';
    if (best[1] === 'close') requestClose(c);
    else if (best[1] === 'full') void expand(c);
    else if (mode === 'full') collapse(c);
  };
}

export function initSheet(): void {
  const root = document.getElementById('sheet');
  const drawer = document.getElementById('drawer');
  if (!root || !drawer || root.dataset.ready) return;
  root.dataset.ready = '1';
  root.hidden = true;
  root.classList.remove('open');
  document.documentElement.classList.remove('sheet-open');
  isOpen = false; pushed = false; current = null; opener = null;
  const items = new Map<string, Item>((JSON.parse(document.getElementById('lp-data')?.textContent ?? '[]') as Item[]).map((i) => [i.i, i]));
  const c: Ctx = {
    root, drawer,
    panel: root.querySelector<HTMLElement>('.sheet-panel')!,
    half: root.querySelector<HTMLElement>('[data-half]')!,
    full: root.querySelector<HTMLElement>('[data-full]')!,
    bar: root.querySelector<HTMLElement>('.sheet-bar')!,
    crumb: root.querySelector<HTMLElement>('[data-crumb]')!,
    handle: root.querySelector<HTMLButtonElement>('.sheet-handle')!,
    items, base: root.dataset.base ?? '/',
  };
  ctx = c;
  bindDrag(c);

  // Tap on an icon: sheet on the phone, normal link everywhere else (and for new-tab clicks).
  drawer.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.tile');
    if (!a || !phone() || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const slug = a.dataset.slug;
    if (!slug || !c.items.has(slug)) return;
    e.preventDefault();
    e.stopPropagation();
    open(c, slug, { push: true, from: a });
  });

  root.addEventListener('click', (e) => {
    const t = e.target as Element;
    if (t.closest('[data-sheet-close]')) return requestClose(c);
    if (t.closest('[data-sheet-collapse]')) return collapse(c);
    if (t.closest('[data-sheet-expand]')) return void expand(c);
    if (t.closest('.sheet-handle')) { if (!justDragged) void expand(c); return; }
  });

  if (!bound) {
    bound = true;
    document.addEventListener('keydown', (e) => {
      if (!ctx || !isOpen || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      requestClose(ctx);
    }, true);
    // The router also reacts to this traversal (it knows the drawer entry, not the one the sheet pushed).
    // Its page swap would rebuild the drawer (losing search, filters and scroll), so for that one move the
    // loader hands back the current document and the swap does nothing. Cancelling would reload the page.
    let keep = false;
    document.addEventListener('astro:before-preparation', (e) => {
      const ev = e as Event & { navigationType?: string; to?: URL; loader: () => Promise<void>; newDocument: Document };
      if (!ctx || ev.navigationType !== 'traverse' || !ev.to || ev.to.pathname !== ctx.base) return;
      if (!document.contains(ctx.root) || !(isOpen || performance.now() - closedAt < 400)) return;
      keep = true;
      ev.loader = async () => { ev.newDocument = document; };
    });
    document.addEventListener('astro:before-swap', (e) => {
      if (!keep) return;
      keep = false;
      (e as Event & { swap: () => void }).swap = () => {};
    });
    window.addEventListener('popstate', (e) => {
      if (!ctx || !document.contains(ctx.root)) return;
      const slug = slugFromPath(location.pathname, ctx.base);
      if (isOpen) {
        if (slug !== current?.i) { e.stopImmediatePropagation(); closeNow(ctx); }
      } else if (slug) {
        if (phone() && ctx.items.has(slug)) { e.stopImmediatePropagation(); open(ctx, slug, { push: false, from: null }); pushed = true; }
        else { e.stopImmediatePropagation(); location.reload(); }
      }
    }, true);
    window.matchMedia('(max-width: 699px)').addEventListener('change', () => { if (ctx && isOpen && !phone()) requestClose(ctx); });
  }
}
