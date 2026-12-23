#!/usr/bin/env node
// Submit changed (or all) blog URLs to IndexNow after a deploy.
//
//   node scripts/indexnow.mjs --base <sha> --head <sha>   # posts changed between two commits
//   node scripts/indexnow.mjs --all                        # every published post
//   add --dry-run to print the payload without sending
//
// Before sending, it waits until the key file and each URL answer on the live site,
// so a submission never points engines at a page that is not deployed yet.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  BLOG_DIR_PREFIX,
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  allPublishedUrls,
  buildPayload,
  toAbsoluteUrl,
  urlsForChangedFiles,
} from '../src/lib/indexnow.mjs';

const SITE = 'https://insightbrewer.com';
const blogDir = fileURLToPath(new URL(`../${BLOG_DIR_PREFIX}`, import.meta.url));
const WAIT_TIMEOUT_MS = 5 * 60 * 1000;
const WAIT_INTERVAL_MS = 10 * 1000;

function parseArgs(argv) {
  const args = { all: false, dryRun: false, base: undefined, head: undefined };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') args.all = true;
    else if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--base') args.base = argv[++i];
    else if (arg === '--head') args.head = argv[++i];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function changedBlogFiles(base, head) {
  if (!base || /^0+$/.test(base)) {
    console.log('No previous commit to compare with; nothing to submit.');
    return [];
  }
  const out = execFileSync(
    'git',
    ['diff', '--name-only', '-z', '--diff-filter=AMR', base, head ?? 'HEAD', '--', BLOG_DIR_PREFIX],
    { encoding: 'utf8' },
  );
  return out.split('\0').filter(Boolean);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(url, check) {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  while (true) {
    try {
      const res = await fetch(url, { redirect: 'manual', headers: { 'cache-control': 'no-cache' } });
      if (res.status === 200 && (await check(res))) return true;
      console.log(`  waiting: ${url} -> ${res.status}`);
    } catch (error) {
      console.log(`  waiting: ${url} -> ${error.message}`);
    }
    if (Date.now() > deadline) return false;
    await sleep(WAIT_INTERVAL_MS);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const urls = args.all ? allPublishedUrls(SITE, blogDir) : urlsForChangedFiles(SITE, blogDir, changedBlogFiles(args.base, args.head));
  if (urls.length === 0) {
    console.log('No published post changed; skipping IndexNow.');
    return;
  }

  const payload = buildPayload(SITE, urls);
  if (args.dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const keyUrl = toAbsoluteUrl(SITE, `/${INDEXNOW_KEY}.txt`);
  const keyLive = await waitFor(keyUrl, async (res) => (await res.text()).trim() === INDEXNOW_KEY);
  if (!keyLive) throw new Error(`Key file is not live at ${keyUrl}`);

  const live = [];
  for (const url of urls) {
    if (await waitFor(url, async () => true)) live.push(url);
    else console.warn(`Skipping ${url}: not live yet.`);
  }
  if (live.length === 0) throw new Error('None of the URLs are live.');

  console.log(`Submitting ${live.length} URL(s) to ${INDEXNOW_ENDPOINT}`);
  for (const url of live) console.log(`  ${decodeURI(url)}`);
  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(buildPayload(SITE, live)),
  });
  const body = await res.text();
  console.log(`IndexNow response: ${res.status}${body ? ` ${body.slice(0, 500)}` : ''}`);
  if (res.status !== 200 && res.status !== 202) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
