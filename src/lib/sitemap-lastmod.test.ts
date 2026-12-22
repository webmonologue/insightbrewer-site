import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { collectLastmod, withLastmod } from './sitemap-lastmod.mjs';

const blogDir = fileURLToPath(new URL('../content/blog/', import.meta.url));

it('uses updatedDate when newer than pubDate, else pubDate', () => {
  const map = collectLastmod(blogDir);
  expect(map.get('/blog/신호보다-맥락/')?.toISOString()).toBe(new Date('2026-09-14').toISOString());
  for (const [path, date] of map) {
    expect(path.startsWith('/')).toBe(true);
    expect(Number.isFinite(date.valueOf())).toBe(true);
  }
  expect(map.get('/blog/')).toEqual(map.get('/'));
});

it('adds lastmod only to known paths', () => {
  const serialize = withLastmod(new Map([['/blog/신호보다-맥락/', new Date('2026-09-14')]]));
  const known = serialize({ url: `https://insightbrewer.com${encodeURI('/blog/신호보다-맥락/')}` });
  expect(known.lastmod).toBe('2026-09-14T00:00:00.000Z');
  expect(serialize({ url: 'https://insightbrewer.com/contact/' }).lastmod).toBeUndefined();
});

it('writes lastmod for every published article in the built sitemap', () => {
  const sitemap = readFileSync(new URL('../../dist/client/sitemap-0.xml', import.meta.url), 'utf8');
  const articles = sitemap.match(/<url><loc>[^<]*\/blog\/[^<]+\/<\/loc>[^]*?<\/url>/g) ?? [];
  expect(articles.length).toBeGreaterThan(0);
  for (const entry of articles) expect(entry).toContain('<lastmod>');
});
