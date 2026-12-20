// Browser behavior shared by the store page and the phone sheet. Imported by both pages;
// the module runs once per document, and the listeners are delegated so they survive page swaps.

const FROM_KEY = 'launchpad-from-drawer';

function legacyCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

const timers = new WeakMap<Element, number>();

async function copyFrom(btn: HTMLElement): Promise<void> {
  const text = btn.dataset.copy ?? '';
  if (!text) return;
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = legacyCopy(text); }
  const status = btn.closest('.hero-text, .sheet-panel')?.querySelector<HTMLElement>('[data-copy-status]');
  if (btn.dataset.label === undefined) btn.dataset.label = btn.textContent ?? '';
  btn.textContent = ok ? 'Copied' : 'Select and copy below';
  if (status) status.textContent = ok ? 'Clone command copied.' : 'Copy failed. Select the command in the Clone box and copy it.';
  if (!ok) document.querySelector<HTMLInputElement>('#clone-cmd')?.select();
  window.clearTimeout(timers.get(btn));
  timers.set(btn, window.setTimeout(() => {
    btn.textContent = btn.dataset.label ?? '';
    if (status) status.textContent = '';
  }, 1800));
}

document.addEventListener('click', (e) => {
  const t = e.target as Element | null;
  if (!t || !t.closest) return;
  const copy = t.closest<HTMLElement>('[data-copy]');
  if (copy) { e.preventDefault(); void copyFrom(copy); return; }

  // Remember that this visit came from the drawer, so the back link can step back and keep its search and scroll.
  if (t.closest('.tile')) { try { sessionStorage.setItem(FROM_KEY, '1'); } catch { /* storage may be blocked */ } return; }

  const back = t.closest<HTMLAnchorElement>('a[data-back]');
  if (back && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    let from = false;
    try { from = sessionStorage.getItem(FROM_KEY) === '1'; } catch { /* ignore */ }
    if (from && history.length > 1) { e.preventDefault(); history.back(); }
  }
}, true);

export const markFromDrawer = (): void => { try { sessionStorage.setItem(FROM_KEY, '1'); } catch { /* ignore */ } };
