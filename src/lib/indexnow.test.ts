import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INDEXNOW_KEY, allPublishedUrls, buildPayload, urlsForChangedFiles } from './indexnow.mjs';

const site = 'https://insightbrewer.com';
const blogDir = fileURLToPath(new URL('../content/blog/', import.meta.url));

it('serves the key file from public/ with the key as its only content', () => {
  expect(INDEXNOW_KEY).toMatch(/^[a-f0-9]{32}$/);
  const file = readFileSync(new URL(`../../public/${INDEXNOW_KEY}.txt`, import.meta.url), 'utf8');
  expect(file.trim()).toBe(INDEXNOW_KEY);
});

it('maps changed blog files to encoded post URLs plus home and blog index', () => {
  const urls = urlsForChangedFiles(site, blogDir, ['src/content/blog/신호보다-맥락.md', 'README.md', 'src/pages/index.astro']);
  expect(urls).toEqual([
    `${site}${encodeURI('/blog/신호보다-맥락/')}`,
    `${site}/blog/`,
    `${site}/`,
  ]);
});

it('submits nothing when no blog post changed', () => {
  expect(urlsForChangedFiles(site, blogDir, ['README.md', 'public/robots.txt'])).toEqual([]);
});

it('lists every published post for a full submission', () => {
  const urls = allPublishedUrls(site, blogDir);
  expect(urls).toContain(`${site}${encodeURI('/blog/신호보다-맥락/')}`);
  expect(urls).toContain(`${site}/`);
  for (const url of urls) expect(url.startsWith(`${site}/`)).toBe(true);
});

it('builds an IndexNow payload for the site host', () => {
  const payload = buildPayload(site, [`${site}/`]);
  expect(payload).toEqual({
    host: 'insightbrewer.com',
    key: INDEXNOW_KEY,
    keyLocation: `${site}/${INDEXNOW_KEY}.txt`,
    urlList: [`${site}/`],
  });
});
