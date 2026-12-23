// Copies src/ to dist/ and fills in the site's own address. No dependencies.
//   node build.mjs                       on Vercel, the address comes from the project's domain
//   SITE_URL=https://example.com node build.mjs
//   node build.mjs --single preview.html one self-contained file, for previews
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const here = import.meta.dirname, src = join(here, 'src'), dist = join(here, 'dist');
const single = process.argv.indexOf('--single');
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const url = (process.env.SITE_URL || (host && `https://${host}`) || '').replace(/\/+$/, '');
// The portrait is optional: without the file, the ID card shows the logo instead
const portrait = existsSync(join(src, 'img/sayef.webp'));
const photo = s => (portrait ? s : s.replace(/<img[^>]*img\/sayef\.webp[^>]*>\s*/g, '')).replaceAll('__PHOTO__', portrait ? 'sayef.webp' : 'share.png');
const date = new Date().toISOString().slice(0, 10);

if (single > -1) {
  const type = { '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
  const data = f => `data:${type[extname(f)]};base64,${readFileSync(join(src, f)).toString('base64')}`;
  const css = readFileSync(join(src, 'style.css'), 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(${data(f)})`);
  const html = photo(readFileSync(join(src, 'index.html'), 'utf8'))
    .replace(/<link rel="(canonical|preload|apple-touch-icon)"[^>]*>\n/g, '')
    .replace(/<meta (property|name)="(og|twitter|profile|robots)[^>]*>\n/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n/, '')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
    .replace('<script src="main.js"></script>', () => `<script>${readFileSync(join(src, 'main.js'), 'utf8')}</script>`)
    .replace(/(src|href)="(img\/[^"]+)"/g, (_, a, f) => `${a}="${data(f)}"`);
  writeFileSync(process.argv[single + 1], html);
} else {
  if (!/^https:\/\/[^/]+/.test(url)) throw new Error('Set SITE_URL to the site address, for example SITE_URL=https://example.com');
  rmSync(dist, { recursive: true, force: true });
  cpSync(src, dist, { recursive: true });
  for (const f of readdirSync(dist)) if (/\.(html|txt|xml)$/.test(f)) {
    const p = join(dist, f);
    writeFileSync(p, photo(readFileSync(p, 'utf8')).replaceAll('__SITE_URL__', url).replaceAll('__BUILD_DATE__', date));
  }
  console.log(`Built for ${url}`);
}
