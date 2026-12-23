// Build-time map of page path -> last modified date for the sitemap.
// astro.config.mjs cannot use getCollection, so this reads blog frontmatter directly.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { parse } from 'yaml';

/** Parse a frontmatter date the same way z.coerce.date() does. */
function toDate(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.valueOf()) ? date : undefined;
}

/**
 * Read one blog file and return its public path and lastmod date,
 * or undefined when the file is not a published post (draft, future date, no frontmatter).
 */
export function readPublishedPost(blogDir, file, now = new Date()) {
  if (!/\.(md|mdx)$/.test(file)) return undefined;
  const source = readFileSync(join(blogDir, file), 'utf8');
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return undefined;
  const data = parse(match[1]) ?? {};
  if (data.draft === true) return undefined;
  const pubDate = toDate(data.pubDate);
  if (!pubDate || pubDate.valueOf() > now.valueOf()) return undefined;
  const updated = toDate(data.updatedDate);
  const lastmod = updated && updated > pubDate ? updated : pubDate;
  const id = typeof data.slug === 'string' && data.slug ? data.slug : basename(file, extname(file));
  return { path: `/blog/${id}/`, lastmod };
}

/**
 * Collect lastmod dates for published blog posts.
 * Returns a Map keyed by decoded pathname (e.g. "/blog/신호보다-맥락/").
 * The blog index and home page get the newest post date.
 */
export function collectLastmod(blogDir, now = new Date()) {
  const map = new Map();
  let newest;
  for (const file of readdirSync(blogDir)) {
    const post = readPublishedPost(blogDir, file, now);
    if (!post) continue;
    map.set(post.path, post.lastmod);
    if (!newest || post.lastmod > newest) newest = post.lastmod;
  }
  if (newest) {
    map.set('/blog/', newest);
    map.set('/', newest);
  }
  return map;
}

/** Sitemap serialize hook: add lastmod where a date is known. */
export function withLastmod(lastmodByPath) {
  return (item) => {
    const path = decodeURI(new URL(item.url).pathname);
    const lastmod = lastmodByPath.get(path);
    return lastmod ? { ...item, lastmod: lastmod.toISOString() } : item;
  };
}
