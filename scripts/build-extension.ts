/**
 * The same script as a browser extension, for Chrome and Firefox.
 *
 * The userscript build stays what it was; this builds `src/boot.ts` again with
 * `$` pointed at `extension/host.ts` instead of vite-plugin-monkey's client,
 * so `src/gm.ts` meets an extension where it used to meet Tampermonkey and
 * nothing else in `src/` knows. Then `extension/background.ts`, and a manifest
 * per browser around the two.
 *
 * Output goes to `build/extension/{chrome,firefox}`, which is not committed:
 * unlike `dist/`, nothing installs it straight from the repo. CI zips both and
 * attaches them to the release.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { slimJsQR } from './slim-jsqr.js';

const ROOT = resolve(import.meta.dir, '..');
const OUT = join(ROOT, 'build/extension');
const { version, description } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
  description?: string;
};

async function bundle(entry: string, file: string): Promise<void> {
  await build({
    configFile: false,
    root: ROOT,
    logLevel: 'warn',
    define: { __LT_VERSION__: JSON.stringify(version) },
    resolve: { alias: { $: join(ROOT, 'extension/host.ts') } },
    plugins: [slimJsQR()],
    build: {
      outDir: join(OUT, 'js'),
      emptyOutDir: false,
      // Read by store reviewers, like the userscript is by the people installing it.
      minify: false,
      target: 'es2022',
      lib: { entry: join(ROOT, entry), formats: ['iife'], name: 'LensTranslate', fileName: () => file },
    },
  });
}

rmSync(OUT, { recursive: true, force: true });
await bundle('src/boot.ts', 'content.js');
await bundle('extension/background.ts', 'background.js');

const icons = { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' };

/**
 * One manifest, two browsers. Chrome wants a service worker and warns about
 * keys it does not know; Firefox wants background scripts, an id, and since
 * 2025 a statement of what data leaves the browser - here the pictures, which
 * go to Google Lens, which is "website content".
 */
function manifest(browser: 'chrome' | 'firefox'): Record<string, unknown> {
  return {
    manifest_version: 3,
    name: 'Lens Translate',
    version,
    description:
      description ??
      'Translates the text inside pictures in place, the way Chromium\'s own Lens overlay draws it.',
    icons,
    action: { default_title: 'Lens Translate', default_icon: icons },
    background: browser === 'chrome' ? { service_worker: 'js/background.js' } : { scripts: ['js/background.js'] },
    permissions: ['storage', 'contextMenus', 'declarativeNetRequestWithHostAccess'],
    // Lens, and wherever a picture lives: a cross-origin image without CORS
    // headers has to be fetched again from its own host, which cannot be
    // known ahead of time. The userscript's `@connect *` is the same thing.
    host_permissions: ['<all_urls>'],
    content_scripts: [
      {
        matches: ['<all_urls>'],
        js: ['js/content.js'],
        run_at: 'document_idle',
        // Frames boot asleep (src/frame.ts) and wake only when page-sized with a picture.
        all_frames: true,
      },
    ],
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'lens-translate@bropines',
              strict_min_version: '128.0',
              data_collection_permissions: { required: ['websiteContent'] },
            },
            gecko_android: { strict_min_version: '128.0' },
          },
        }
      : { minimum_chrome_version: '111' }),
  };
}

for (const browser of ['chrome', 'firefox'] as const) {
  const dir = join(OUT, browser);
  mkdirSync(join(dir, 'icons'), { recursive: true });
  cpSync(join(OUT, 'js'), join(dir, 'js'), { recursive: true });
  for (const icon of Object.values(icons)) cpSync(join(ROOT, 'extension', icon), join(dir, icon));
  cpSync(join(ROOT, 'LICENSE'), join(dir, 'LICENSE'));
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(manifest(browser), null, 2)}\n`);
}
rmSync(join(OUT, 'js'), { recursive: true, force: true });
console.log(`build/extension/chrome and build/extension/firefox, version ${version}`);
