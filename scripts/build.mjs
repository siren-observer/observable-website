import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const root = process.cwd();
const sourceDir = join(root, 'src');
const outputDir = join(root, 'dist');
const brandAssetsBaseUrl = (process.env.BRAND_ASSETS_BASE_URL || 'https://brand-assets.re8ch.com').replace(/\/+$/, '');
const siteUrl = (process.env.SITE_URL || 'https://observable.re8ch.com').replace(/\/+$/, '');
const textExtensions = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.svg']);

function rewriteTree(dir) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      rewriteTree(fullPath);
      continue;
    }

    if (!textExtensions.has(extname(entry).toLowerCase())) continue;

    const rewritten = readFileSync(fullPath, 'utf8')
      .split('__BRAND_ASSETS_BASE_URL__').join(brandAssetsBaseUrl)
      .split('__SITE_URL__').join(siteUrl);

    writeFileSync(fullPath, rewritten, 'utf8');
  }
}

rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });
cpSync(sourceDir, outputDir, {
  recursive: true,
  filter: (source) => !source.endsWith('.gitkeep'),
});
rewriteTree(outputDir);

console.log(`Built global site into ${outputDir}`);
