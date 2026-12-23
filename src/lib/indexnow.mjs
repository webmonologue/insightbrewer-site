// IndexNow: tell participating search engines (Naver, Bing, ...) which URLs changed.
// The key is public by design: it must be served at https://<host>/<key>.txt.
import { basename } from 'node:path';
import { collectLastmod, readPublishedPost } from './sitemap-lastmod.mjs';

export const INDEXNOW_KEY = 'b16996d5e0b351bc8c7e49a4339629dd';

// Naver's endpoint. Submissions are shared with every other IndexNow engine,
// so one endpoint is enough (https://www.indexnow.org/faq).
export const INDEXNOW_ENDPOINT = 'https://searchadvisor.naver.com/indexnow';

export const BLOG_DIR_PREFIX = 'src/content/blog/';

/** Absolute, percent-encoded URL for a site path. */
export function toAbsoluteUrl(site, path) {
  return new URL(path, site).href;
}

/** URLs to submit when the given repo-relative files were added or changed. */
export function urlsForChangedFiles(site, blogDir, changedFiles, now = new Date()) {
  const paths = [];
  for (const file of changedFiles) {
    if (!file.startsWith(BLOG_DIR_PREFIX)) continue;
    const name = file.slice(BLOG_DIR_PREFIX.length);
    if (name.includes('/') || name !== basename(name)) continue;
    const post = readPublishedPost(blogDir, name, now);
    if (post) paths.push(post.path);
  }
  // The home page and blog index list new posts, so refresh them too.
  if (paths.length > 0) paths.push('/blog/', '/');
  return [...new Set(paths)].map((path) => toAbsoluteUrl(site, path));
}

/** URLs for every published post plus the home page and blog index. */
export function allPublishedUrls(site, blogDir, now = new Date()) {
  return [...collectLastmod(blogDir, now).keys()].map((path) => toAbsoluteUrl(site, path));
}

/** JSON body for an IndexNow multi-URL POST. */
export function buildPayload(site, urls, key = INDEXNOW_KEY) {
  const origin = new URL(site);
  return {
    host: origin.host,
    key,
    keyLocation: toAbsoluteUrl(site, `/${key}.txt`),
    urlList: urls,
  };
}
