#!/usr/bin/env node
import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import pixelmatch from 'pixelmatch';
import pngjs from 'pngjs';

const { PNG } = pngjs;

const USAGE = `Usage:
  node scripts/recon.mjs --target <prototype dir> [--out <dir>] [--previous <recon dir>]
    [--entry index.html] [--max-pages 25]

Crawls a static prototype with Playwright and writes recon.json, recon.md,
screenshots at 390/768/1440 and one ARIA snapshot per page. With --previous it
also writes visual diffs against an earlier recon directory.`;

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};

const targetArg = flag('target');
if (!targetArg) {
  console.error(USAGE);
  process.exit(2);
}

const target = resolve(targetArg);
if (!existsSync(target) || !statSync(target).isDirectory()) {
  console.error(`Target is not a directory: ${target}`);
  process.exit(2);
}

const out = resolve(flag('out', join(target, '..', 'recon')));
const previous = flag('previous') ? resolve(flag('previous')) : null;
const entry = flag('entry', 'index.html');
const maxPages = Number(flag('max-pages', 25));
const viewports = [1440, 768, 390];

const screenshotsDir = join(out, 'screenshots');
const a11yDir = join(out, 'a11y');
const diffDir = join(out, 'screenshots-diff');
mkdirSync(screenshotsDir, { recursive: true });
mkdirSync(a11yDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

function startServer(root) {
  return new Promise((resolvePromise, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        let file = resolve(root, `.${pathname}`);
        if (file !== root && !file.startsWith(root + sep)) {
          res.writeHead(403);
          res.end('forbidden');
          return;
        }
        if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
        if (!existsSync(file) || !statSync(file).isFile()) {
          res.writeHead(404);
          res.end('not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        createReadStream(file).pipe(res);
      } catch (error) {
        res.writeHead(500);
        res.end(String(error));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolvePromise({ server, base: `http://127.0.0.1:${server.address().port}/` });
    });
  });
}

function normalizeUrl(value) {
  const url = new URL(value);
  url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  return url.href;
}

function slugFor(value) {
  const pathname = new URL(value).pathname;
  const clean = pathname.replace(/^\/+|\/+$/g, '') || 'index';
  return (
    clean
      .replace(/\.html?$/i, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '') || 'index'
  );
}

const round2 = (value) => Math.round(value * 100) / 100;

function walkPngs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .filter((file) => String(file).toLowerCase().endsWith('.png'))
    .map((file) => String(file).replaceAll('\\', '/'));
}

function visualDiff(outDir, previousDir) {
  if (!previousDir || !existsSync(previousDir)) return [];
  const diffs = [];
  const previousShots = walkPngs(join(previousDir, 'screenshots'));
  for (const file of previousShots) {
    const before = join(previousDir, 'screenshots', file);
    const after = join(outDir, 'screenshots', file);
    if (!existsSync(after)) {
      diffs.push({ file, status: 'missing-after' });
      continue;
    }
    const a = PNG.sync.read(readFileSync(before));
    const b = PNG.sync.read(readFileSync(after));
    if (a.width !== b.width || a.height !== b.height) {
      diffs.push({ file, status: 'size-changed', before: `${a.width}x${a.height}`, after: `${b.width}x${b.height}` });
      continue;
    }
    const diff = new PNG({ width: a.width, height: a.height });
    const pixels = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.15 });
    const diffPath = join(diffDir, file);
    mkdirSync(join(diffPath, '..'), { recursive: true });
    writeFileSync(diffPath, PNG.sync.write(diff));
    diffs.push({
      file,
      status: 'compared',
      diffPixels: pixels,
      totalPixels: a.width * a.height,
      diffRatio: Math.round((pixels / (a.width * a.height)) * 10000) / 10000,
    });
  }
  return diffs;
}

const { server, base } = await startServer(target);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });

const startUrl = normalizeUrl(new URL(entry, base).href);
const origin = new URL(base).origin;
const queue = [startUrl];
const discovered = new Set(queue);
const pages = [];
const pageIds = new Map();

