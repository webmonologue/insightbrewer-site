// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import { unified } from '@astrojs/markdown-remark';
import remarkCjkFriendly from 'remark-cjk-friendly/parseOnly';
import rehypeArticleTables from './src/lib/rehype-article-tables.mjs';
import { fileURLToPath } from 'node:url';
import { collectLastmod, withLastmod } from './src/lib/sitemap-lastmod.mjs';

const lastmodByPath = collectLastmod(fileURLToPath(new URL('./src/content/blog/', import.meta.url)));

// https://astro.build/config
export default defineConfig({
  site: 'https://insightbrewer.com',
  integrations: [sitemap({ serialize: withLastmod(lastmodByPath) })],
  adapter: cloudflare(),
  // Sätteri does not run micromark syntax extensions. Parse CJK emphasis
  // before building the AST, without rewriting approved prose or HTML.
  markdown: { processor: unified({ remarkPlugins: [remarkCjkFriendly], rehypePlugins: [rehypeArticleTables] }) },
});