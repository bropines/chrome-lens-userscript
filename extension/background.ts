/**
 * The extension's background: the privileged half of the userscript host.
 *
 * It does three things for the content script and nothing else: makes the
 * requests a page could not (`XHR_PORT`), opens tabs, and keeps the toolbar
 * button's menu in step with the script's commands. It holds no state worth
 * keeping - a Chrome service worker is stopped after half a minute idle, and
 * a Firefox event page likewise - so everything it needs comes with each
 * message.
 */
import type { ToBackground, ToContent, XhrRequest, XhrResponse } from './protocol.js';
import { MENU_PREFIX, XHR_PORT, base64ToBytes, bytesToBase64 } from './protocol.js';

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

// --- Requests ---------------------------------------------------------------

/**
 * Headers a fetch may not set, which a GM request may.
 *
 * `Referer` is the one that matters: hotlink-protected image hosts answer 403
 * without it. It goes on through a declarativeNetRequest session rule for the
 * request's host, limited to requests no tab made - ours - and is taken off
 * when the request is done. Two requests to one host at once share whichever
 * rule is newer, and both come from the same page, so they want the same one.
 */
const FORBIDDEN = new Set(['referer', 'origin', 'cookie', 'host', 'user-agent', 'content-length']);

let nextRule = 1;
const ruleReady = (async () => {
  // A worker restarted inside one browser session finds the old rules still there.
  try {
    const old = await api.declarativeNetRequest.getSessionRules();
    await api.declarativeNetRequest.updateSessionRules({ removeRuleIds: old.map((rule) => rule.id) });
  } catch {
    // No declarativeNetRequest: requests go without a Referer.
  }
})();

async function withReferer<T>(url: string, referer: string | undefined, run: () => Promise<T>): Promise<T> {
  if (!referer) return run();
  await ruleReady;
  const id = nextRule;
  nextRule += 1;
  let added = false;
  try {
    await api.declarativeNetRequest.updateSessionRules({
      addRules: [
        {
          id,
          priority: id,
          action: {
            type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
            requestHeaders: [
              { header: 'referer', operation: 'set' as chrome.declarativeNetRequest.HeaderOperation, value: referer },
            ],
          },
          condition: {
            requestDomains: [new URL(url).hostname],
            tabIds: [api.tabs.TAB_ID_NONE],
          },
        },
      ],
    });
    added = true;
  } catch {
    // Refused (a bad referer, no permission): the request still goes, without it.
  }
  try {
    return await run();
  } finally {
    if (added) void api.declarativeNetRequest.updateSessionRules({ removeRuleIds: [id] }).catch(() => {});
  }
}

async function perform(request: XhrRequest): Promise<XhrResponse> {
  const headers: Record<string, string> = {};
  let referer: string | undefined;
  for (const [name, value] of Object.entries(request.headers)) {
    if (name.toLowerCase() === 'referer') referer = value;
    else if (!FORBIDDEN.has(name.toLowerCase())) headers[name] = value;
  }
  const controller = new AbortController();
  let timedOut = false;
  const timer =
    request.timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, request.timeoutMs)
      : 0;
  const body = request.body === undefined ? undefined : 'base64' in request.body ? base64ToBytes(request.body.base64) : request.body.text;
  try {
    const response = await withReferer(request.url, referer, () =>
      fetch(request.url, {
        method: request.method,
        headers,
        ...(body === undefined ? {} : { body }),
        credentials: request.withCookies ? 'include' : 'omit',
        // Nothing of ours to tell anyone; the Referer above is set by rule.
        referrerPolicy: 'no-referrer',
        redirect: 'follow',
        cache: 'default',
        signal: controller.signal,
      })
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    let lines = '';
    response.headers.forEach((value, name) => {
      lines += `${name}: ${value}\r\n`;
    });
    return {
      kind: 'response',
      status: response.status,
      statusText: response.statusText,
      headers: lines,
      finalUrl: response.url || request.url,
      base64: bytesToBase64(bytes),
    };
  } catch (error) {
    if (timedOut) return { kind: 'timeout' };
    return { kind: 'error', message: (error as Error).message || String(error) };
  } finally {
    clearTimeout(timer);
  }
}

api.runtime.onConnect.addListener((port) => {
  if (port.name !== XHR_PORT) return;
  let gone = false;
  port.onDisconnect.addListener(() => {
    gone = true;
  });
  port.onMessage.addListener((request: XhrRequest) => {
    void perform(request).then((answer) => {
      if (!gone) port.postMessage(answer);
    });
  });
});

// --- Tabs and the toolbar menu ----------------------------------------------

const MENU_ID = 'lt-command-';
const MORE_ID = 'lt-more';
let builtFor = '';

/**
 * The toolbar button's menu, from the commands a tab registered.
 *
 * The first command is Settings, which a click on the button runs, so it is
 * not repeated here. A browser shows six items at the top of this menu; past
 * that the rest go in a submenu.
 */
async function buildMenu(labels: string[]): Promise<void> {
  const signature = JSON.stringify(labels);
  if (signature === builtFor) return;
  builtFor = signature;
  await api.contextMenus.removeAll();
  const items = labels.map((label, index) => ({ index, title: label.startsWith(MENU_PREFIX) ? label.slice(MENU_PREFIX.length) : label })).slice(1);
  const limit = api.contextMenus.ACTION_MENU_TOP_LEVEL_LIMIT ?? 6;
  const top = items.length > limit ? items.slice(0, limit - 1) : items;
  const rest = items.length > limit ? items.slice(limit - 1) : [];
  for (const item of top) {
    api.contextMenus.create({ id: `${MENU_ID}${item.index}`, title: item.title, contexts: ['action'] });
  }
  if (rest.length) {
    api.contextMenus.create({ id: MORE_ID, title: '…', contexts: ['action'] });
    for (const item of rest) {
      api.contextMenus.create({ id: `${MENU_ID}${item.index}`, parentId: MORE_ID, title: item.title, contexts: ['action'] });
    }
  }
}

function runCommand(tabId: number | undefined, index: number): void {
  if (tabId === undefined || tabId < 0) return;
  const message: ToContent = { type: 'command', index };
  // The top frame only: a frame that woke keeps its commands to itself.
  void api.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => {
    // No script in that tab: a browser page, the extension store, a site the
    // browser keeps extensions off.
  });
}

api.runtime.onMessage.addListener((message: ToBackground, sender) => {
  if (message?.type === 'open-tab') {
    // Only web addresses: whatever reaches here came from a page's world.
    if (!/^https?:\/\//i.test(message.url)) return;
    const tab = sender.tab;
    void api.tabs.create({
      url: message.url,
      active: !message.background,
      ...(tab?.id === undefined ? {} : { openerTabId: tab.id }),
      ...(tab?.index === undefined ? {} : { index: tab.index + 1 }),
    });
  } else if (message?.type === 'menu' && sender.frameId === 0) {
    void buildMenu(message.labels);
  }
});

api.action.onClicked.addListener((tab) => runCommand(tab.id, 0));

api.contextMenus.onClicked.addListener((info, tab) => {
  const id = String(info.menuItemId);
  if (!id.startsWith(MENU_ID)) return;
  runCommand(tab?.id, Number(id.slice(MENU_ID.length)));
});
