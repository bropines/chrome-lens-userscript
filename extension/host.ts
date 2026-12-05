/**
 * The userscript host, as a browser extension provides it.
 *
 * The extension build aliases `$` to this file, so `src/gm.ts` - the one
 * module that talks to a host - runs unchanged against it. It feature-tests
 * every call already, which is what lets this file publish only what an
 * extension does well and leave the rest undefined:
 *
 * - **Requests** go to the background worker. A content script's own fetch is
 *   held to the page's CORS (Chrome 85 on), so a privileged request has to be
 *   made where the host permissions are.
 * - **Storage** is `chrome.storage.local`, asynchronous only, so this is the
 *   GM4 shape (`GM.getValue`), which `gm.ts` loads into memory once.
 * - **Tabs** are opened by the background, with no gesture needed.
 * - **Commands** go to the toolbar button's menu, and a click on the button
 *   runs the first one, which is Settings.
 *
 * Left undefined, on purpose: `GM_setClipboard` (the page's clipboard API
 * works from a content script under a click), the synchronous storage calls,
 * and `unsafeWindow` - a content script runs in an isolated world, and saying
 * so as "unknown" in the diagnostics is more honest than handing it `window`.
 */
import type { ToBackground, ToContent, XhrRequest, XhrResponse } from './protocol.js';
import { XHR_PORT, base64ToBytes, bytesToBase64 } from './protocol.js';

declare const __LT_VERSION__: string;

/** Firefox has `browser` and an alias `chrome`; Chrome has only the latter. */
const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

/** As much of a GM response as `gm.ts` reads. */
interface Answer {
  status: number;
  statusText: string;
  readyState: number;
  response: ArrayBuffer | string;
  responseText: string;
  responseHeaders: string;
  finalUrl: string;
  error?: string;
}

interface Details {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  data?: unknown;
  binary?: boolean;
  anonymous?: boolean;
  responseType?: string;
  timeout?: number;
  onload?: (answer: Answer) => void;
  onerror?: (answer: Answer) => void;
  ontimeout?: (answer: Answer) => void;
}

/** A body as the background can carry it. A binary string is bytes, one per char. */
function bodyOf(details: Details): XhrRequest['body'] {
  const data = details.data;
  if (data === undefined || data === null) return undefined;
  if (data instanceof Uint8Array) return { base64: bytesToBase64(data) };
  if (data instanceof ArrayBuffer) return { base64: bytesToBase64(new Uint8Array(data)) };
  if (typeof data === 'string') {
    if (details.binary !== true) return { text: data };
    const bytes = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i += 1) bytes[i] = data.charCodeAt(i) & 0xff;
    return { base64: bytesToBase64(bytes) };
  }
  return { text: String(data) };
}

function failed(error: string): Answer {
  return { status: 0, statusText: '', readyState: 4, response: '', responseText: '', responseHeaders: '', finalUrl: '', error };
}

export function GM_xmlhttpRequest(details: Details): { abort(): void } {
  let port: chrome.runtime.Port | null = null;
  let settled = false;
  const settle = (): boolean => {
    if (settled) return false;
    settled = true;
    return true;
  };
  try {
    port = api.runtime.connect({ name: XHR_PORT });
  } catch (error) {
    // The extension was reloaded or updated under a page that still runs the
    // old content script: its runtime is gone until the page is reloaded.
    queueMicrotask(() => details.onerror?.(failed(`the extension was updated; reload the page (${(error as Error).message})`)));
    return { abort() {} };
  }
  port.onMessage.addListener((message: XhrResponse) => {
    if (!settle()) return;
    port?.disconnect();
    if (message.kind === 'timeout') {
      details.ontimeout?.(failed('timeout'));
      return;
    }
    if (message.kind === 'error') {
      details.onerror?.(failed(message.message));
      return;
    }
    const bytes = base64ToBytes(message.base64);
    const text = details.responseType === 'arraybuffer' ? '' : new TextDecoder().decode(bytes);
    details.onload?.({
      status: message.status,
      statusText: message.statusText,
      readyState: 4,
      response: details.responseType === 'arraybuffer' ? bytes.buffer : text,
      responseText: text,
      responseHeaders: message.headers,
      finalUrl: message.finalUrl,
    });
  });
  port.onDisconnect.addListener(() => {
    if (settle()) details.onerror?.(failed('the background worker went away'));
  });
  const request: XhrRequest = {
    method: details.method ?? 'GET',
    url: details.url,
    headers: details.headers ?? {},
    withCookies: details.anonymous !== true,
    timeoutMs: details.timeout ?? 0,
  };
  const body = bodyOf(details);
  if (body) request.body = body;
  port.postMessage(request);
  return {
    abort() {
      if (settle()) port?.disconnect();
    },
  };
}

// --- Commands ---------------------------------------------------------------

const commands: Array<{ label: string; run: () => void }> = [];
let announce = 0;

export function GM_registerMenuCommand(label: string, run: () => void): string {
  const known = commands.findIndex((command) => command.label === label);
  if (known >= 0) commands[known] = { label, run };
  else commands.push({ label, run });
  // Registered in one burst at start, and again after a language arrives;
  // the background rebuilds its menu once per burst.
  clearTimeout(announce);
  announce = setTimeout(() => {
    const message: ToBackground = { type: 'menu', labels: commands.map((command) => command.label) };
    void api.runtime.sendMessage(message).catch(() => {});
  }, 50) as unknown as number;
  return label;
}

api.runtime.onMessage.addListener((message: ToContent) => {
  if (message?.type !== 'command') return;
  commands[message.index]?.run();
});

// --- Tabs -------------------------------------------------------------------

export function GM_openInTab(url: string, background?: boolean): { close(): void; closed: boolean } {
  const message: ToBackground = { type: 'open-tab', url, background: background === true };
  void api.runtime.sendMessage(message).catch(() => {});
  return { close() {}, closed: false };
}

// --- Storage and the rest ---------------------------------------------------

export const GM = {
  async getValue<T>(key: string, fallback?: T): Promise<T | undefined> {
    const found = await api.storage.local.get(key);
    return key in found ? (found[key] as T) : fallback;
  },
  async setValue(key: string, value: unknown): Promise<void> {
    await api.storage.local.set({ [key]: value });
  },
  xmlHttpRequest: GM_xmlhttpRequest,
  openInTab: GM_openInTab,
};

export const GM_info = {
  scriptHandler: 'Lens Translate extension',
  version: api.runtime.getManifest().version,
  script: { version: __LT_VERSION__, name: 'Lens Translate' },
};

export const GM_getValue = undefined;
export const GM_setValue = undefined;
export const GM_setClipboard = undefined;
export const unsafeWindow = undefined;
