/**
 * The engine must not import the application.
 *
 * `src/engine.ts` is what a second consumer installs, and the thing that makes
 * it installable is negative: nothing reachable from it may touch `$`, a GM
 * function, the settings store or our own UI. That property held exactly once,
 * on the day it was arranged. Three imports had already crossed the line
 * before anyone looked - a detector that knew our shadow host's id, the same
 * detector reaching into the renderer for our cover marker, and the DOM
 * renderer drawing its layer into our settings panel's shadow root - and each
 * was a one-line convenience at the time.
 *
 * So it is checked rather than intended. This walks the import closure of the
 * entry point and fails if it reaches anything above the line, which is a
 * build error the moment such an import is written rather than a surprise for
 * whoever tries to reuse this next.
 *
 * Two more rules are about the whole tree rather than the engine's closure,
 * because they are the same kind of decay:
 *
 * - **A host function is called from gm.ts and nowhere else.** `GM_*`, `GM.*`
 *   and `unsafeWindow` differ between userscript hosts, and every difference is
 *   settled in that one file by feature detection. A direct call elsewhere
 *   works on the host it was written on and is a TypeError on the next - which
 *   is how the end of main.ts once aborted on a host with no menu. Nothing
 *   outside it may even import `$`, the module those names come from.
 * - **No dynamic `import()`.** The bundle is a single file, and the import walk
 *   above only follows static specifiers, so a dynamic one would be a module
 *   the closure check never looks at.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, posix, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const ENTRY = 'src/engine.ts';

/** Modules that are this userscript's own, and may never be reached from the entry. */
const APPLICATION = [
  'src/boot.ts',
  'src/main.ts',
  'src/frame.ts',
  'src/offer.ts',
  'src/qr.ts',
  'src/gm.ts',
  'src/settings.ts',
  'src/languages.ts',
  'src/diagnose.ts',
  'src/state.ts',
  'src/version.ts',
  'src/i18n/',
  'src/ui/',
];

/** Every `from '...'` and bare `import '...'`, which is all this file needs to see. */
function importsOf(source: string): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)) {
    if (match[1]) found.push(match[1]);
  }
  return found;
}

const visited = new Set<string>();
const problems: string[] = [];

function visit(file: string, via: string[]): void {
  if (visited.has(file)) return;
  visited.add(file);

  const offence = APPLICATION.find((path) => file === path || file.startsWith(path));
  if (offence) {
    problems.push(`${file} is the application, reached by ${[...via, file].join(' -> ')}`);
    return;
  }

  let source: string;
  try {
    source = readFileSync(resolve(ROOT, file), 'utf8');
  } catch {
    problems.push(`${file} does not exist, imported by ${via[via.length - 1] ?? ENTRY}`);
    return;
  }

  for (const specifier of importsOf(source)) {
    if (!specifier.startsWith('.')) {
      // A bare specifier in the engine is either `$` - the userscript host,
      // which is the whole thing this boundary exists to keep out - or a
      // dependency a consumer would have to install to use it.
      problems.push(`${file} imports '${specifier}', which is not part of the engine`);
      continue;
    }
    // Written as the runtime path, which TypeScript resolves back to source.
    const target = specifier.replace(/\.js$/, '.ts').replace(/\?raw$/, '');
    visit(posix.normalize(relative(ROOT, resolve(dirname(resolve(ROOT, file)), target))
      .split('\\').join('/')), [...via, file]);
  }
}

visit(ENTRY, []);

// --- Rules about the whole tree ---------------------------------------------

/** The one file allowed to talk to the userscript host. */
const HOST_FILE = 'src/gm.ts';

function sourcesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(resolve(ROOT, dir), { withFileTypes: true })) {
    const path = posix.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourcesUnder(path));
    else if (entry.name.endsWith('.ts')) out.push(path);
  }
  return out;
}

/**
 * Names that only exist because a userscript host put them there.
 *
 * Looked for in the transpiled output, which has lost its comments and types,
 * and with string literals skipped: a comment explaining why `GM_xmlhttpRequest`
 * is wrapped is not a call to it, and neither is the word in an error message.
 * The string patterns do not cross a line, so a quote inside a regular
 * expression cannot swallow the code after it.
 */
const HOST_NAME =
  /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|(?<![\w$])(GM_\w+|GM|unsafeWindow)(?![\w$])/g;

const transpiler = new Bun.Transpiler({ loader: 'ts' });

for (const file of sourcesUnder('src')) {
  const source = readFileSync(resolve(ROOT, file), 'utf8');

  for (const { kind, path } of transpiler.scan(source).imports) {
    if (kind === 'dynamic-import') {
      problems.push(
        `${file} has a dynamic import${path ? ` of '${path}'` : ''}, which no check here follows`
      );
    }
    if (path === '$' && file !== HOST_FILE) {
      problems.push(`${file} imports '$'; only ${HOST_FILE} may talk to the userscript host`);
    }
  }

  if (file === HOST_FILE) continue;
  const used = new Set<string>();
  for (const match of transpiler.transformSync(source).matchAll(HOST_NAME)) {
    if (match[1]) used.add(match[1]);
  }
  for (const name of used) {
    problems.push(`${file} uses ${name}; host functions belong in ${HOST_FILE}, behind a feature test`);
  }
}

if (problems.length > 0) {
  console.error('The layering is broken:\n');
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(
    '\nThe engine is what another script installs and cannot depend on this one;' +
      `\nthe userscript host is something only ${HOST_FILE} may know about.`
  );
  process.exit(1);
}

console.log(`layers clean: ${visited.size} modules reachable from ${ENTRY}, host confined to ${HOST_FILE}`);
