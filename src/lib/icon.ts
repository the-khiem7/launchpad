// Build-time helpers for the generated app icons. No DOM, no network.

export interface IconColors { key: string; top: string; bottom: string }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function parseHex(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

/** Stable hue (0-359) from a text, used when a repo has no language color. */
export function hueFromText(text: string): number {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/**
 * Muted gradient pair from a language color: a lighter top and a darker bottom with
 * the saturation capped so every icon sits in the same soft palette as the sketches.
 * Without a usable color the hue comes from `fallbackText` (the category id).
 */
export function iconColors(languageColor: string | null | undefined, fallbackText = ''): IconColors {
  const rgb = languageColor ? parseHex(languageColor) : null;
  let [h, s] = rgb ? rgbToHsl(rgb) : [hueFromText(fallbackText || 'x'), 0.32, 0.5];
  if (rgb && s < 0.12) s = 0.1; // grey languages stay grey
  const top = hslToHex(h, clamp(s, 0.08, 0.5), 0.63);
  const bottom = hslToHex(h, clamp(s, 0.08, 0.45), 0.31);
  return { key: (top + bottom).replace(/#/g, '').toLowerCase(), top, bottom };
}

/** Pictogram bodies, 64x64 box, drawn with a white 3.4 stroke by the sprite. */
export const PICTOGRAMS: Record<string, string> = {
  eye: '<path d="M14 32c5-8 11-12 18-12s13 4 18 12c-5 8-11 12-18 12S19 40 14 32z"/><circle cx="32" cy="32" r="5.5"/>',
  tasks: '<path d="M17 24l4 4 7-8M17 40l4 4 7-8M35 25h13M35 41h13"/>',
  terminal: '<path d="M20 24l10 8-10 8"/><path d="M34 41h11"/>',
  chart: '<path d="M21 47V35M32 47V21M43 47V29" stroke-width="6"/>',
  'file-text': '<rect x="20" y="15" width="24" height="34" rx="5"/><path d="M26 25h12M26 32h12M26 39h7"/>',
  calendar: '<rect x="16" y="19" width="32" height="29" rx="6"/><path d="M16 29h32M24 14v8M40 14v8"/><circle cx="26" cy="37" r="1.6" fill="#fff"/><circle cx="32" cy="37" r="1.6" fill="#fff"/><circle cx="38" cy="37" r="1.6" fill="#fff"/>',
  cloud: '<circle cx="27" cy="26" r="6"/><path d="M27 14v3M16 26h3M19 18l2 2M35 18l-2 2"/><path d="M25 48h17a7 7 0 0 0 .5-14 10 10 0 0 0-19 3A5.5 5.5 0 0 0 25 48z"/>',
  music: '<path d="M26 42V22l18-4v20"/><circle cx="22" cy="43" r="4.5"/><circle cx="40" cy="39" r="4.5"/>',
  key: '<circle cx="25" cy="32" r="7"/><path d="M32 32h14M41 32v6M46 32v5"/>',
  pulse: '<path d="M13 34h9l5-13 8 25 5-16 3 4h8"/>',
  bookmark: '<path d="M22 15h20v34l-10-8-10 8z"/>',
  gamepad: '<rect x="13" y="22" width="38" height="22" rx="11"/><path d="M23 29v8M19 33h8"/><circle cx="40" cy="31" r="1.9" fill="#fff"/><circle cx="45" cy="36" r="1.9" fill="#fff"/>',
  cube: '<path d="M32 15l14 8v17l-14 9-14-9V23z"/><path d="M18 23l14 8 14-8M32 31v18"/>',
  pin: '<path d="M32 49s-13-11-13-21a13 13 0 0 1 26 0c0 10-13 21-13 21z"/><circle cx="32" cy="28" r="4.5"/>',
  book: '<path d="M14 21c6-2 12-1 18 3 6-4 12-5 18-3v23c-6-2-12-1-18 3-6-4-12-5-18-3z"/><path d="M32 24v23"/>',
  cards: '<rect x="17" y="24" width="26" height="25" rx="5"/><path d="M23 19h18a6 6 0 0 1 6 6v17"/>',
  grid: '<rect x="17" y="17" width="13" height="13" rx="3.5"/><rect x="34" y="17" width="13" height="13" rx="3.5"/><rect x="17" y="34" width="13" height="13" rx="3.5"/><rect x="34" y="34" width="13" height="13" rx="3.5"/>',
  sparkle: '<path d="M30 16l4.5 12.5L47 33l-12.5 4.5L30 50l-4.5-12.5L13 33l12.5-4.5z"/><path d="M49 14v8M45 18h8"/>',
  flask: '<path d="M27 15h10M29 15v12L18 46a3 3 0 0 0 2.7 4.5h22.6A3 3 0 0 0 46 46L35 27V15M23 39h18"/>',
  globe: '<circle cx="32" cy="32" r="16"/><path d="M16 32h32M32 16c-7 8-7 24 0 32M32 16c7 8 7 24 0 32"/>',
  dots: '<circle cx="19" cy="32" r="2.8" fill="#fff"/><circle cx="32" cy="32" r="2.8" fill="#fff"/><circle cx="45" cy="32" r="2.8" fill="#fff"/>',
  generic: '<rect x="18" y="18" width="28" height="28" rx="8"/><path d="M26 32h12M32 26v12"/>',
};

/** Words used in the config for glyph names, mapped to a pictogram. */
const ALIASES: Record<string, string> = { text: 'file-text', doc: 'file-text', docs: 'file-text', task: 'tasks', list: 'tasks', code: 'terminal', cmd: 'terminal', sparkles: 'sparkle', ai: 'sparkle', web: 'globe', map: 'pin', game: 'gamepad', learn: 'book', study: 'flask', more: 'dots', other: 'dots', app: 'grid', apps: 'grid' };

/**
 * Pictogram name: the repo's own glyph (override), then the category glyph, then "generic".
 * "letter" is never chosen here; AppIcon uses it only when asked for explicitly.
 */
export function resolveGlyph(...names: Array<string | null | undefined>): string {
  for (const n of names) {
    if (!n) continue;
    const k = n.toLowerCase();
    if (k === 'letter') return 'letter';
    if (PICTOGRAMS[k]) return k;
    if (ALIASES[k]) return ALIASES[k];
  }
  return 'generic';
}

/** Raw file URL of an icon inside the repo, built from its GitHub address. */
export function rawIconUrl(repoUrl: string, iconPath: string | null | undefined): string | null {
  if (!iconPath) return null;
  const m = repoUrl.match(/^https:\/\/github\.com\/([^/]+)\/([^/#?]+)\/?$/i);
  if (!m) return null;
  return `https://raw.githubusercontent.com/${m[1]}/${m[2].replace(/\.git$/, '')}/HEAD/${iconPath.split('/').map(encodeURIComponent).join('/')}`;
}