async function inspectPage(url) {
  const page = await context.newPage();
  const consoleMessages = [];
  const pageErrors = [];
  const failedRequests = [];
  const badResponses = [];

  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      consoleMessages.push({ type: message.type(), text: message.text().slice(0, 500) });
    }
  });
  page.on('pageerror', (error) => pageErrors.push(String(error).slice(0, 500)));
  page.on('requestfailed', (request) => {
    failedRequests.push({ url: request.url(), failure: request.failure()?.errorText ?? 'unknown' });
  });
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push({ url: response.url(), status: response.status() });
  });

  const record = {
    url,
    slug: slugFor(url),
    status: 'ok',
    title: '',
    lang: '',
    counts: {},
    headings: [],
    links: [],
    images: [],
    controls: [],
    unnamedControls: [],
    forms: [],
    landmarks: [],
    inertAnchors: [],
    imagesMissingAlt: 0,
    brokenImages: 0,
    text: '',
    ids: [],
    console: consoleMessages,
    pageErrors,
    failedRequests,
    badResponses,
    axe: { violations: [], error: null },
    ariaSnapshot: '',
    focusOrder: [],
    viewports: {},
  };

  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(500);
  } catch (error) {
    record.status = 'navigation-error';
    record.error = String(error).slice(0, 500);
    await page.close();
    return record;
  }

  const data = await page.evaluate(() => {
    const text = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    const accessibleName = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria) return aria.trim();
      const labelledby = el.getAttribute('aria-labelledby');
      if (labelledby) {
        const ref = document.getElementById(labelledby);
        if (ref) return text(ref);
      }
      if (el.labels && el.labels.length) return text(el.labels[0]);
      if (el.getAttribute('alt')) return el.getAttribute('alt').trim();
      if (el.getAttribute('title')) return el.getAttribute('title').trim();
      if (el.getAttribute('placeholder')) return el.getAttribute('placeholder').trim();
      return text(el);
    };
    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .map((heading) => ({ level: Number(heading.tagName[1]), text: text(heading) }))
      .filter((heading) => heading.text);
    const links = [...document.querySelectorAll('a[href]')].map((anchor) => ({
      href: anchor.href,
      text: text(anchor),
      aria: anchor.getAttribute('aria-label') || '',
    }));
    const images = [...document.querySelectorAll('img')].map((image) => ({
      src: image.currentSrc || image.src,
      alt: image.getAttribute('alt'),
      hasAlt: image.hasAttribute('alt'),
      loaded: image.complete && image.naturalWidth > 0,
    }));
    const controls = [...document.querySelectorAll('button,input,select,textarea,[role=button],[role=link]')].map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type') || '',
      name: accessibleName(el).slice(0, 120),
      disabled: Boolean(el.disabled),
      href: el.getAttribute('href') || '',
      onclick: el.hasAttribute('onclick'),
      inForm: Boolean(el.closest('form')),
      text: text(el).slice(0, 120),
    }));
    const forms = [...document.querySelectorAll('form')].map((form) => ({
      action: form.getAttribute('action') || '',
      method: (form.getAttribute('method') || 'get').toLowerCase(),
      fields: [...form.querySelectorAll('input,select,textarea')].map((el) => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type') || '',
        name: el.getAttribute('name') || '',
        label: accessibleName(el).slice(0, 120),
        required: Boolean(el.required),
        placeholder: el.getAttribute('placeholder') || '',
        autocomplete: el.getAttribute('autocomplete') || '',
      })),
      buttons: [...form.querySelectorAll('button,[type=submit]')].map((button) => ({
        text: text(button).slice(0, 120),
        type: button.getAttribute('type') || 'submit',
      })),
    }));
    const landmarks = [...document.querySelectorAll('header,nav,main,footer,aside,[role]')].map((el) => ({
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role') || '',
      label: el.getAttribute('aria-label') || '',
    }));
    const inertAnchors = links.filter(
      (link) => link.href.endsWith('#') || link.href.startsWith('javascript:') || link.href === '',
    );
    const bodyText = (document.body.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
    return {
      title: document.title,
      lang: document.documentElement.lang || '',
      headings,
      links,
      images,
      controls,
      forms,
      landmarks,
      inertAnchors,
      imagesMissingAlt: images.filter((image) => !image.hasAlt).length,
      brokenImages: images.filter((image) => !image.loaded).length,
      text: bodyText,
      ids: [...document.querySelectorAll('[id]')].map((el) => el.id),
      counts: {
        links: links.length,
        buttons: controls.filter((control) => control.tag === 'button').length,
        inputs: controls.filter((control) => ['input', 'select', 'textarea'].includes(control.tag)).length,
        images: images.length,
        headings: headings.length,
        forms: forms.length,
        words: bodyText.split(/\s+/).filter(Boolean).length,
      },
    };
  });

  Object.assign(record, data);
  record.unnamedControls = data.controls.filter((control) => !control.name && !['input', 'select', 'textarea'].includes(control.tag));
  pageIds.set(new URL(url).pathname, new Set(data.ids));

  try {
    const axe = await new AxeBuilder({ page }).analyze();
    record.axe.violations = axe.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      description: violation.description,
      nodes: violation.nodes.slice(0, 5).map((node) => ({
        target: node.target,
        html: String(node.html).slice(0, 300),
        failureSummary: node.failureSummary,
      })),
    }));
  } catch (error) {
    record.axe.error = String(error).slice(0, 500);
  }

  try {
    record.ariaSnapshot = await page.locator('body').ariaSnapshot();
  } catch (error) {
    record.ariaSnapshot = `ARIA snapshot unavailable: ${String(error).slice(0, 200)}`;
  }

  for (const width of viewports) {
    const height = width === 390 ? 844 : width === 768 ? 1024 : 900;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => {
      const hasOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        hasOverflow,
        offenders: hasOverflow
          ? [...document.querySelectorAll('body *')]
              .filter((el) => {
                const rect = el.getBoundingClientRect();
                return rect.width > 0 && (rect.right > window.innerWidth + 1 || rect.left < -1);
              })
              .slice(0, 10)
              .map((el) => ({
                tag: el.tagName.toLowerCase(),
                cls: String(el.className?.baseVal ?? el.className ?? '').slice(0, 80),
                right: Math.round(el.getBoundingClientRect().right),
              }))
          : [],
      };
    });
    const shotName = `${record.slug}@${width}.png`;
    await page.screenshot({ path: join(screenshotsDir, shotName), fullPage: true });
    record.viewports[width] = { ...overflow, screenshot: `screenshots/${shotName}` };
  }

  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => document.body.focus());
    for (let index = 0; index < 15; index += 1) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        return {
          tag: el.tagName.toLowerCase(),
          name: (
            el.getAttribute('aria-label') ||
            el.innerText ||
            el.getAttribute('placeholder') ||
            el.getAttribute('name') ||
            ''
          )
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80),
          id: el.id || '',
        };
      });
      if (!focused) break;
      record.focusOrder.push(focused);
    }
  } catch {
    // Focus traversal is best effort.
  }

  writeFileSync(join(a11yDir, `${record.slug}.yml`), `${record.ariaSnapshot}\n`);
  await page.close();
  return record;
}

