// Produce a read-only GitHub Pages snapshot from the app's public server-rendered pages.
// No admin credentials, private runtime data, or external storage are used.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const origin = process.env.SNAPSHOT_ORIGIN || 'http://127.0.0.1:3100';
const base = '/' + (process.env.GITHUB_REPOSITORY?.split('/')[1] || 'NewRazi');
const out = 'pages-output';
const queue = ['/fa/portfolio', '/fa/academy', '/en/portfolio', '/en/academy'];
const seen = new Set();
const pages = [];
const allowed = /^\/(fa|en)\/(portfolio|academy)(?:\/[a-zA-Z0-9_-]+)?\/?$/;

function localUrl(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return value;
  if (value.startsWith('/_next/image?')) {
    const target = new URL(value, origin).searchParams.get('url');
    return target?.startsWith('/') && !target.startsWith('//') ? base + target : target || '';
  }
  if (/^\/(?:fa|en)\/(?:login|signup)|^\/admin|^\/api\//.test(value)) return '#static-notice';
  return base + value;
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp('public', out, { recursive: true, filter: (src) => !src.endsWith('/sw.js') });
while (queue.length) {
  const route = queue.shift();
  if (seen.has(route)) continue;
  seen.add(route);
  if (seen.size > 200) throw new Error('Too many pages discovered');
  const response = await fetch(origin + route);
  if (response.status === 404) { console.warn('Skipping missing page', route); continue; }
  if (!response.ok) throw new Error(`${route}: HTTP ${response.status}`);
  const html = await response.text();
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: origin + route });
  const { document } = dom.window;
  // React streamed Suspense boundaries are completed by these small inline scripts.
  // Never run Next's client bundles or the application code in the snapshot.
  for (const script of document.querySelectorAll('script')) {
    const text = script.textContent.trim();
    if (!script.src && /^(?:\$RB=|\$RS=|\$RS\(|\$RC\()/.test(text)) dom.window.eval(text);
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
  for (const script of document.querySelectorAll('script')) script.remove();
  for (const link of document.querySelectorAll('a[href]')) {
    const path = link.getAttribute('href').split(/[?#]/)[0];
    if (allowed.test(path) && !seen.has(path)) queue.push(path);
  }
  for (const el of document.querySelectorAll('[href], [src], [poster], [srcset], [imagesrcset]')) {
    for (const name of ['href', 'src', 'poster']) if (el.hasAttribute(name)) el.setAttribute(name, localUrl(el.getAttribute(name)));
    for (const name of ['srcset', 'imagesrcset']) if (el.hasAttribute(name)) {
      const value = el.getAttribute(name).split(',').map((part) => {
        const match = part.trim().match(/^(\S+)(.*)$/);
        return match ? localUrl(match[1]) + match[2] : '';
      }).join(', ');
      el.setAttribute(name, value);
    }
  }
  for (const el of document.querySelectorAll('[style]')) {
    el.setAttribute('style', el.getAttribute('style').replace(/url\((["']?)(\/(?!\/)[^)'"]+)\1\)/g, (_, quote, url) => `url(${quote}${localUrl(url)}${quote})`));
  }
  for (const el of document.querySelectorAll('link[rel="preload"][as="script"], link[rel="modulepreload"], link[rel="manifest"]')) el.remove();
  const fa = route.startsWith('/fa/');
  const nav = document.createElement('nav');
  nav.id = 'static-notice';
  nav.setAttribute('style', 'position:relative;z-index:9999;padding:10px 16px;background:#241e1b;color:white;text-align:center;font:14px sans-serif;line-height:1.8');
  nav.innerHTML = fa
    ? `نسخهٔ نمایشی ایستا · ورود و پنل مدیریت فعال نیست <span style="margin:0 1em">|</span> <a style="color:white;text-decoration:underline" href="${base}/fa/portfolio/">پورتفولیو</a> · <a style="color:white;text-decoration:underline" href="${base}/fa/academy/">آکادمی</a> · <a style="color:white;text-decoration:underline" href="${base}/en/portfolio/">English</a>`
    : `Static preview · Sign-in and admin are unavailable <span style="margin:0 1em">|</span> <a style="color:white;text-decoration:underline" href="${base}/en/portfolio/">Portfolio</a> · <a style="color:white;text-decoration:underline" href="${base}/en/academy/">Academy</a> · <a style="color:white;text-decoration:underline" href="${base}/fa/portfolio/">فارسی</a>`;
  document.body.prepend(nav);
  const dest = join(out, route, 'index.html');
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, '<!DOCTYPE html>\n' + document.documentElement.outerHTML);
  pages.push(route);
  dom.window.close();
}
await mkdir(join(out, '_next'), { recursive: true });
for (const folder of ['css', 'media']) {
  try {
    await cp(join('dist/.next/static', folder), join(out, '_next/static', folder), { recursive: true });
  } catch (error) {
    if (folder !== 'media' || error.code !== 'ENOENT') throw error;
  }
}
// CSS emitted by Next uses root-relative font/media URLs, which need the Pages prefix.
async function fixCss(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await fixCss(path);
    else if (path.endsWith('.css')) {
      const css = await readFile(path, 'utf8');
      await writeFile(path, css.replaceAll('/_next/static/', `${base}/_next/static/`).replaceAll('/fonts/', `${base}/fonts/`).replaceAll('/images/', `${base}/images/`));
    }
  }
}
await fixCss(join(out, '_next/static'));
await writeFile(join(out, 'index.html'), `<!doctype html><html lang="fa"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${base}/fa/portfolio/"><a href="${base}/fa/portfolio/">ورود به سایت</a></html>`);
await writeFile(join(out, '.nojekyll'), '');
console.log(`Generated ${pages.length} static pages: ${pages.join(', ')}`);
