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

/** Stable hue shift for a repo: -12 to +12 degrees in steps of 4, from a hash of the seed (0 without a seed). */
export function hueShift(seed: string): number {
  if (!seed) return 0;
  let h = 5381;
  for (const ch of seed) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return ((h >>> 3) % 7) * 4 - 12;
}

/**
 * Muted gradient pair from a language color: a lighter top and a darker bottom with
 * the saturation capped so every icon sits in the same soft palette as the sketches.
 * Without a usable color the hue comes from `fallbackText` (the category id).
 */
export function iconColors(languageColor: string | null | undefined, fallbackText = '', seed = ''): IconColors {
  const rgb = languageColor ? parseHex(languageColor) : null;
  let [h, s] = rgb ? rgbToHsl(rgb) : [hueFromText(fallbackText || 'x'), 0.32, 0.5];
  h = (h + hueShift(seed) + 360) % 360;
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
  git: '<circle cx="22" cy="18" r="4.5"/><circle cx="22" cy="46" r="4.5"/><circle cx="43" cy="27" r="4.5"/><path d="M22 22.5v19M43 31.5c0 8-11 7-18 11.5"/>',
  bot: '<rect x="16" y="23" width="32" height="25" rx="8"/><path d="M32 23v-7M12 33v6M52 33v6"/><circle cx="32" cy="13.5" r="2" fill="#fff"/><circle cx="25" cy="34" r="2.3" fill="#fff"/><circle cx="39" cy="34" r="2.3" fill="#fff"/><path d="M26 42h12"/>',
  plug: '<path d="M25 14v10M39 14v10M19 24h26v8a13 13 0 0 1-26 0zM32 45v6"/>',
  server: '<rect x="15" y="16" width="34" height="14" rx="5"/><rect x="15" y="34" width="34" height="14" rx="5"/><circle cx="23" cy="23" r="1.9" fill="#fff"/><circle cx="23" cy="41" r="1.9" fill="#fff"/><path d="M31 23h11M31 41h11"/>',
  camera: '<path d="M16 25h7l3-5h12l3 5h7a2 2 0 0 1 2 2v19a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V27a2 2 0 0 1 2-2z"/><circle cx="32" cy="36" r="7"/>',
  lock: '<rect x="17" y="29" width="30" height="20" rx="6"/><path d="M23 29v-6a9 9 0 0 1 18 0v6"/><circle cx="32" cy="39" r="2.2" fill="#fff"/>',
  chat: '<path d="M16 22a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v13a6 6 0 0 1-6 6H31l-9 8v-8a6 6 0 0 1-6-6z"/><path d="M25 25h14M25 32h8"/>',
  mobile: '<rect x="21" y="13" width="22" height="38" rx="6"/><path d="M28 44h8"/>',
  desktop: '<rect x="14" y="17" width="36" height="25" rx="5"/><path d="M26 49h12M32 42v7"/>',
  clock: '<circle cx="32" cy="32" r="17"/><path d="M32 22v10l7 5"/>',
  package: '<path d="M15 24l17-9 17 9v18l-17 9-17-9z"/><path d="M15 24l17 9 17-9M32 33v18M23.5 19.5l17 9"/>',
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

interface KeywordRule { glyph: string; words: string[]; weak?: boolean }

/**
 * Keyword rules for picking a pictogram from a repo's name and description.
 * Order matters: the first rule with a hit wins inside its tier. Strong rules are tried on the name,
 * then on the description; weak rules (broad words such as "aws" or "windows") only after that.
 */
export const KEYWORD_RULES: KeywordRule[] = [
  { glyph: 'terminal', words: ['terminal', 'cli', 'shell', 'powershell', 'console'] },
  { glyph: 'git', words: ['git', 'commit', 'commits', 'branch'] },
  { glyph: 'plug', words: ['mcp', 'plugin', 'plugins'] },
  { glyph: 'camera', words: ['camera', 'image', 'images', 'photo', 'recording', 'recordings', 'video', 'png', 'picture', 'pictures', 'youtube'] },
  { glyph: 'music', words: ['music', 'piano', 'guitar', 'audio', 'song'] },
  { glyph: 'gamepad', words: ['game', 'games', 'unity', 'platformer', 'gameplay'] },
  { glyph: 'eye', words: ['eye', 'eyes', 'vision'] },
  { glyph: 'chat', words: ['chat', 'chatgpt', 'conversation', 'conversations', 'message', 'messages'] },
  { glyph: 'lock', words: ['lock', 'secure', 'security', 'privacy', 'password', 'guardrails', 'policy', 'policies'] },
  { glyph: 'key', words: ['key', 'token', 'credential', 'credentials', 'authentication', 'oauth'] },
  { glyph: 'mobile', words: ['mobile', 'android', 'ios', 'phone'] },
  { glyph: 'clock', words: ['clock', 'timer', 'worklog', 'worklogs', 'standup', 'minutes', 'schedule'] },
  { glyph: 'tasks', words: ['task', 'tasks', 'todo', 'backlog', 'checklist'] },
  { glyph: 'pulse', words: ['monitor', 'uptime', 'health', 'tunes', 'tune', 'performance'] },
  { glyph: 'chart', words: ['chart', 'charts', 'data', 'etl', 'analytics', 'graph', 'graphrag', 'rag', 'vector', 'sheets'] },
  { glyph: 'server', words: ['docker', 'container', 'containers', 'server', 'homelab', 'jenkins', 'portainer', 'pipeline', 'pipelines', 'deployment', 'runtime' ] },
  { glyph: 'bot', words: ['agent', 'agents', 'assistant', 'assistants', 'llm', 'ai'] },
  { glyph: 'sparkle', words: ['skill', 'skills', 'prompt', 'vibe'] },
  { glyph: 'flask', words: ['workshop', 'lab', 'labs', 'hackathon', 'hands-on', 'course'] },
  { glyph: 'cloud', words: ['cloud', 'aws', 'amazon', 'ecs', 'bedrock', 'lambda', 'glue', 'cloudflare', 'azure'], weak: true },
  { glyph: 'globe', words: ['web', 'website', 'site', 'hugo', 'html', 'browser', 'chrome', 'extension', 'pages'], weak: true },
  { glyph: 'book', words: ['guide', 'guides', 'docs', 'documentation', 'book', 'notes', 'knowledge', 'tutorial', 'template'], weak: true },
  { glyph: 'package', words: ['package', 'installer', 'install', 'kit', 'bundle', 'release'], weak: true },
  { glyph: 'desktop', words: ['desktop', 'windows', 'wpf', 'tray', 'display'], weak: true },
];

const SHORT_SUBSTRING = new Set(['git']);

function matches(text: string, words: string[], inName: boolean): boolean {
  const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const compact = tokens.join('');
  for (const w of words) {
    if (tokens.includes(w)) return true;
    if (inName) {
      if ((w.length >= 4 || SHORT_SUBSTRING.has(w)) && compact.includes(w)) return true;
    } else if (w.length >= 4 && tokens.some((t) => t.startsWith(w))) return true;
  }
  return false;
}

/** Pictogram from keywords in the name and description, or null when nothing fits. Deterministic. */
export function glyphFromKeywords(name: string, description: string): string | null {
  for (const weak of [false, true]) {
    for (const [text, inName] of [[name, true], [description, false]] as const) {
      for (const rule of KEYWORD_RULES) {
        if (!!rule.weak === weak && matches(text, rule.words, inName)) return rule.glyph;
      }
    }
  }
  return null;
}

/**
 * Pictogram for a repo: the glyph set by hand in the config, else keywords in name and description,
 * else the category glyph, else "generic".
 */
export function chooseGlyph(repo: { name: string; description: string }, override?: string | null, ...categoryNames: Array<string | null | undefined>): string {
  if (override) {
    const g = resolveGlyph(override);
    if (g !== 'generic' || override.toLowerCase() === 'generic') return g;
  }
  return glyphFromKeywords(repo.name, repo.description) ?? resolveGlyph(...categoryNames);
}

/** Raw file URL of an icon inside the repo, built from its GitHub address. */
export function rawIconUrl(repoUrl: string, iconPath: string | null | undefined): string | null {
  if (!iconPath) return null;
  const m = repoUrl.match(/^https:\/\/github\.com\/([^/]+)\/([^/#?]+)\/?$/i);
  if (!m) return null;
  return `https://raw.githubusercontent.com/${m[1]}/${m[2].replace(/\.git$/, '')}/HEAD/${iconPath.split('/').map(encodeURIComponent).join('/')}`;
}