while (queue.length > 0 && pages.length < maxPages) {
  const url = queue.shift();
  const page = await inspectPage(url);
  pages.push(page);
  for (const link of page.links ?? []) {
    try {
      const next = normalizeUrl(link.href);
      if (new URL(next).origin !== origin) continue;
      if (!discovered.has(next)) {
        discovered.add(next);
        queue.push(next);
      }
    } catch {
      // Ignore malformed URLs.
    }
  }
}

// Broken internal links and anchors, checked against the still-running local server.
const brokenLinks = [];
const brokenAnchors = [];
const checkedLinks = new Set();
for (const page of pages) {
  for (const link of page.links ?? []) {
    let url;
    try {
      url = new URL(link.href);
    } catch {
      continue;
    }
    if (url.origin !== origin) continue;
    const clean = normalizeUrl(url.href);
    if (!checkedLinks.has(clean)) {
      checkedLinks.add(clean);
      try {
        const response = await fetch(clean);
        if (response.status >= 400) brokenLinks.push({ from: page.url, to: clean, status: response.status });
      } catch (error) {
        brokenLinks.push({ from: page.url, to: clean, status: 'fetch-error' });
      }
    }
    if (url.hash && url.hash.length > 1) {
      const targetPath = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname;
      const ids = pageIds.get(targetPath);
      if (ids && !ids.has(decodeURIComponent(url.hash.slice(1)))) {
        brokenAnchors.push({ from: page.url, to: url.href });
      }
    }
  }
}

await context.close();
await browser.close();
await new Promise((resolvePromise) => server.close(resolvePromise));

