import { mkdir, copyFile } from 'node:fs/promises';
import { build } from 'esbuild';

await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'app.js', 'pricing.js', 'search.js', 'catalog.js', 'styles.css', 'catalogue-traversees.csv']) {
  await copyFile(file, `dist/${file}`);
}
await build({ entryPoints: ['marketplace-client.mjs'], bundle: true, minify: true,
  platform: 'browser', format: 'iife', target: 'es2022', outfile: 'dist/marketplace-client.js' });
