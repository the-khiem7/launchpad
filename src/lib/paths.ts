/** Make a base path that always starts and ends with "/". */
export function normalizeBase(base: string | undefined | null): string {
  let b = (base ?? '/').trim();
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b += '/';
  return b;
}

/** Link to the page of one repository: <base>r/<slug>/ */
export function repoHref(base: string | undefined | null, slug: string): string {
  return `${normalizeBase(base)}r/${slug}/`;
}