const diffs = visualDiff(out, previous);

const summary = {
  pages: pages.length,
  navigationErrors: pages.filter((page) => page.status !== 'ok').length,
  axeViolations: pages.reduce((sum, page) => sum + page.axe.violations.length, 0),
  consoleErrors: pages.reduce(
    (sum, page) => sum + page.console.filter((message) => message.type === 'error').length,
    0,
  ),
  failedRequests: pages.reduce((sum, page) => sum + page.failedRequests.length, 0),
  badResponses: pages.reduce((sum, page) => sum + page.badResponses.length, 0),
  brokenLinks: brokenLinks.length,
  brokenAnchors: brokenAnchors.length,
  overflowPages: pages.filter((page) => Object.values(page.viewports).some((viewport) => viewport.hasOverflow)).length,
  imagesMissingAlt: pages.reduce((sum, page) => sum + page.imagesMissingAlt, 0),
  brokenImages: pages.reduce((sum, page) => sum + page.brokenImages, 0),
  unnamedControls: pages.reduce((sum, page) => sum + page.unnamedControls.length, 0),
  inertAnchors: pages.reduce((sum, page) => sum + page.inertAnchors.length, 0),
  forms: pages.reduce((sum, page) => sum + page.forms.length, 0),
  visualDiffFiles: diffs.filter((diff) => diff.status === 'compared').length,
};

const result = {
  generatedAt: new Date().toISOString(),
  target,
  base,
  entry,
  previous,
  summary,
  brokenLinks,
  brokenAnchors,
  visualDiff: diffs,
  pages,
};

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'recon.json'), `${JSON.stringify(result, null, 2)}\n`);

const md = [];
md.push(`# Recon - ${relative(process.cwd(), target) || target}`);
md.push('');
md.push(`Generated: ${result.generatedAt}`);
md.push('');
md.push('## Summary');
md.push('');
for (const [key, value] of Object.entries(summary)) md.push(`- ${key}: ${value}`);
md.push('');
md.push('## Pages');
md.push('');
md.push('| Page | Title | Words | Links | Forms | Axe | Overflow (390/768/1440) | Console errors |');
md.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const page of pages) {
  const overflow = viewports.map((width) => (page.viewports[width]?.hasOverflow ? 'yes' : 'no')).join('/');
  const consoleErrors = page.console.filter((message) => message.type === 'error').length;
  md.push(
    `| ${new URL(page.url).pathname} | ${String(page.title).replace(/\|/g, '\\|')} | ${page.counts.words ?? 0} | ${page.counts.links ?? 0} | ${page.counts.forms ?? 0} | ${page.axe.violations.length} | ${overflow} | ${consoleErrors} |`,
  );
}
md.push('');
if (brokenLinks.length || brokenAnchors.length) {
  md.push('## Broken links and anchors');
  md.push('');
  for (const link of brokenLinks) md.push(`- ${link.from} -> ${link.to} (${link.status})`);
  for (const anchor of brokenAnchors) md.push(`- ${anchor.from} -> ${anchor.to} (missing anchor)`);
  md.push('');
}
const violations = pages.flatMap((page) => page.axe.violations.map((violation) => ({ page: page.slug, ...violation })));
if (violations.length) {
  md.push('## Accessibility violations');
  md.push('');
  md.push('| Page | Rule | Impact | Help | Nodes |');
  md.push('| --- | --- | --- | --- | --- |');
  for (const violation of violations) {
    md.push(`| ${violation.page} | ${violation.id} | ${violation.impact ?? ''} | ${String(violation.help).replace(/\|/g, '\\|')} | ${violation.nodes.length} |`);
  }
  md.push('');
}
if (diffs.length) {
  md.push('## Visual diff against previous round');
  md.push('');
  md.push('| Screenshot | Status | Diff | Ratio |');
  md.push('| --- | --- | --- | --- |');
  for (const diff of diffs) {
    md.push(`| ${diff.file} | ${diff.status} | ${diff.diffPixels ?? ''} | ${diff.diffRatio ?? ''} |`);
  }
  md.push('');
}

writeFileSync(join(out, 'recon.md'), `${md.join('\n')}\n`);

console.log(`Recon written to ${out}`);
console.log(JSON.stringify(summary, null, 2));
