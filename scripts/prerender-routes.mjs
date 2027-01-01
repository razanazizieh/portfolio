#!/usr/bin/env node

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const distDir = path.join(rootDir, 'dist');
const indexPath = path.join(distDir, 'index.html');

function resolveDataFile(relPath) {
  const candidates = [
    path.join(rootDir, relPath),
    path.join(rootDir, 'src', relPath),
    path.join(rootDir, 'data', path.basename(relPath)),
  ];

  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  throw new Error(`Could not find data file ${relPath}. Checked: ${candidates.join(', ')}`);
}

function extractSlugs(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const regex = /slug:\s*["']([^"']+)["']/g;
  const slugs = [];
  let match;
  while ((match = regex.exec(content)) !== null) {
    if (!slugs.includes(match[1])) {
      slugs.push(match[1]);
    }
  }
  return slugs;
}

try {
  if (!fs.existsSync(indexPath)) {
    console.error('✖ dist/index.html not found. Run vite build before prerendering routes.');
    process.exit(1);
  }

  const projectsFile = resolveDataFile('data/projects.ts');
  const journalFile = resolveDataFile('data/journal.ts');

  const projectSlugs = extractSlugs(projectsFile);
  const journalSlugs = extractSlugs(journalFile);

  const routes = [
    'work',
    ...projectSlugs.map((slug) => `work/${slug}`),
    'journal',
    ...journalSlugs.map((slug) => `journal/${slug}`),
    'privacy',
  ];

  console.log(`Prerendering ${routes.length} deep routes for GitHub Pages...`);

  for (const route of routes) {
    const routeDir = path.join(distDir, route);
    fs.mkdirSync(routeDir, { recursive: true });
    const targetFile = path.join(routeDir, 'index.html');
    fs.copyFileSync(indexPath, targetFile);
    console.log(`  ✓ dist/${route}/index.html`);
  }

  // Ensure sitemap.xml lists exactly these routes and the home page
  const baseUrl = 'https://razanazizieh.github.io/portfolio/';
  const sitemapUrls = [
    { loc: baseUrl, priority: '1.0', changefreq: 'monthly' },
    ...routes.map((r) => {
      const loc = `${baseUrl}${r}`;
      let priority = '0.8';
      let changefreq = 'monthly';
      if (r === 'privacy') {
        priority = '0.5';
        changefreq = 'yearly';
      } else if (r.startsWith('journal/')) {
        priority = '0.7';
      }
      return { loc, priority, changefreq };
    }),
  ];

  const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  // Sync to both dist and public
  const publicSitemap = path.join(rootDir, 'public', 'sitemap.xml');
  const distSitemap = path.join(distDir, 'sitemap.xml');
  fs.writeFileSync(publicSitemap, sitemapContent, 'utf8');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(distSitemap, sitemapContent, 'utf8');
  }

  console.log(`✓ Generated ${routes.length} deep routes and synchronized sitemap.xml with ${sitemapUrls.length} URLs.`);
} catch (error) {
  console.error('✖ Error during route prerendering:', error);
  process.exit(1);
}
