// Tiny reader for the YAML subset used by launchpad.config.yaml and config/rules.yaml.
// Supports: comments, nested maps (indent by spaces), lists with "- ", inline lists [a, b],
// inline maps are NOT supported, quoted or plain scalars, true/false/null/numbers.
// It exists so the config tools run with no installed dependency.

export class YamlError extends Error {}

type Line = { indent: number; text: string; no: number };

function stripComment(s: string): string {
  let q = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\" && q === '"') i++;
      else if (c === q) q = "";
    } else if (c === '"' || c === "'") q = c;
    else if (c === "#" && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i);
  }
  return s;
}

function scalar(raw: string, no: number): unknown {
  const s = raw.trim();
  if (s === "") return null;
  if (s[0] === '"') {
    if (s.length < 2 || s[s.length - 1] !== '"') throw new YamlError(`line ${no}: unclosed quote`);
    try { return JSON.parse(s); } catch { throw new YamlError(`line ${no}: bad quoted text`); }
  }
  if (s[0] === "'") {
    if (s.length < 2 || s[s.length - 1] !== "'") throw new YamlError(`line ${no}: unclosed quote`);
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s[0] === "[") {
    if (s[s.length - 1] !== "]") throw new YamlError(`line ${no}: unclosed [ list`);
    const inner = s.slice(1, -1);
    const parts: string[] = [];
    let cur = "", q = "";
    for (const c of inner) {
      if (q) { cur += c; if (c === q) q = ""; }
      else if (c === '"' || c === "'") { q = c; cur += c; }
      else if (c === ",") { parts.push(cur); cur = ""; }
      else cur += c;
    }
    if (cur.trim() !== "" || parts.length) parts.push(cur);
    return parts.filter((p, i) => !(i === parts.length - 1 && p.trim() === "")).map((p) => scalar(p, no));
  }
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null" || s === "~") return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

export function parseYaml(source: string): unknown {
  const lines: Line[] = [];
  source.split(/\r?\n/).forEach((l, i) => {
    if (/\t/.test(l.match(/^\s*/)![0])) throw new YamlError(`line ${i + 1}: use spaces, not tabs`);
    const t = stripComment(l).replace(/\s+$/, "");
    if (t.trim() === "") return;
    lines.push({ indent: t.length - t.trimStart().length, text: t.trimStart(), no: i + 1 });
  });
  let pos = 0;

  function splitKey(text: string, no: number): [string, string] {
    const m = text.match(/^("[^"]*"|'[^']*'|[^:\s][^:]*?)\s*:(?:\s+(.*))?$/);
    if (!m) throw new YamlError(`line ${no}: expected "key: value", got "${text}"`);
    let k = m[1];
    if (k[0] === '"' || k[0] === "'") k = k.slice(1, -1);
    return [k, m[2] ?? ""];
  }

  function block(indent: number): unknown {
    if (pos >= lines.length) return null;
    return lines[pos].text.startsWith("- ") || lines[pos].text === "-" ? list(indent) : map(indent);
  }

  function map(indent: number, first?: Line): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    let pending = first;
    while (pending || (pos < lines.length && lines[pos].indent === indent)) {
      const ln = pending ?? lines[pos++];
      pending = undefined;
      const [k, v] = splitKey(ln.text, ln.no);
      if (k in out) throw new YamlError(`line ${ln.no}: key "${k}" appears twice`);
      if (v !== "") out[k] = scalar(v, ln.no);
      else if (pos < lines.length && lines[pos].indent > indent) out[k] = block(lines[pos].indent);
      else if (pos < lines.length && lines[pos].indent === indent && lines[pos].text.startsWith("- ")) out[k] = list(indent);
      else out[k] = null;
    }
    if (pos < lines.length && lines[pos].indent > indent) throw new YamlError(`line ${lines[pos].no}: unexpected indent`);
    return out;
  }

  function list(indent: number): unknown[] {
    const out: unknown[] = [];
    while (pos < lines.length && lines[pos].indent === indent && (lines[pos].text.startsWith("- ") || lines[pos].text === "-")) {
      const ln = lines[pos++];
      const rest = ln.text.slice(1).trim();
      if (rest === "") { out.push(pos < lines.length && lines[pos].indent > indent ? block(lines[pos].indent) : null); continue; }
      if (/^("[^"]*"|'[^']*'|[^:\s\[][^:]*?)\s*:(\s|$)/.test(rest)) {
        const childIndent = indent + (ln.text.length - ln.text.slice(1).trimStart().length);
        out.push(map(childIndent, { indent: childIndent, text: rest, no: ln.no }));
      } else out.push(scalar(rest, ln.no));
    }
    return out;
  }

  if (!lines.length) return {};
  const res = block(lines[0].indent);
  if (pos < lines.length) throw new YamlError(`line ${lines[pos].no}: could not read this line`);
  return res;
}
