// ==UserScript==
// @name         Lens Translate
// @namespace    https://github.com/bropines/chrome-lens-userscript
// @version      2.19.4
// @author       bropines
// @description  Hover any image, click the button, and its text is translated in place - rendered the way Chromium's own Lens overlay does it.
// @license      MIT
// @icon         https://lens.google.com/favicon.ico
// @homepage     https://github.com/bropines/chrome-lens-userscript
// @homepageURL  https://github.com/bropines/chrome-lens-userscript
// @source       https://github.com/bropines/chrome-lens-userscript.git
// @supportURL   https://github.com/bropines/chrome-lens-userscript/issues
// @downloadURL  https://github.com/bropines/chrome-lens-userscript/raw/main/dist/lens-translate.user.js
// @updateURL    https://github.com/bropines/chrome-lens-userscript/raw/main/dist/lens-translate.meta.js
// @match        *://*/*
// @connect      lensfrontend-pa.googleapis.com
// @connect      *
// @grant        GM.getValue
// @grant        GM.openInTab
// @grant        GM.setClipboard
// @grant        GM.setValue
// @grant        GM.xmlHttpRequest
// @grant        GM_getValue
// @grant        GM_info
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var _GM = /* @__PURE__ */ (() => typeof GM != "undefined" ? GM : void 0)();
  var _GM_getValue = /* @__PURE__ */ (() => typeof GM_getValue != "undefined" ? GM_getValue : void 0)();
  var _GM_info = /* @__PURE__ */ (() => typeof GM_info != "undefined" ? GM_info : void 0)();
  var _GM_openInTab = /* @__PURE__ */ (() => typeof GM_openInTab != "undefined" ? GM_openInTab : void 0)();
  var _GM_registerMenuCommand = /* @__PURE__ */ (() => typeof GM_registerMenuCommand != "undefined" ? GM_registerMenuCommand : void 0)();
  var _GM_setClipboard = /* @__PURE__ */ (() => typeof GM_setClipboard != "undefined" ? GM_setClipboard : void 0)();
  var _GM_setValue = /* @__PURE__ */ (() => typeof GM_setValue != "undefined" ? GM_setValue : void 0)();
  var _GM_xmlhttpRequest = /* @__PURE__ */ (() => typeof GM_xmlhttpRequest != "undefined" ? GM_xmlhttpRequest : void 0)();
  var _unsafeWindow = /* @__PURE__ */ (() => typeof unsafeWindow != "undefined" ? unsafeWindow : void 0)();
  const scriptVersion = () => _GM_info?.script?.version ?? "unknown";
  function hostName() {
    return _GM_info?.scriptHandler ?? "The userscript host";
  }
  const LOCAL_PREFIX = "lens-translate:";
  const hasAsyncStorage = () => typeof _GM_getValue !== "function" && typeof _GM?.getValue === "function";
  const loaded = /* @__PURE__ */ new Map();
  async function preloadStored(keys) {
    if (!hasAsyncStorage()) return false;
    await Promise.all(
      keys.map(async (key) => {
        try {
          loaded.set(key, await _GM.getValue(key, null));
        } catch {
        }
      })
    );
    preloaded = true;
    return true;
  }
  let preloaded = false;
  const storageReady = () => preloaded || !hasAsyncStorage();
  function readStored(key) {
    if (typeof _GM_getValue === "function") return _GM_getValue(key, null);
    if (hasAsyncStorage()) return loaded.get(key) ?? null;
    try {
      return window.localStorage.getItem(LOCAL_PREFIX + key);
    } catch {
      return null;
    }
  }
  function writeStored(key, value) {
    const encoded = JSON.stringify(value);
    if (typeof _GM_setValue === "function") {
      _GM_setValue(key, encoded);
      return;
    }
    if (typeof _GM?.setValue === "function") {
      loaded.set(key, encoded);
      void Promise.resolve(_GM.setValue(key, encoded)).catch(() => {
      });
      return;
    }
    try {
      window.localStorage.setItem(LOCAL_PREFIX + key, encoded);
    } catch {
    }
  }
  async function copyText(text2) {
    try {
      if (typeof _GM_setClipboard === "function") {
        _GM_setClipboard(text2, "text");
        return true;
      }
      if (typeof _GM?.setClipboard === "function") {
        await _GM.setClipboard(text2, "text");
        return true;
      }
    } catch {
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text2);
        return true;
      }
    } catch {
    }
    try {
      const area = document.createElement("textarea");
      area.value = text2;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
  function hostOpener() {
    if (typeof _GM_openInTab === "function") return (url, background) => _GM_openInTab(url, background);
    if (typeof _GM?.openInTab === "function") return (url, background) => _GM.openInTab(url, background);
    return null;
  }
  function openWindow(url) {
    try {
      const tab2 = window.open(url, "_blank");
      if (tab2) {
        try {
          tab2.opener = null;
        } catch {
        }
      }
      return tab2 ?? null;
    } catch {
      return null;
    }
  }
  function navigate(tab2, url) {
    try {
      const link = tab2.document.createElement("a");
      link.href = url;
      link.rel = "noreferrer";
      tab2.document.body.appendChild(link);
      link.click();
    } catch {
      tab2.location.replace(url);
    }
  }
  function prepareTab(preopen, options = {}) {
    const viaHost = hostOpener();
    if (viaHost) {
      return {
        go(url) {
          try {
            const tab22 = viaHost(url, options.background === true);
            return tab22 !== null && tab22 !== false && tab22?.closed !== true;
          } catch {
            return false;
          }
        },
        cancel() {
        }
      };
    }
    const tab2 = preopen ? openWindow("about:blank") : null;
    if (tab2) {
      try {
        tab2.document.title = "Lens";
        tab2.document.body.textContent = options.waiting ?? "Searching with Lens...";
      } catch {
      }
    }
    return {
      go(url) {
        if (!tab2 || tab2.closed) return false;
        try {
          navigate(tab2, url);
          return true;
        } catch {
          return false;
        }
      },
      cancel() {
        try {
          tab2?.close();
        } catch {
        }
      }
    };
  }
  const commands = [];
  function registerCommand(command, toMenu = true) {
    commands.push(command);
    if (toMenu && typeof _GM_registerMenuCommand === "function") {
      _GM_registerMenuCommand(command.menuLabel, command.run);
    }
  }
  function panelCommands() {
    const out = [];
    for (const command of commands) {
      if (command.label !== null) {
        out.push({
          id: command.id,
          label: command.label(),
          essential: command.essential === true,
          run: command.run
        });
      }
    }
    return out;
  }
  const request = typeof _GM_xmlhttpRequest === "function" ? _GM_xmlhttpRequest : _GM?.xmlHttpRequest;
  const BINARY_MIME = "text/plain; charset=x-user-defined";
  function fromLatin1(text2) {
    const bytes2 = new Uint8Array(text2.length);
    for (let i = 0; i < text2.length; i += 1) bytes2[i] = text2.charCodeAt(i) & 255;
    return bytes2;
  }
  function toLatin1(bytes2) {
    const CHUNK = 32768;
    let text2 = "";
    for (let i = 0; i < bytes2.length; i += CHUNK) {
      text2 += String.fromCharCode(...bytes2.subarray(i, i + CHUNK));
    }
    return text2;
  }
  async function toBytes(response, responseText) {
    if (response instanceof ArrayBuffer) return new Uint8Array(response);
    if (response instanceof Blob) return new Uint8Array(await response.arrayBuffer());
    if (ArrayBuffer.isView(response)) {
      const { buffer, byteOffset, byteLength } = response;
      return new Uint8Array(buffer.slice(byteOffset, byteOffset + byteLength));
    }
    if (typeof response === "string") return fromLatin1(response);
    if (typeof responseText === "string") return fromLatin1(responseText);
    return null;
  }
  function contentTypeOf(headers) {
    const match = /^content-type:\s*(.+)$/im.exec(headers ?? "");
    return match?.[1]?.trim() ?? "";
  }
  function locationOf(headers) {
    const match = /^location:\s*(.+)$/im.exec(headers ?? "");
    return match?.[1]?.trim() ?? "";
  }
  function timedOut() {
    const error = new Error("Timed out");
    error.name = "TimeoutError";
    return error;
  }
  const TEXT_BODY_LIMIT = 6e4;
  const fitsTextChannel = (body2) => encodeURIComponent(body2).length <= TEXT_BODY_LIMIT;
  async function sendViaGm(attempt) {
    if (attempt.encoding !== "text" || !attempt.text) return sendBodyViaGm(attempt);
    const alternative = attempt.text;
    const textual = await alternative.build(fitsTextChannel);
    const response = await sendBodyViaGm({ ...attempt, ...textual, body: null, textBody: textual.body });
    return { ...response, bytes: alternative.decode(response.bytes) };
  }
  function sendBodyViaGm(attempt) {
    return new Promise((resolve2, reject) => {
      if (!request) {
        reject(new Error(`${hostName()} has no GM_xmlhttpRequest`));
        return;
      }
      const deliver = (response) => {
        void (async () => {
          const bytes2 = await toBytes(response.response, response.responseText);
          if (!bytes2) {
            reject(new Error(`${hostName()} returned a response this script cannot read`));
            return;
          }
          const location2 = locationOf(response.responseHeaders);
          resolve2({
            status: response.status,
            bytes: bytes2,
            contentType: contentTypeOf(response.responseHeaders),
            ...location2 ? { location: location2 } : {}
          });
        })();
      };
      const data = attempt.textBody !== void 0 ? attempt.textBody : attempt.body === null ? void 0 : attempt.encoding === "typed" ? attempt.body : toLatin1(attempt.body);
      const binary = attempt.textBody === void 0;
      request({
        method: attempt.method,
        url: attempt.url,
        headers: attempt.headers,
        ...attempt.withCookies === void 0 ? {} : { anonymous: !attempt.withCookies },
        ...data === void 0 ? {} : binary ? { data, binary: true } : { data },
        responseType: "arraybuffer",
        overrideMimeType: BINARY_MIME,
        timeout: attempt.timeoutMs,
        onload: deliver,
        onerror: (response) => {
          if (response.status > 0) {
            deliver(response);
            return;
          }
          const detail = response.error || response.statusText || "network error";
          reject(new Error(`via ${hostName()}: ${detail}`));
        },
        ontimeout: () => reject(timedOut())
      });
    });
  }
  async function sendViaFetch(attempt) {
    let response;
    try {
      response = await fetch(attempt.url, {
        method: attempt.method,
        headers: attempt.headers,
        ...attempt.body === null ? {} : { body: attempt.body },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(attempt.timeoutMs)
      });
    } catch (error) {
      if (error.name === "TimeoutError") throw timedOut();
      throw new Error(`via fetch: ${error.message}`);
    }
    return {
      status: response.status,
      bytes: new Uint8Array(await response.arrayBuffer()),
      contentType: response.headers.get("content-type") ?? ""
    };
  }
  let workingTransport = null;
  let workingEncoding = null;
  function ladder(hasBody, remember, allowFetch, hasText = false) {
    const latchedEncoding = remember ? workingEncoding : null;
    const encodings = !hasBody ? ["typed"] : latchedEncoding && (latchedEncoding !== "text" || hasText) ? [latchedEncoding] : hasText ? ["typed", "binary-string", "text"] : ["typed", "binary-string"];
    if (hasBody && latchedEncoding === "text" && !hasText && allowFetch) {
      return [{ transport: "fetch", encoding: "typed" }];
    }
    const rungs = encodings.map((encoding) => ({ transport: "gm", encoding }));
    if (allowFetch) rungs.push({ transport: "fetch", encoding: "typed" });
    const latchedTransport = remember ? workingTransport : null;
    return latchedTransport ? rungs.filter((rung) => rung.transport === latchedTransport) : rungs;
  }
  const BAD_REQUEST = 400;
  async function climb(attempt, remember, allowFetch = true) {
    const failures = [];
    for (const rung of ladder(attempt.body !== null, remember, allowFetch, Boolean(attempt.text))) {
      const next = { ...attempt, encoding: rung.encoding };
      let response;
      try {
        response = rung.transport === "fetch" ? await sendViaFetch(next) : await sendViaGm(next);
      } catch (error) {
        failures.push(error.message);
        if (error.name === "TimeoutError") break;
        continue;
      }
      if (response.status < 400) {
        const detour = workingEncoding === "text" && !attempt.text;
        if (remember && !detour) {
          workingTransport = rung.transport;
          if (rung.transport === "gm") workingEncoding = rung.encoding;
        }
        return response;
      }
      failures.push(`HTTP ${response.status}`);
      if (response.status !== BAD_REQUEST) break;
    }
    throw new Error(failures.join("; ") || "the request was never sent");
  }
  function postBinary(options) {
    return climb({ ...options, method: "POST", encoding: "typed", withCookies: false }, true);
  }
  const MAX_REDIRECTS = 5;
  function isWebPage(response) {
    if (/^image\//i.test(response.contentType)) return false;
    if (/text\/html/i.test(response.contentType)) return true;
    for (const byte of response.bytes) {
      if (byte === 32 || byte === 9 || byte === 10 || byte === 13) continue;
      return byte === 60;
    }
    return false;
  }
  async function getBinary(url, timeoutMs, options = {}) {
    let current = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await getOnce(current, timeoutMs, options);
      const redirected = response.status >= 300 && response.status < 400;
      if ((redirected || isWebPage(response)) && response.location) {
        current = new URL(response.location, current).href;
        continue;
      }
      if ((redirected || isWebPage(response)) && options.noFetchFallback === true) {
        throw new Error(`the host answered with a web page, not the file (HTTP ${response.status})`);
      }
      if (redirected || isWebPage(response)) {
        try {
          const page = await sendViaFetch({
            method: "GET",
            url: current,
            headers: {},
            body: null,
            encoding: "typed",
            timeoutMs
          });
          if (page.status < 400 && !isWebPage(page)) return page;
        } catch {
        }
        throw new Error(`the image host answered with a web page, not a picture (HTTP ${response.status})`);
      }
      const { location: _location, ...plain } = response;
      return plain;
    }
    throw new Error(`the image host redirected more than ${MAX_REDIRECTS} times`);
  }
  function getOnce(url, timeoutMs, options) {
    return climb(
      {
        method: "GET",
        url,
        // `Referer` is a forbidden header for a page fetch and a perfectly good
        // one for a privileged request, which is the whole reason to be here.
        headers: options.referer ? { Referer: options.referer } : {},
        body: null,
        encoding: "typed",
        timeoutMs,
        // The same request the <img> would have made, cookies included - unless
        // the caller is fetching something public and said so.
        withCookies: options.anonymous !== true
      },
      false,
      options.noFetchFallback !== true
    );
  }
  const gmTransport = {
    post: postBinary,
    get: getBinary,
    hint: () => hostName() === "Tampermonkey" ? " If Tampermonkey blocked this domain, clear it under Settings > Security > Blocked domains." : ""
  };
  function hostFacts() {
    const has = (name, value) => `${name}: ${typeof value === "function" ? "yes" : "NO"}`;
    return [
      `host: ${_GM_info?.scriptHandler ?? "unknown"} ${_GM_info?.version ?? ""}`.trim(),
      `script: ${_GM_info?.script?.version ?? "unknown"}`,
      // A host that grants no unsafeWindow says nothing either way, which is not
      // the same as saying the script is sandboxed.
      `context: ${_unsafeWindow === void 0 ? "unknown" : _unsafeWindow === window ? "page (AdGuard-style)" : "sandbox"}`,
      [
        has("xmlhttpRequest", request),
        has("getValue", _GM_getValue ?? _GM?.getValue),
        has("setValue", _GM_setValue ?? _GM?.setValue),
        has("registerMenuCommand", _GM_registerMenuCommand),
        has("openInTab", _GM_openInTab ?? _GM?.openInTab)
      ].join(", ")
    ];
  }
  async function probe(transport, target, timeoutMs) {
    const started = Date.now();
    const attempt = {
      method: target.method,
      url: target.url,
      headers: target.headers,
      body: target.method === "POST" ? new Uint8Array(0) : null,
      encoding: "typed",
      timeoutMs
    };
    try {
      const response = transport === "fetch" ? await sendViaFetch(attempt) : await sendViaGm(attempt);
      return `HTTP ${response.status}, ${Date.now() - started} ms`;
    } catch (error) {
      return `${error.message}, ${Date.now() - started} ms`;
    }
  }
  let installed = null;
  function setTransport(transport) {
    installed = transport;
  }
  function getTransport() {
    if (!installed) {
      throw new Error("No transport is installed: call setTransport() before translating");
    }
    return installed;
  }
  function splitList(value) {
    const parts = [];
    let depth = 0;
    let quote = "";
    let start2 = 0;
    for (let at2 = 0; at2 < value.length; at2 += 1) {
      const char = value.charAt(at2);
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'") quote = char;
      else if (char === "(") depth += 1;
      else if (char === ")") depth -= 1;
      else if (char === "," && depth === 0) {
        parts.push(value.slice(start2, at2).trim());
        start2 = at2 + 1;
      }
    }
    parts.push(value.slice(start2).trim());
    return parts;
  }
  function urlOf(layer) {
    const match = /^url\((['"]?)(.*?)\1\)$/.exec(layer.trim());
    return match?.[2] ?? "";
  }
  const NUMBER = "(-?\\d*\\.?\\d+)";
  const PLAIN = new RegExp(`^${NUMBER}(px|%)?$`);
  const CALC = new RegExp(`^calc\\(\\s*${NUMBER}(px|%)\\s*([+-])\\s*${NUMBER}(px|%)\\s*\\)$`);
  function lengthOf(value) {
    const text2 = value.trim();
    const plain = PLAIN.exec(text2);
    if (plain) {
      const amount = Number(plain[1]);
      return plain[2] === "%" ? { px: 0, pct: amount } : { px: amount, pct: 0 };
    }
    const calc = CALC.exec(text2);
    if (calc) {
      const first = Number(calc[1]);
      const sign = calc[3] === "-" ? -1 : 1;
      const second = sign * Number(calc[4]);
      if (calc[2] === calc[5]) return null;
      return calc[2] === "%" ? { pct: first, px: second } : { px: first, pct: second };
    }
    return null;
  }
  function dimensionOf(value) {
    const text2 = value.trim();
    if (text2 === "auto") return "auto";
    const plain = PLAIN.exec(text2);
    if (!plain) return null;
    const amount = Number(plain[1]);
    return plain[2] === "%" ? { pct: amount } : { px: amount };
  }
  const boxOf = (value, fallback) => value === "border-box" || value === "padding-box" || value === "content-box" ? value : fallback;
  function parseBackground$1(raw) {
    const layers2 = splitList(raw.image);
    const index = layers2.findIndex((layer) => {
      const url2 = urlOf(layer);
      return url2 !== "" && !url2.startsWith("#");
    });
    if (index < 0) return null;
    const url = urlOf(layers2[index] ?? "");
    const at2 = (list) => {
      const entries2 = splitList(list);
      return entries2[index % Math.max(1, entries2.length)] ?? "";
    };
    if (at2(raw.attachment) === "fixed") return null;
    const clipValue = at2(raw.clip);
    if (clipValue === "text") return null;
    const sizeText = at2(raw.size).trim() || "auto";
    let size;
    if (sizeText === "cover" || sizeText === "contain") size = { kind: sizeText };
    else {
      const tokens = sizeText.split(/\s+(?![^(]*\))/);
      const width = dimensionOf(tokens[0] ?? "auto");
      const height = dimensionOf(tokens[1] ?? "auto");
      if (!width || !height) return null;
      size = { kind: "lengths", width, height };
    }
    const x = lengthOf(at2(raw.positionX));
    const y = lengthOf(at2(raw.positionY));
    if (!x || !y) return null;
    const [first = "repeat", second] = at2(raw.repeat).trim().split(/\s+/);
    if ([first, second].some((word) => word === "space" || word === "round")) return null;
    const repeatX = second === void 0 ? first === "repeat" || first === "repeat-x" : first === "repeat";
    const repeatY = second === void 0 ? first === "repeat" || first === "repeat-y" : second === "repeat";
    return {
      url,
      spec: {
        size,
        x,
        y,
        repeatX,
        repeatY,
        origin: boxOf(at2(raw.origin), "padding-box"),
        clip: boxOf(clipValue, "border-box")
      }
    };
  }
  const resolve = (dimension, of) => dimension === "auto" ? null : "px" in dimension ? dimension.px : dimension.pct / 100 * of;
  function paintedSize(spec, area, natural) {
    if (!(natural.width > 0 && natural.height > 0)) return null;
    if (spec.size.kind !== "lengths") {
      const fit = spec.size.kind === "cover" ? Math.max : Math.min;
      const scale = fit(area.width / natural.width, area.height / natural.height);
      return { width: natural.width * scale, height: natural.height * scale };
    }
    const width = resolve(spec.size.width, area.width);
    const height = resolve(spec.size.height, area.height);
    if (width !== null && height !== null) return { width, height };
    if (width !== null) return { width, height: width * natural.height / natural.width };
    if (height !== null) return { width: height * natural.width / natural.height, height };
    return { width: natural.width, height: natural.height };
  }
  function paintRect(spec, area, natural) {
    const size = paintedSize(spec, area, natural);
    if (!size || !(size.width > 0 && size.height > 0)) return null;
    return {
      x: (area.width - size.width) * spec.x.pct / 100 + spec.x.px,
      y: (area.height - size.height) * spec.y.pct / 100 + spec.y.px,
      width: size.width,
      height: size.height
    };
  }
  const EPSILON = 1;
  function tilesVisibly(spec, rect2, area) {
    const coversX = rect2.x <= EPSILON && rect2.x + rect2.width >= area.width - EPSILON;
    const coversY = rect2.y <= EPSILON && rect2.y + rect2.height >= area.height - EPSILON;
    return spec.repeatX && !coversX || spec.repeatY && !coversY;
  }
  function mayBePicture(spec, area) {
    if (!spec.repeatX && !spec.repeatY) return true;
    if (spec.size.kind === "cover") return true;
    if (spec.size.kind === "contain") return false;
    const { width, height } = spec.size;
    const fills = (dimension, of) => {
      const length2 = resolve(dimension, of);
      return length2 !== null && length2 >= of - EPSILON;
    };
    return (!spec.repeatX || fills(width, area.width)) && (!spec.repeatY || fills(height, area.height));
  }
  function backgroundFits(spec, area, minimum) {
    if (spec.size.kind !== "lengths") return true;
    const width = resolve(spec.size.width, area.width);
    const height = resolve(spec.size.height, area.height);
    return (width === null || width >= minimum.width) && (height === null || height >= minimum.height);
  }
  let ignored = () => false;
  function ignoreElements(predicate) {
    ignored = predicate;
  }
  function backgroundOf(element) {
    if (element.tagName === "BODY" || element.tagName === "HTML") return null;
    const style = window.getComputedStyle(element);
    const image = style.backgroundImage;
    if (!image || image === "none") return null;
    const parsed = parseBackground$1({
      image,
      size: style.backgroundSize,
      positionX: style.backgroundPositionX,
      positionY: style.backgroundPositionY,
      repeat: style.backgroundRepeat,
      origin: style.backgroundOrigin,
      clip: style.backgroundClip,
      attachment: style.backgroundAttachment
    });
    if (!parsed) return null;
    return mayBePicture(parsed.spec, { width: element.offsetWidth, height: element.offsetHeight }) ? parsed : null;
  }
  function classify(node) {
    if (!node || typeof node !== "object") return null;
    const element = node;
    if (element.nodeType !== 1 || typeof element.tagName !== "string") return null;
    if (ignored(element)) return null;
    const pointable = window.getComputedStyle(element).pointerEvents !== "none";
    switch (element.tagName) {
      case "IMG": {
        const img = element;
        return { element, kind: "img", url: img.currentSrc || img.src || "", pointable };
      }
      case "CANVAS":
        return { element, kind: "canvas", url: "", pointable };
      case "VIDEO":
        return { element, kind: "video", url: "", pointable };
      default: {
        const background = backgroundOf(element);
        return background ? { element, kind: "background", url: background.url, pointable, background: background.spec } : null;
      }
    }
  }
  function isBigEnough(target, minSize) {
    const rect2 = target.element.getBoundingClientRect();
    if (!rect2.width || !rect2.height) return false;
    if (!(rect2.width >= minSize && rect2.height >= minSize)) return false;
    const el2 = target.element;
    const sx = el2.offsetWidth ? rect2.width / el2.offsetWidth : 1;
    const sy = el2.offsetHeight ? rect2.height / el2.offsetHeight : 1;
    if (target.background) {
      return backgroundFits(
        target.background,
        { width: rect2.width / sx, height: rect2.height / sy },
        { width: minSize / sx, height: minSize / sy }
      );
    }
    if (target.kind !== "img") return true;
    const style = window.getComputedStyle(el2);
    const px2 = (value) => parseFloat(value) || 0;
    const width = rect2.width / sx - px2(style.paddingLeft) - px2(style.paddingRight) - px2(style.borderLeftWidth) - px2(style.borderRightWidth);
    const height = rect2.height / sy - px2(style.paddingTop) - px2(style.paddingBottom) - px2(style.borderTopWidth) - px2(style.borderBottomWidth);
    if (width * sx < minSize || height * sy < minSize) return false;
    const { naturalWidth: w, naturalHeight: h } = el2;
    if (!w || !h) return true;
    if (Math.max(w, h) < Math.min(48, minSize)) return false;
    const fit = style.objectFit;
    if (fit !== "contain" && fit !== "scale-down" && fit !== "none") return true;
    const scale = fit === "none" ? 1 : Math.min(width / w, height / h, fit === "scale-down" ? 1 : Infinity);
    return w * scale * sx >= minSize && h * scale * sy >= minSize;
  }
  function* walk(root) {
    for (const element of root.querySelectorAll("*")) {
      if (ignored(element)) continue;
      yield element;
      const shadow2 = element.shadowRoot;
      if (shadow2) yield* walk(shadow2);
    }
  }
  const BACKGROUND_SWEEP_LIMIT = 4e3;
  function collect$1(minSize) {
    const found = [];
    let seen = 0;
    for (const element of walk(document)) {
      seen += 1;
      const tag = element.tagName;
      const tagged = tag === "IMG" || tag === "CANVAS" || tag === "VIDEO";
      if (!tagged && seen > BACKGROUND_SWEEP_LIMIT) continue;
      const target = classify(element);
      if (target && isBigEnough(target, minSize)) found.push(target);
    }
    return found;
  }
  function targetFromEvent(event, minSize, ours) {
    for (const node of event.composedPath()) {
      if (ours(node)) return null;
      const target = classify(node);
      if (target) return isBigEnough(target, minSize) ? target : null;
    }
    return null;
  }
  const VERSION = "2.19.4";
  const EN = {
    // --- the controls over a picture
    "act.translate": "Translate",
    "act.search": "Search image",
    "act.ask": "Ask AI",
    "act.area": "Select area",
    "act.objects": "Detected objects",
    "act.text": "Search text",
    "act.copy": "Copy",
    "act.edit": "Edit",
    "act.settings": "Settings",
    "act.menu": "Menu",
    "btn.translate": "Translate the text in this image (click again to undo)",
    "btn.settings": "Lens Translate settings",
    "btn.more": "Search, ask, copy and more",
    // --- the menu
    "menu.translate": "Translate this image",
    "menu.original": "Show the original",
    "menu.search": "Search this image",
    "menu.ask": "Ask AI about it",
    "menu.askPlaceholder": "Ask about this picture (optional)",
    "menu.askSend": "Ask",
    "menu.area": "Select an area",
    "menu.objects": "Detected objects",
    "menu.text": "Search selected text",
    "menu.copyTranslation": "Copy translation",
    "menu.copyOriginal": "Copy original text",
    "menu.copyText": "Copy text",
    "menu.edit": "Edit the translation",
    "menu.copyPicture": "Copy the picture",
    "menu.savePicture": "Save the picture",
    "menu.all": "Translate everything in view",
    "menu.settings": "Settings",
    // --- messages
    "toast.dismiss": "Dismiss",
    "toast.copy": "Copy",
    "toast.addressCopied": "Address copied",
    "toast.addressNotCopied": "Could not copy; select the address instead",
    "toast.off": "Translation is switched off in settings",
    "toast.siteOff": "Lens Translate is switched off on {host}",
    "toast.siteOffHint": "Lens Translate is switched off on {host} (settings: Sites)",
    "toast.noTranslation": "Lens read the text but returned no translation (same language?)",
    "toast.noText": "Lens found no text in this image",
    "toast.backgroundTiled": "This background is tiled or clipped in a way a translation cannot follow",
    "toast.cannotCover": "This image cannot be covered here",
    "toast.backgroundNeedsCanvas": "Backgrounds need the canvas renderer (Render as, in settings)",
    "toast.nothingPlaced": "Nothing could be placed on this image",
    "toast.lensError": "Lens: {message}",
    "toast.nothingLeft": "Nothing left to translate in view",
    "toast.batchStart": "Translating images: {count}...",
    "toast.batchDone": "Translated {shown} of {total}",
    "toast.batchEmpty": "no text: {count}",
    "toast.batchFailed": "failed: {count} ({reason})",
    "toast.autoFailed": "Auto-translate failed for images: {count} ({reason})",
    "toast.saved": "Settings saved",
    "toast.translateFirst": "Translate an image first, then its text can be copied",
    "toast.nothingToCopy": "There is no text to copy",
    "toast.copiedTranslation": "Translation copied (characters: {count})",
    "toast.copiedOriginal": "Original text copied (characters: {count})",
    "toast.copiedText": "Text copied (characters: {count})",
    "toast.clipboardDenied": "The browser would not let the script use the clipboard",
    "toast.copiedPicture": "Picture copied",
    "toast.pictureSavedInstead": "The browser would not copy a picture, so it was saved instead",
    "toast.pictureFirst": "Translate the picture first (with the canvas renderer)",
    "editor.title": "Edit the translation",
    "editor.hint": "Tap a paragraph to change it. Drag it to move its text.",
    "editor.paragraph": "Paragraph {n}",
    "editor.text": "Text",
    "editor.size": "Size",
    "editor.color": "Text",
    "editor.outline": "Outline",
    "editor.auto": "Auto",
    "editor.hide": "Hide text",
    "editor.original": "Show original",
    "editor.reset": "Reset",
    "editor.resetAll": "Reset all",
    "editor.copy": "Copy",
    "editor.save": "Save",
    "editor.cancel": "Cancel",
    "editor.apply": "Apply",
    "toast.changed": "The picture changed while it was open; try again on the new one",
    "toast.opened": "Results opened in a new tab",
    "toast.openAgain": "Open again",
    "toast.ready": "The results are ready",
    "toast.open": "Open",
    "toast.openResults": "Open results",
    "toast.asking": "Asking Lens...",
    "toast.searching": "Searching with Lens...",
    "toast.cannotMeasure": "This picture cannot be measured yet",
    "toast.reading": "Reading the text...",
    "toast.cleared": "Cache cleared: {count} results, {size} MB",
    "toast.cacheEmpty": "The cache was already empty",
    "toast.restored": "Images restored: {count}",
    "toast.nothingToRestore": "Nothing to restore",
    "toast.siteNowOff": "Lens Translate is off on {host}",
    "toast.siteNowAuto": "Images on {host} will be translated as they come into view",
    "toast.siteNowDefault": "{host} is back to the default",
    "toast.enabled": "Translation enabled",
    "toast.disabled": "Translation disabled",
    "toast.noPicture": "Point at a picture first",
    // --- commands, in the host menu and in the panel
    "cmd.settings": "Settings",
    "cmd.clearCache": "Clear cache",
    "cmd.undoAll": "Undo all on this page",
    "cmd.translateAll": "Translate all in view",
    "cmd.copyTranslation": "Copy translation",
    "cmd.copyOriginal": "Copy original text",
    "cmd.toggleSite": "Toggle for this site",
    "cmd.toggleAuto": "Toggle auto-translate here",
    "cmd.diagnostics": "Run diagnostics",
    "cmd.toggle": "Toggle on/off",
    // --- the tools drawn on a picture
    "tool.close": "Close",
    "tool.regionIdle": "Drag over the part of the picture to search",
    "tool.regionChosen": "Search this area",
    "tool.regionQuestion": "Add a question (optional)",
    "tool.search": "Search",
    "tool.askAi": "Ask AI",
    "tool.noObjects": "Lens found no separate objects in this picture",
    "tool.objectLabel": "Search object {n}",
    "tool.objectsAgain": "Looking for objects again...",
    "tool.objectsHint": "Tap a dot to search that object (found: {count})",
    "tool.objectsLooking": "Looking for objects...",
    "tool.reading": "Reading the text...",
    "tool.wordsHint": "Tap or drag across words to pick them",
    "tool.none": "None",
    "tool.all": "All",
    "tool.copy": "Copy",
    "tool.noText": "Lens found no text in this picture",
    // --- the diagnostics report
    "report.title": "Diagnostics",
    "report.aria": "Lens Translate diagnostics",
    "report.settings": "Settings",
    "report.copy": "Copy",
    "report.close": "Close",
    "report.copied": "Copied",
    "report.selected": "Selected - copy it",
    "report.probing": "Probing...",
    "report.failed": "Diagnostics failed: {message}",
    "diag.both": "Lens is reachable both ways. If translating still fails, the problem is past the transport - send this report with the exact error the message shows.",
    "diag.fetchOnly": "Lens is reachable, but this host's own transport is not. That is handled: the script falls back to fetch, which costs one failed attempt per page and sends an Origin header GM_xmlhttpRequest would not.",
    "diag.gmOnly": "Lens is reachable through the host's transport, which is the path the script prefers anyway.",
    "diag.blocked": 'Nothing reaches Lens, but the control host answers. Something on this device is blocking lensfrontend-pa.googleapis.com specifically - check the DNS filtering and the HTTPS filtering exclusions, and search the activity log for "googleapis".',
    "diag.offline": "Nothing reaches anything, the control host included. The device has no working connection from this page.",
    // --- the settings window
    "panel.title": "Lens Translate",
    "panel.aria": "Lens Translate settings",
    "panel.close": "Close",
    "panel.cancel": "Cancel",
    "panel.save": "Save",
    "panel.search": "Search settings",
    "panel.noMatches": 'No setting matches "{query}"',
    "panel.resetField": "Reset to default",
    "panel.resetTab": "Reset this tab",
    "panel.resetAll": "Reset all settings",
    "panel.unsaved": "You have unsaved changes.",
    "panel.discard": "Discard",
    "panel.keepEditing": "Keep editing",
    "panel.actionsNote": "These run at once, and discard anything unsaved.",
    "general.site": "On {host}",
    "general.site.off": "Off",
    "general.site.default": "When asked",
    "general.site.auto": "Automatic",
    "general.site.hint.off": "Nothing here: no button, no shortcuts. Takes effect at once.",
    "general.site.hint.default": "A button when you point at a picture. Takes effect at once.",
    "general.site.hint.defaultAuto": "Translated as you scroll, by the switch below. Takes effect at once.",
    "general.site.hint.auto": "Every picture here is translated as it comes into view, whatever the switch below says. Takes effect at once.",
    "general.simple.title": "Simple",
    "general.simple.desc": "Translate, search, ask and copy; the settings that matter.",
    "general.pro.title": "Pro",
    "general.pro.desc": "Areas, objects and text picking; every setting, in tabs.",
    "general.essentials": "Translation and buttons",
    "general.quick": "Quick actions",
    "general.cacheSize": "{size} MB",
    "tab.general": "General",
    "tab.translation": "Translation",
    "tab.search": "Search",
    "tab.appearance": "Translation style",
    "tab.interface": "Interface",
    "tab.buttons": "Buttons",
    "tab.behaviour": "Behaviour",
    "tab.sites": "Sites",
    "tab.advanced": "Advanced",
    "tab.about": "About",
    "buttons.pin": "Show {name} in the row",
    "buttons.up": "Move {name} up",
    "buttons.down": "Move {name} down",
    "buttons.drag": "Drag to reorder",
    "chord.record": "Press the keys...",
    "chord.none": "Not set",
    "chord.clear": "Clear",
    "color.auto": "From the picture",
    "color.pick": "Choose a colour",
    "kit.search": "Search",
    "kit.noResults": "Nothing found",
    "kit.notifications": "Notifications",
    "kit.colorShade": "Shade",
    "kit.colorHue": "Hue",
    "kit.colorPick": "Pick from the screen",
    "kit.preview": "Preview",
    "preview.title": "Preview",
    "preview.note": "A sample picture, drawn with the values in this form. It follows them as they change; nothing is kept until you save.",
    "lang.auto": "Auto (browser language)",
    "lang.detect": "Detect automatically",
    "lang.followTarget": "Follow the target",
    "lang.sameAsTranslation": "Same as the translation language",
    "sites.current": "This site: {host}",
    "sites.default": "Default - translate when asked",
    "sites.off": "Off - no button, no shortcuts",
    "sites.auto": "Auto - translate images as they come into view",
    "sites.others": "Other sites with a rule",
    "sites.none": "No other site has a rule.",
    "sites.remove": "Remove the rule for {host}",
    "sites.note": "Site rules take effect at once; they are not part of Save.",
    "about.version": "Version {version}",
    "about.links": "Links",
    "about.repo": "Source code",
    "about.issues": "Report a problem",
    "about.docs": "What Lens can do",
    "about.host": "Userscript host",
    "about.tools": "Tools",
    "about.backup": "Backup",
    "about.export": "Export settings",
    "about.import": "Import settings",
    "about.importDone": "Settings imported: {count}. Check them and press Save.",
    "about.importIgnored": "Ignored: {keys}",
    "about.importInvalid": "This file does not hold Lens Translate settings.",
    "about.locale": "Interface translations are downloaded from GitHub once per version and language, then kept by the userscript host.",
    // --- settings: General
    "set.uiMode.label": "Mode",
    "set.uiMode.opt.simple": "simple - translate, search, ask, copy",
    "set.uiMode.opt.pro": "pro - areas, objects, text picking, every setting",
    "set.language.label": "Interface language",
    "set.language.hint": "the language of these menus; not what pictures are translated to",
    "set.enabled.label": "Translation enabled",
    "set.popupOpacity.label": "Popup opacity",
    "set.popupOpacity.hint": "the menu, settings and messages; below 100 the picture shows through, blurred",
    "set.uiTheme.label": "Theme",
    "set.uiTheme.hint": "menus, settings and messages; the buttons over a picture stay dark glass",
    "set.uiTheme.opt.auto": "System",
    "set.uiTheme.opt.light": "Light",
    "set.uiTheme.opt.dark": "Dark",
    "set.uiTheme.opt.midnight": "Midnight",
    "set.uiTheme.opt.dim": "Dim blue",
    "set.uiTheme.opt.nord": "Nord",
    "set.uiTheme.opt.dusk": "Dusk",
    "set.uiTheme.opt.forest": "Forest",
    "set.uiTheme.opt.rose": "Rose",
    "set.uiTheme.opt.coffee": "Coffee",
    "set.uiTheme.opt.sepia": "Sepia",
    "set.uiTheme.opt.paper": "Paper",
    "set.uiAccent.label": "Accent colour",
    "set.uiAccent.hint": "switches, main buttons and the translate button",
    "set.uiAccent.opt.zinc": "Theme",
    "set.uiAccent.opt.blue": "Blue",
    "set.uiAccent.opt.cyan": "Cyan",
    "set.uiAccent.opt.green": "Green",
    "set.uiAccent.opt.yellow": "Yellow",
    "set.uiAccent.opt.orange": "Orange",
    "set.uiAccent.opt.red": "Red",
    "set.uiAccent.opt.pink": "Pink",
    "set.uiAccent.opt.violet": "Violet",
    // --- settings: Translation
    "set.targetLang.label": "Translate to",
    "set.sourceLang.label": "Translate from",
    "set.ocrLang.label": "OCR language hint",
    "set.ocrLang.hint": "helps Lens read a script it guesses wrong; a wrong hint reads worse than none",
    "set.renderMode.label": "Render as",
    "set.renderMode.opt.canvas": "canvas - a picture laid over the image (default)",
    "set.renderMode.opt.overlay": "overlay - crisp text, can drift on dynamic pages",
    "set.mangaMode.label": "Manga mode",
    "set.mangaMode.hint": "always reflow vertical text, widen the layout area, bigger minimum size",
    "set.concurrency.label": "Pictures translated at once",
    "set.concurrency.hint": "more finishes a page sooner; too many gets requests refused and floods a slow connection",
    // --- settings: Search
    "set.aiPrompt.label": "Default AI question",
    "set.aiPrompt.hint": 'what the "Ask AI" field starts with; blank sends the picture alone',
    "set.rememberQuestion.label": "Remember the last AI question",
    "set.rememberQuestion.hint": "the field starts from what you asked last instead of the default",
    "set.searchLang.label": "Results language",
    "set.searchLang.hint": "the language Google answers in",
    "set.searchTheme.label": "Results theme",
    "set.searchTheme.opt.auto": "auto - follow the system",
    "set.searchTheme.opt.light": "light",
    "set.searchTheme.opt.dark": "dark",
    "set.backgroundTabs.label": "Open results in a background tab",
    "set.backgroundTabs.hint": "keeps you on the page; only where the userscript host opens tabs itself",
    // --- settings: Translation style
    "set.fontFamily.label": "Font family",
    "set.fontFamily.hint": "any CSS font list; blank is the system font. A narrow face fits more text at a larger size",
    "set.fontWeight.label": "Font weight",
    "set.fontWeight.hint": "bolder reads better over a busy picture but is wider, so the text comes out smaller",
    "set.fontWeight.opt.300": "light",
    "set.fontWeight.opt.400": "regular (default)",
    "set.fontWeight.opt.500": "medium",
    "set.fontWeight.opt.600": "semibold",
    "set.fontWeight.opt.700": "bold",
    "set.fontWeight.opt.800": "extra bold",
    "set.textColor.label": "Text colour",
    "set.textColor.hint": "overrides the colour Lens sampled; one colour for every picture can vanish on a dark one",
    "set.outlineColor.label": "Outline colour",
    "set.outlineColor.hint": "overrides the sampled background colour used for the outline",
    "set.fillColor.label": "Fill colour",
    "set.fillColor.hint": "the flat colour behind text where no patch is used; a fixed one shows as boxes on tinted paper",
    "set.outlineScale.label": "Text outline",
    "set.outlineScale.hint": "thicker hides leftovers of the original; too thick closes up small letters. 0 removes it",
    "set.verticalText.label": "Vertical CJK text",
    "set.verticalText.opt.auto": "auto - vertical only for CJK targets",
    "set.verticalText.opt.keep": "keep - always vertical, like Chromium",
    "set.verticalText.opt.horizontal": "horizontal - always reflow",
    "set.textAlign.label": "Text alignment",
    "set.textAlign.opt.auto": "auto - follow the source, like Chromium",
    "set.textAlign.opt.left": "left",
    "set.textAlign.opt.center": "center",
    "set.textAlign.opt.right": "right",
    "set.reflowHorizontal.label": "Re-wrap horizontal text",
    "set.reflowHorizontal.hint": "treats a paragraph as one text area: better in bubbles, less faithful to the source lines",
    "set.reflowHorizontal.opt.off": "off - keep the source lines, like Chromium",
    "set.reflowHorizontal.opt.auto": "auto - only bubbles that would not fit",
    "set.reflowHorizontal.opt.on": "on - every paragraph",
    "set.bubbleShape.label": "Fit text to the bubble's shape",
    "set.bubbleShape.hint": "wraps re-set text to the bubble's outline, read from the picture; off, it gets a rectangle",
    "set.fitToBox.label": "Keep text out of the next bubble",
    "set.fitToBox.hint": "shrinks a paragraph that outgrows its room; off, text stays larger but may overlap",
    "set.keepMinSize.label": "Always keep the minimum size",
    "set.keepMinSize.hint": "text never goes below the minimum size, even if it then leaves its bubble",
    "set.lineSpacing.label": "Line spacing",
    "set.lineSpacing.hint": "re-wrapped text only; looser is easier to read but makes the font smaller",
    "set.minReadablePx.label": "Minimum text size (px)",
    "set.minReadablePx.hint": "enlarges text too small to read; higher values make lines overlap. 0 disables",
    "set.mangaBoxGrowth.label": "Bubble fill (manga mode)",
    "set.mangaBoxGrowth.hint": "how far past the detected box to lay text out; more room means bigger text",
    "set.mangaMinPx.label": "Minimum text size in manga mode (px)",
    "set.mangaMinPx.hint": "the floor manga mode raises the minimum size to",
    "set.drawBackground.label": "Erase the original text",
    "set.drawBackground.hint": "off, the translation is drawn straight over the source and both show",
    "set.eraseMode.label": "How to erase",
    "set.eraseMode.opt.patch": "patch - the server's inpainting, like Chromium",
    "set.eraseMode.opt.hull": "hull - cover the whole text area with its background colour",
    "set.hullPadding.label": "Cover margin",
    "set.hullPadding.hint": "how far past the text the cover extends; more hides residue but eats into the art",
    "set.patchPadding.label": "Patch padding",
    "set.patchPadding.hint": "scales the margin of the server's patch; 1 is Chromium's. More hides glyph edges, and blurs more",
    "set.supersample.label": "Render sharpness",
    "set.supersample.hint": "sharper when zoomed, at the cost of memory and time per picture",
    "set.supersample.opt.1": "1x - smallest images",
    "set.supersample.opt.2": "2x - sharper when zoomed (default)",
    "set.supersample.opt.3": "3x - sharpest, heaviest",
    "set.coverOpacity.label": "Translation opacity",
    "set.coverOpacity.hint": "below 100 the original shows through the translated picture",
    // --- settings: Buttons
    "set.showButton.label": "Show the buttons over images",
    "set.showButton.hint": "off, only the shortcuts and the userscript menu remain",
    "set.autoTranslate.label": "Translate as you scroll",
    "set.autoTranslate.hint": "pictures are translated once most of one is on screen; a site can be set apart either way",
    "set.autoVisible.label": "Translate as you scroll: how much must be visible",
    "set.autoVisible.hint": "of the picture, or of the screen for one taller than it; lower starts sooner and sends more",
    "set.autoMinPx.label": "Translate as you scroll: smallest picture (px)",
    "set.autoMinPx.hint": "its shorter side as shown; keeps avatars, icons and previews out of it",
    "set.autoTextCheck.label": "Translate as you scroll: skip pictures with no text",
    "set.autoTextCheck.hint": "looks at the pixels first; refuses only the plainly bare - skies, flat graphics - and never asks Google about them",
    "set.autoPerMinute.label": "Translate as you scroll: requests per minute",
    "set.autoPerMinute.hint": "the rest wait their turn; pictures answered before cost nothing and do not count",
    "set.pinMinPx.label": "Pinned button: smallest picture (px)",
    "set.pinMinPx.hint": "its shorter side as shown; keeps the button off icons and avatars. A tap on a smaller picture does not bring it either",
    "set.buttonTextCheck.label": "Pinned button: skip pictures with no text",
    "set.buttonTextCheck.hint": "looks at the pixels before offering; only the plainly bare are skipped, and a tap on the picture still brings the button. May load a picture a second time, except with the browser's data saver on",
    "set.skipAds.label": "Skip ads",
    "set.skipAds.hint": "the pinned button, translating as you scroll and translating everything in view leave adverts alone; a tap on one still brings the button",
    "set.dodgeControls.label": "Pinned button: keep off the site's buttons",
    "set.dodgeControls.hint": "moves to another corner when it would cover a control or a bar of the page",
    "set.videoButton.label": "Buttons over videos too",
    "set.videoButton.hint": "and over the poster or preview a player lays on top; the shortcuts work on a video either way",
    "set.buttonMode.label": "When to show them",
    "set.buttonMode.hint": "a touch screen has no hover, and tapping the image is how you turn the page",
    "set.buttonMode.opt.auto": "auto - pinned on a touch screen, on hover otherwise",
    "set.buttonMode.opt.hover": "on hover only",
    "set.buttonMode.opt.pinned": "always, over the image in view",
    "set.buttons.label": "Buttons and their order",
    "set.buttons.hint": "ticked buttons sit over the picture; the order here is also the order of the menu",
    "set.mainAction.label": "Main button",
    "set.mainAction.hint": "the button that appears first and shows progress",
    "set.mainAction.opt.translate": "translate",
    "set.mainAction.opt.search": "search the image",
    "set.mainAction.opt.ask": "ask AI",
    "set.mainAction.opt.area": "select an area",
    "set.mainAction.opt.menu": "open the menu",
    "set.longPressAction.label": "Holding the main button",
    "set.longPressAction.hint": "actions that open a tab may be offered as a link instead when started by a hold",
    "set.longPressAction.opt.peek": "show the original while held",
    "set.longPressAction.opt.translate": "translate",
    "set.longPressAction.opt.search": "search the image",
    "set.longPressAction.opt.ask": "ask AI",
    "set.longPressAction.opt.area": "select an area",
    "set.longPressAction.opt.menu": "open the menu",
    "set.longPressAction.opt.none": "nothing",
    "set.repeatLast.label": "Main button repeats the last action",
    "set.repeatLast.hint": "whatever you last chose from the menu becomes what the main button does",
    "set.buttonSize.label": "Button size",
    "set.buttonSize.hint": "never under 44px on a touch screen",
    "set.buttonSize.opt.s": "small",
    "set.buttonSize.opt.m": "medium",
    "set.buttonSize.opt.l": "large",
    "set.buttonCorner.label": "Corner",
    "set.buttonCorner.opt.tr": "top right",
    "set.buttonCorner.opt.tl": "top left",
    "set.buttonCorner.opt.br": "bottom right",
    "set.buttonCorner.opt.bl": "bottom left",
    "set.idleOpacity.label": "Opacity when not pointed at",
    "set.idleOpacity.hint": "lower keeps the buttons out of the picture until the cursor is on them",
    "set.buttonLabels.label": "Show labels next to icons",
    "set.buttonLabels.hint": "clearer, and covers more of the picture",
    "set.hideDelayMs.label": "Hide delay (ms)",
    "set.hideDelayMs.hint": "how long the buttons stay after the cursor leaves the picture",
    "set.extrasDelayMs.label": "Delay before the other buttons (ms)",
    "set.extrasDelayMs.hint": "so a passing cursor summons one button, not the whole row; 0 shows all at once",
    "set.holdMs.label": "Hold time (ms)",
    "set.holdMs.hint": "how long a press lasts before it counts as a hold; too short and clicks become holds",
    // --- settings: Behaviour
    "set.hotkey.label": "Modifier + click translates",
    "set.hotkey.opt.alt": "Alt + click",
    "set.hotkey.opt.ctrl": "Ctrl + click",
    "set.hotkey.opt.shift": "Shift + click",
    "set.hotkey.opt.none": "off",
    "set.peekKey.label": "Hold to see the original",
    "set.peekKey.hint": "while held, every translation steps aside; let go and it is back",
    "set.peekKey.opt.off": "off - holding the button down still works",
    "set.peekKey.opt.backquote": "` (backtick), held",
    "set.peekKey.opt.shift": "Shift, held",
    "set.peekKey.opt.control": "Ctrl, held",
    "set.keyTranslateAll.label": "Shortcut: translate all in view",
    "set.keyTranslate.label": "Shortcut: translate the picture",
    "set.keyTranslate.hint": "picture shortcuts act on the one under the cursor, or the largest in view",
    "set.keySearch.label": "Shortcut: search the picture",
    "set.keyAsk.label": "Shortcut: ask AI",
    "set.keyArea.label": "Shortcut: select an area",
    "set.keyCopy.label": "Shortcut: copy the text",
    "set.keyUndoAll.label": "Shortcut: undo all on the page",
    "sizes.title": "Size filter · shorter side in pixels",
    "sizes.hover": "Hover",
    "sizes.pin": "Pinned",
    "sizes.auto": "Auto-translate",
    "set.minImageSize.label": "Ignore images under (px)",
    "set.minImageSize.hint": "lower reaches small pictures, and puts a button on icons and avatars",
    "set.frames.label": "Work inside frames",
    "set.frames.hint": "for readers and galleries that show pages in an iframe; small frames such as ads are always left alone",
    "set.followPageTranslation.label": "Follow the browser's page translation",
    "set.followPageTranslation.hint": "when the browser translates the page, its pictures are translated too, into the same language; Show original takes them down",
    // --- settings: Advanced
    "set.jpegQuality.label": "Upload quality",
    "set.jpegQuality.hint": "higher can read fine print better and uploads more; 40% is what Chromium sends",
    "set.maxArea.label": "Upload size limit (pixels)",
    "set.maxArea.hint": "larger pictures are scaled down to this area before upload; 1500000 is Chromium's",
    "set.maxSide.label": "Upload longest side (px)",
    "set.maxSide.hint": "raising it helps tall pages with small text and makes every upload slower; 1600 is Chromium's",
    "set.tileLongImages.label": "Long pictures",
    "set.tileLongImages.hint": "a webtoon strip or a panorama is sent to Lens in overlapping parts, so its text stays readable; one translation is then several requests",
    "set.tileLongImages.opt.auto": "auto - in parts when one upload would be too small",
    "set.tileLongImages.opt.off": "off - always one upload, like Chromium",
    "set.timeoutMs.label": "Request timeout (ms)",
    "set.timeoutMs.hint": "how long to wait for Lens before giving up",
    "set.cacheBytes.label": "Cache in memory (MB)",
    "set.cacheBytes.hint": "remembers answers and renderings for this page, so repeating costs nothing; 0 disables",
    "set.persistCache.label": "Remember across reloads",
    "set.persistCache.hint": "recognises a picture by its pixels, so reopening a page asks Lens nothing",
    "set.storeBytes.label": "Kept across reloads (MB)",
    "set.storeBytes.hint": "stored per site in the browser's own database; oldest answers are dropped first",
    "set.maxCanvasSide.label": "Largest rendered side (px)",
    "set.maxCanvasSide.hint": "caps the sharpness multiple on big pictures; higher uses much more memory",
    "set.region.label": "Client region",
    "set.region.hint": "sent to Lens as the locale region",
    "set.timeZone.label": "Client time zone",
    "set.apiKey.label": "API key",
    "set.apiKey.hint": "only change if you have your own",
    "act.qr": "Scan QR code",
    "menu.qr": "Scan QR code",
    "tool.scanQr": "Scan QR",
    "qr.looking": "Looking for a code...",
    "qr.none": "No QR code found here",
    "qr.unreadable": "This picture cannot be read: {message}",
    "qr.open": "Open",
    "qr.copy": "Copy",
    "qr.copied": "Copied",
    "qr.copyFailed": "Could not copy; select the text by hand",
    "qr.wifi": "Wi-Fi network: {name}",
    "qr.password": "Password: {password}",
    "qr.copyName": "Copy name",
    "qr.copyPassword": "Copy password",
    "qr.notOpened": "A {scheme}: link is not opened, only copied",
    "qr.warn.punycode": "The address has letters from another alphabet that may imitate a familiar site",
    "qr.warn.credentials": "The real address is after the @; what comes before it is a disguise",
    "qr.warn.ip": "The address is a bare IP rather than a site name",
    "qr.warn.insecure": "Not encrypted (http)",
    "qr.hint": "This picture has a QR code",
    "set.qrHint.label": "Offer to scan QR codes",
    "set.qrHint.hint": "looks for a QR code in the picture under the buttons and adds the scan button to the row when it finds one",
    "qr.opened": "Opened {host}",
    "set.qrOpen.label": "Scanned links: open at once",
    "set.qrOpen.hint": "a plain web address opens in a new tab straight away; anything the card would warn about, or that is not a web address, is still only shown. Needs a userscript manager that opens tabs itself, such as Tampermonkey"
  };
  const LOCALES = ["ru", "uk", "de", "es", "fr", "pt-BR", "ja", "zh-CN", "ko", "tr"];
  function placeholdersOf(text2) {
    const names = /* @__PURE__ */ new Set();
    for (const match of text2.matchAll(/\{([A-Za-z][A-Za-z0-9]*)\}/g)) {
      if (match[1]) names.add(match[1]);
    }
    return [...names].sort();
  }
  function format(template, params) {
    if (!params) return template;
    return template.replace(
      /\{([A-Za-z][A-Za-z0-9]*)\}/g,
      (whole, name) => name in params ? String(params[name]) : whole
    );
  }
  function validateLocale(raw, english) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const report = { strings: {}, missing: [], unknown: [], invalid: [] };
    const given = raw;
    for (const [key, value] of Object.entries(given)) {
      const source = Object.hasOwn(english, key) ? english[key] : void 0;
      if (source === void 0) {
        report.unknown.push(key);
        continue;
      }
      if (typeof value !== "string" || !value.trim() || placeholdersOf(value).join() !== placeholdersOf(source).join()) {
        report.invalid.push(key);
        continue;
      }
      report.strings[key] = value;
    }
    for (const key of Object.keys(english)) {
      if (!Object.hasOwn(given, key)) report.missing.push(key);
    }
    return report;
  }
  function pickLocale(preferred, available = LOCALES) {
    const base = (tag) => tag.toLowerCase().split("-")[0] ?? "";
    for (const tag of preferred) {
      if (!tag) continue;
      if (base(tag) === "en") return "en";
      const exact = available.find((code2) => code2.toLowerCase() === tag.toLowerCase());
      if (exact) return exact;
      const sameLanguage = available.find((code2) => base(code2) === base(tag));
      if (sameLanguage) return sameLanguage;
    }
    return "en";
  }
  const RAW = "https://raw.githubusercontent.com/bropines/chrome-lens-userscript";
  function localeUrls(version, code2) {
    const file = `locales/${encodeURIComponent(code2)}.json`;
    return [`${RAW}/v${encodeURIComponent(version)}/${file}`, `${RAW}/main/${file}`];
  }
  async function fetchLocale(urls, get, english, outcome = { answered: false }) {
    for (const url of urls) {
      try {
        const response = await get(url);
        outcome.answered = true;
        if (response.status !== 200) continue;
        const parsed = JSON.parse(new TextDecoder().decode(response.bytes));
        const report = validateLocale(parsed, english);
        if (report) return report.strings;
      } catch (error) {
        if (/\bHTTP \d{3}\b/.test(error?.message ?? "")) outcome.answered = true;
      }
    }
    return null;
  }
  function storedLocale(raw, version, code2, english) {
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== "object") return null;
      const entry = parsed;
      if (entry.version !== version || entry.code !== code2) return null;
      return validateLocale(entry.strings, english)?.strings ?? null;
    } catch {
      return null;
    }
  }
  function ownName(code2) {
    try {
      const name = new Intl.DisplayNames([code2], { type: "language" }).of(code2);
      if (name && name !== code2) return name.charAt(0).toLocaleUpperCase(code2) + name.slice(1);
    } catch {
    }
    return code2;
  }
  const MISS_TTL_MS = 6 * 60 * 60 * 1e3;
  const UNREACHABLE_TTL_MS = 15 * 60 * 1e3;
  function recentMiss(raw, version, code2, now, ttl = MISS_TTL_MS) {
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== "object") return false;
      const miss = parsed;
      if (miss.version !== version || miss.code !== code2 || typeof miss.at !== "number") return false;
      const window2 = typeof miss.ttl === "number" && miss.ttl > 0 && miss.ttl <= ttl ? miss.ttl : ttl;
      const age = now - miss.at;
      return age >= 0 && age < window2;
    } catch {
      return false;
    }
  }
  const LOCALE_KEY = "lens-translate:locale";
  const MISS_KEY = "lens-translate:locale-miss";
  const LOCALE_KEYS = [LOCALE_KEY, MISS_KEY];
  const FETCH_TIMEOUT_MS = 15e3;
  let code = "en";
  let strings = {};
  let generation = 0;
  let requested = "en";
  const listeners = /* @__PURE__ */ new Set();
  function t(key, params) {
    return format(strings[key] ?? EN[key], params);
  }
  function tMaybe(key) {
    if (!Object.hasOwn(EN, key)) return void 0;
    return t(key);
  }
  const currentLocale = () => code;
  function onLocaleChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  function adopt$1(next, dictionary) {
    code = next;
    strings = dictionary;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
      }
    }
  }
  function resolveLanguage(setting) {
    if (setting && setting !== "auto") {
      return LOCALES.includes(setting) ? setting : "en";
    }
    const preferred = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
    return pickLocale(preferred);
  }
  const cached = (wanted) => storedLocale(readStored(LOCALE_KEY), VERSION, wanted, EN);
  async function download(wanted) {
    const outcome = { answered: false };
    const strings2 = await fetchLocale(
      localeUrls(VERSION, wanted),
      (url) => gmTransport.get(url, FETCH_TIMEOUT_MS, { anonymous: true, noFetchFallback: true }),
      EN,
      outcome
    );
    return { strings: strings2, answered: outcome.answered };
  }
  function useLanguage(setting) {
    const wanted = resolveLanguage(setting);
    if (wanted === requested) return;
    requested = wanted;
    generation += 1;
    const mine = generation;
    if (wanted === code) return;
    if (wanted === "en") {
      adopt$1("en", {});
      return;
    }
    const held2 = cached(wanted);
    if (held2) {
      adopt$1(wanted, held2);
      return;
    }
    if (recentMiss(readStored(MISS_KEY), VERSION, wanted, Date.now())) {
      requested = code;
      return;
    }
    void download(wanted).then(({ strings: fetched, answered: answered2 }) => {
      if (!fetched) {
        const miss = {
          version: VERSION,
          code: wanted,
          at: Date.now(),
          ttl: answered2 ? MISS_TTL_MS : UNREACHABLE_TTL_MS
        };
        writeStored(MISS_KEY, miss);
      } else {
        const entry = { version: VERSION, code: wanted, strings: fetched };
        writeStored(LOCALE_KEY, entry);
      }
      if (mine !== generation) return;
      if (fetched) adopt$1(wanted, fetched);
      else requested = code;
    });
  }
  const LANGUAGES = [
    "af",
    "ar",
    "az",
    "be",
    "bg",
    "bn",
    "bs",
    "ca",
    "cs",
    "cy",
    "da",
    "de",
    "el",
    "en",
    "eo",
    "es",
    "et",
    "eu",
    "fa",
    "fi",
    "fil",
    "fr",
    "ga",
    "gl",
    "gu",
    "he",
    "hi",
    "hr",
    "hu",
    "hy",
    "id",
    "is",
    "it",
    "ja",
    "jv",
    "ka",
    "kk",
    "km",
    "kn",
    "ko",
    "ky",
    "lo",
    "lt",
    "lv",
    "mk",
    "ml",
    "mn",
    "mr",
    "ms",
    "my",
    "ne",
    "nl",
    "no",
    "pa",
    "pl",
    "ps",
    "pt",
    "ro",
    "ru",
    "si",
    "sk",
    "sl",
    "sq",
    "sr",
    "sv",
    "sw",
    "ta",
    "te",
    "th",
    "tr",
    "uk",
    "ur",
    "uz",
    "vi",
    "zh-CN",
    "zh-TW",
    "zu"
  ];
  let displayNames = null;
  let namedIn = "";
  function labeller() {
    const locale = currentLocale();
    if (displayNames && namedIn === locale) return displayNames;
    namedIn = locale;
    try {
      const wanted = locale === "en" ? [navigator.language, "en"] : [locale, navigator.language, "en"];
      displayNames = new Intl.DisplayNames(wanted, { type: "language" });
    } catch {
      displayNames = null;
    }
    return displayNames;
  }
  function languageLabel(code2) {
    const name = labeller()?.of(code2);
    return name && name !== code2 ? `${name} (${code2})` : code2;
  }
  function languageOptions(blankLabel) {
    const options = LANGUAGES.map((code2) => [code2, languageLabel(code2)]).sort(
      (a, b) => a[1].localeCompare(b[1])
    );
    return blankLabel ? [["", blankLabel], ...options] : [...options];
  }
  const BUTTON_IDS = [
    "translate",
    "search",
    "ask",
    "area",
    "objects",
    "text",
    "qr",
    "copy",
    "edit",
    "settings",
    "menu"
  ];
  const DEFAULT_BUTTONS = "translate*,search,ask,area,objects,text,qr,copy,edit,settings*,menu*";
  const isButtonId = (value) => BUTTON_IDS.includes(value);
  function parseButtons(raw) {
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (const part of typeof raw === "string" ? raw.split(",") : []) {
      const token = part.trim();
      const pinned = token.endsWith("*");
      const id = pinned ? token.slice(0, -1) : token;
      if (!isButtonId(id) || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, pinned });
    }
    for (const id of BUTTON_IDS) {
      if (!seen.has(id)) out.push({ id, pinned: false });
    }
    return out;
  }
  function serializeButtons(list) {
    return list.map((entry) => entry.pinned ? `${entry.id}*` : entry.id).join(",");
  }
  function moveButton(list, id, delta) {
    const from = list.findIndex((entry) => entry.id === id);
    if (from < 0) return [...list];
    return placeButton(list, id, from + delta);
  }
  function placeButton(list, id, index) {
    const moving = list.find((entry) => entry.id === id);
    if (!moving) return [...list];
    const rest2 = list.filter((entry) => entry.id !== id);
    const at2 = Math.max(0, Math.min(rest2.length, index));
    return [...rest2.slice(0, at2), moving, ...rest2.slice(at2)];
  }
  function togglePinned(list, id) {
    return list.map((entry) => entry.id === id ? { ...entry, pinned: !entry.pinned } : entry);
  }
  function rowOf(list, main) {
    return [main, ...list.filter((entry) => entry.pinned && entry.id !== main).map((entry) => entry.id)];
  }
  const MIN_OPACITY = 40;
  const MAX_OPACITY = 100;
  const OPACITY_STEP = 5;
  function clampOpacity(raw) {
    const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
    if (typeof value !== "number" || !Number.isFinite(value)) return MAX_OPACITY;
    const snapped = Math.round(value / OPACITY_STEP) * OPACITY_STEP;
    return Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, snapped));
  }
  const MODIFIER_CODES = /^(Control|Alt|Shift|Meta|OS)(Left|Right)?$/;
  const MODIFIER_NAMES = ["Ctrl", "Alt", "Shift", "Meta"];
  function parseChord(raw) {
    if (typeof raw !== "string") return null;
    const parts = raw.split("+").map((part) => part.trim()).filter(Boolean);
    const code2 = parts.pop();
    if (!code2 || !/^[A-Z][A-Za-z0-9]*$/.test(code2) || MODIFIER_CODES.test(code2)) return null;
    if (MODIFIER_NAMES.includes(code2)) return null;
    const chord = { ctrl: false, alt: false, shift: false, meta: false, code: code2 };
    for (const part of parts) {
      const name = part.toLowerCase();
      if (name === "ctrl" || name === "control") chord.ctrl = true;
      else if (name === "alt" || name === "option") chord.alt = true;
      else if (name === "shift") chord.shift = true;
      else if (name === "meta" || name === "cmd" || name === "win") chord.meta = true;
      else return null;
    }
    return isBare(chord) ? null : chord;
  }
  function isBare(chord) {
    return !chord.ctrl && !chord.alt && !chord.meta && !/^F\d{1,2}$/.test(chord.code);
  }
  function serializeChord(chord) {
    const parts = [];
    if (chord.ctrl) parts.push("Ctrl");
    if (chord.alt) parts.push("Alt");
    if (chord.shift) parts.push("Shift");
    if (chord.meta) parts.push("Meta");
    parts.push(chord.code);
    return parts.join("+");
  }
  function normalizeChord(raw) {
    const chord = parseChord(raw);
    return chord ? serializeChord(chord) : "";
  }
  function chordFromEvent(event) {
    if (!event.code || MODIFIER_CODES.test(event.code)) return null;
    const chord = {
      ctrl: event.ctrlKey,
      alt: event.altKey,
      shift: event.shiftKey,
      meta: event.metaKey,
      code: event.code
    };
    return isBare(chord) ? null : chord;
  }
  function matchesChord(chord, event) {
    return chord !== null && event.code === chord.code && event.ctrlKey === chord.ctrl && event.altKey === chord.alt && event.shiftKey === chord.shift && event.metaKey === chord.meta;
  }
  function formatChord(raw) {
    const chord = parseChord(raw);
    if (!chord) return "";
    const key = chord.code.replace(/^Key(?=[A-Z]$)/, "").replace(/^Digit(?=\d$)/, "");
    return [...serializeChord(chord).split("+").slice(0, -1), key].join(" + ");
  }
  const STORAGE_KEY = "lens-translate:settings";
  const SETTINGS_KEYS = [STORAGE_KEY];
  const MB = 1024 * 1024;
  const DEFAULTS = {
    targetLang: "ru",
    sourceLang: "",
    ocrLang: "",
    region: "US",
    timeZone: "America/New_York",
    // The key Chromium ships with; also used by owocr and chrome-lens-ocr.
    apiKey: "AIzaSyDr2UxVnv_U85AbhhY8XSHSIavUW0DC-sY",
    timeoutMs: 6e4,
    minImageSize: 50,
    // Chromium's image budget: components/lens/lens_features.cc
    maxArea: 15e5,
    maxSide: 1600,
    tileLongImages: "auto",
    jpegQuality: 0.4,
    showButton: true,
    videoButton: false,
    autoTranslate: false,
    autoVisible: 0.5,
    autoMinPx: 200,
    autoTextCheck: true,
    autoPerMinute: 20,
    buttonMode: "auto",
    pinMinPx: 100,
    skipAds: true,
    buttonTextCheck: true,
    dodgeControls: true,
    qrHint: true,
    qrOpen: false,
    hotkey: "alt",
    keyTranslateAll: "Alt+Shift+KeyT",
    keyTranslate: "",
    keySearch: "",
    keyAsk: "",
    keyArea: "",
    keyCopy: "",
    keyUndoAll: "",
    peekKey: "off",
    fontFamily: "",
    fontWeight: 400,
    textColor: "",
    outlineColor: "",
    fillColor: "",
    drawBackground: true,
    patchPadding: 1,
    verticalText: "auto",
    renderMode: "canvas",
    enabled: true,
    minReadablePx: 12,
    supersample: 2,
    maxCanvasSide: 8e3,
    mangaMinPx: 14,
    cacheBytes: 32 * MB,
    storeBytes: 32 * MB,
    persistCache: true,
    mangaMode: false,
    mangaBoxGrowth: 1.45,
    outlineScale: 1,
    eraseMode: "patch",
    hullPadding: 0.45,
    reflowHorizontal: "auto",
    bubbleShape: true,
    fitToBox: true,
    keepMinSize: false,
    lineSpacing: 1.25,
    textAlign: "auto",
    uiMode: "simple",
    aiPrompt: "What is in this picture?",
    frames: true,
    followPageTranslation: true,
    popupOpacity: MAX_OPACITY,
    uiTheme: "auto",
    uiAccent: "zinc",
    language: "auto",
    coverOpacity: 100,
    buttons: DEFAULT_BUTTONS,
    mainAction: "translate",
    longPressAction: "peek",
    repeatLast: false,
    buttonSize: "m",
    buttonCorner: "tr",
    idleOpacity: 100,
    hideDelayMs: 300,
    extrasDelayMs: 550,
    buttonLabels: false,
    holdMs: 350,
    concurrency: 2,
    rememberQuestion: false,
    searchLang: "",
    searchTheme: "auto",
    backgroundTabs: false
  };
  const TABS = [
    "general",
    "translation",
    "search",
    "appearance",
    "interface",
    "buttons",
    "behaviour",
    "sites",
    "advanced",
    "about"
  ];
  const interfaceLanguages = () => [
    ["auto", t("lang.auto")],
    ["en", ownName("en")],
    ...LOCALES.map((code2) => [code2, ownName(code2)])
  ];
  const FIELDS = [
    // General
    { key: "uiMode", tab: "interface", essential: true, type: "select", options: ["simple", "pro"] },
    { key: "language", tab: "interface", essential: true, type: "select", choices: interfaceLanguages },
    { key: "enabled", tab: "general", essential: true, type: "checkbox" },
    { key: "autoTranslate", tab: "general", essential: true, type: "checkbox" },
    {
      key: "popupOpacity",
      tab: "interface",
      essential: true,
      type: "range",
      min: MIN_OPACITY,
      max: MAX_OPACITY,
      step: OPACITY_STEP,
      unit: "pct"
    },
    {
      key: "uiTheme",
      tab: "interface",
      essential: true,
      type: "select",
      options: ["auto", "light", "dark", "midnight", "dim", "nord", "dusk", "forest", "rose", "coffee", "sepia", "paper"]
    },
    {
      key: "uiAccent",
      tab: "interface",
      essential: true,
      type: "select",
      options: ["zinc", "blue", "cyan", "green", "yellow", "orange", "red", "pink", "violet"]
    },
    // Translation
    { key: "targetLang", tab: "translation", essential: true, type: "select", choices: () => languageOptions() },
    {
      key: "sourceLang",
      tab: "translation",
      essential: true,
      type: "select",
      choices: () => languageOptions(t("lang.detect"))
    },
    { key: "ocrLang", tab: "translation", type: "select", choices: () => languageOptions(t("lang.followTarget")) },
    { key: "mangaMode", tab: "translation", essential: true, type: "checkbox" },
    { key: "renderMode", tab: "translation", type: "select", options: ["canvas", "overlay"] },
    { key: "concurrency", tab: "translation", type: "number", min: 1, max: 6, step: 1 },
    // Search
    { key: "aiPrompt", tab: "search", type: "text", wide: true },
    { key: "rememberQuestion", tab: "search", type: "checkbox" },
    { key: "backgroundTabs", tab: "search", type: "checkbox" },
    {
      key: "searchLang",
      tab: "search",
      type: "select",
      choices: () => languageOptions(t("lang.sameAsTranslation"))
    },
    { key: "searchTheme", tab: "search", type: "select", options: ["auto", "light", "dark"] },
    // Appearance
    { key: "fontFamily", tab: "appearance", type: "text", wide: true },
    { key: "fontWeight", tab: "appearance", type: "select", options: ["300", "400", "500", "600", "700", "800"] },
    { key: "textAlign", tab: "appearance", type: "select", options: ["auto", "left", "center", "right"] },
    { key: "textColor", tab: "appearance", type: "color" },
    { key: "outlineColor", tab: "appearance", type: "color" },
    { key: "outlineScale", tab: "appearance", type: "range", min: 0, max: 8, step: 0.1, unit: "x", wide: true },
    { key: "minReadablePx", tab: "appearance", type: "number", min: 0, max: 64, step: 1 },
    { key: "verticalText", tab: "appearance", type: "select", options: ["auto", "keep", "horizontal"] },
    { key: "reflowHorizontal", tab: "appearance", type: "select", options: ["off", "auto", "on"] },
    { key: "bubbleShape", tab: "appearance", type: "checkbox" },
    { key: "fitToBox", tab: "appearance", type: "checkbox" },
    { key: "keepMinSize", tab: "appearance", type: "checkbox" },
    { key: "lineSpacing", tab: "appearance", type: "range", min: 0.8, max: 2, step: 0.05, unit: "x" },
    { key: "mangaBoxGrowth", tab: "appearance", type: "number", min: 1, max: 3, step: 0.05 },
    { key: "mangaMinPx", tab: "appearance", type: "number", min: 0, max: 64, step: 1 },
    { key: "drawBackground", tab: "appearance", type: "checkbox" },
    { key: "eraseMode", tab: "appearance", type: "select", options: ["patch", "hull"] },
    { key: "fillColor", tab: "appearance", type: "color" },
    { key: "hullPadding", tab: "appearance", type: "range", min: 0, max: 2, step: 0.05, unit: "%" },
    { key: "patchPadding", tab: "appearance", type: "range", min: 0, max: 3, step: 0.05, unit: "x" },
    { key: "supersample", tab: "appearance", type: "select", options: ["1", "2", "3"] },
    { key: "coverOpacity", tab: "appearance", type: "range", min: 20, max: 100, step: 5, unit: "pct" },
    // Buttons
    { key: "showButton", tab: "buttons", type: "checkbox" },
    { key: "videoButton", tab: "buttons", type: "checkbox" },
    { key: "buttonMode", tab: "buttons", essential: true, type: "select", options: ["auto", "hover", "pinned"] },
    { key: "buttonTextCheck", tab: "buttons", type: "checkbox" },
    { key: "skipAds", tab: "buttons", type: "checkbox" },
    { key: "dodgeControls", tab: "buttons", type: "checkbox" },
    { key: "qrHint", tab: "buttons", type: "checkbox" },
    { key: "qrOpen", tab: "buttons", type: "checkbox" },
    { key: "buttons", tab: "buttons", type: "buttons", wide: true },
    { key: "mainAction", tab: "buttons", type: "select", options: ["translate", "search", "ask", "area", "menu"] },
    {
      key: "longPressAction",
      tab: "buttons",
      type: "select",
      options: ["peek", "translate", "search", "ask", "area", "menu", "none"]
    },
    { key: "repeatLast", tab: "buttons", type: "checkbox" },
    { key: "buttonLabels", tab: "buttons", type: "checkbox" },
    { key: "buttonSize", tab: "buttons", type: "select", options: ["s", "m", "l"] },
    { key: "buttonCorner", tab: "buttons", type: "select", options: ["tr", "tl", "br", "bl"] },
    { key: "idleOpacity", tab: "buttons", type: "range", min: 20, max: 100, step: 5, unit: "pct" },
    { key: "hideDelayMs", tab: "buttons", type: "number", min: 0, max: 5e3, step: 50 },
    { key: "extrasDelayMs", tab: "buttons", type: "number", min: 0, max: 5e3, step: 50 },
    { key: "holdMs", tab: "buttons", type: "number", min: 150, max: 2e3, step: 50 },
    // Behaviour
    { key: "minImageSize", tab: "behaviour", type: "range", min: 10, max: 2e3, step: 10, unit: "px", wide: true },
    { key: "pinMinPx", tab: "behaviour", type: "range", min: 50, max: 1e3, step: 10, unit: "px", wide: true },
    { key: "autoMinPx", tab: "behaviour", type: "range", min: 50, max: 2e3, step: 10, unit: "px", wide: true },
    { key: "hotkey", tab: "behaviour", type: "select", options: ["alt", "ctrl", "shift", "none"] },
    { key: "peekKey", tab: "behaviour", type: "select", options: ["off", "backquote", "shift", "control"] },
    { key: "keyTranslateAll", tab: "behaviour", type: "chord" },
    { key: "keyTranslate", tab: "behaviour", type: "chord" },
    { key: "keySearch", tab: "behaviour", type: "chord" },
    { key: "keyAsk", tab: "behaviour", type: "chord" },
    { key: "keyArea", tab: "behaviour", type: "chord" },
    { key: "keyCopy", tab: "behaviour", type: "chord" },
    { key: "keyUndoAll", tab: "behaviour", type: "chord" },
    { key: "autoVisible", tab: "behaviour", type: "range", min: 0.2, max: 1, step: 0.05, unit: "%" },
    { key: "autoTextCheck", tab: "behaviour", type: "checkbox" },
    { key: "autoPerMinute", tab: "behaviour", type: "number", min: 1, max: 120, step: 1 },
    { key: "frames", tab: "behaviour", type: "checkbox" },
    { key: "followPageTranslation", tab: "behaviour", type: "checkbox" },
    // Advanced
    { key: "jpegQuality", tab: "advanced", type: "range", min: 0.1, max: 1, step: 0.05, unit: "%" },
    { key: "maxArea", tab: "advanced", type: "number", min: 1e5, max: 16e6, step: 1e5 },
    { key: "maxSide", tab: "advanced", type: "number", min: 400, max: 8e3, step: 100 },
    { key: "tileLongImages", tab: "advanced", type: "select", options: ["auto", "off"] },
    { key: "timeoutMs", tab: "advanced", type: "number", min: 5e3, max: 3e5, step: 1e3 },
    { key: "cacheBytes", tab: "advanced", type: "number", min: 0, max: 1024, step: 4, scale: MB },
    { key: "persistCache", tab: "advanced", type: "checkbox" },
    { key: "storeBytes", tab: "advanced", type: "number", min: 0, max: 1024, step: 4, scale: MB },
    { key: "maxCanvasSide", tab: "advanced", type: "number", min: 2e3, max: 16e3, step: 500 },
    { key: "region", tab: "advanced", type: "text" },
    { key: "timeZone", tab: "advanced", type: "text" },
    { key: "apiKey", tab: "advanced", type: "text", wide: true }
  ];
  const fieldLabel = (field) => t(`set.${field.key}.label`);
  const fieldHint = (field) => tMaybe(`set.${field.key}.hint`);
  function fieldChoices(field) {
    if (field.choices) return field.choices();
    return (field.options ?? []).map(
      (value) => [value, tMaybe(`set.${field.key}.opt.${value}`) ?? value]
    );
  }
  function fieldMatches(field, query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return [fieldLabel(field), fieldHint(field) ?? "", field.key].some(
      (text2) => text2.toLowerCase().includes(needle)
    );
  }
  let cache$1 = null;
  function merge(stored2) {
    const merged = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS)) {
      if (Object.hasOwn(stored2, key) && stored2[key] !== void 0) merged[key] = stored2[key];
    }
    if (stored2["batchHotkey"] === false && !Object.hasOwn(stored2, "keyTranslateAll")) {
      merged["keyTranslateAll"] = "";
    }
    merged["fontFamily"] = typeof merged["fontFamily"] === "string" ? cleanFontFamily(merged["fontFamily"]) : DEFAULTS.fontFamily;
    if (typeof merged["reflowHorizontal"] === "boolean") {
      merged["reflowHorizontal"] = merged["reflowHorizontal"] ? "on" : "auto";
    }
    return merged;
  }
  function getSettings() {
    if (!cache$1) {
      let stored2 = {};
      try {
        const raw = readStored(STORAGE_KEY);
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (parsed && typeof parsed === "object") stored2 = parsed;
      } catch {
        stored2 = {};
      }
      cache$1 = merge(stored2);
    }
    return cache$1;
  }
  function reloadSettings() {
    cache$1 = null;
    return getSettings();
  }
  function saveSettings(patch) {
    cache$1 = { ...getSettings(), ...patch };
    writeStored(STORAGE_KEY, cache$1);
    return cache$1;
  }
  const COLOUR = /^#[0-9a-f]{6}$/i;
  function clampTo(field, value) {
    const scale = field.scale ?? 1;
    let out = value;
    if (field.min !== void 0) out = Math.max(field.min * scale, out);
    if (field.max !== void 0) out = Math.min(field.max * scale, out);
    return out;
  }
  function sanitize(field, raw) {
    const fallback = DEFAULTS[field.key];
    switch (field.type) {
      case "checkbox":
        return typeof raw === "boolean" ? raw : void 0;
      case "number":
      case "range": {
        if (typeof raw !== "number" || !Number.isFinite(raw)) return void 0;
        if (field.key === "popupOpacity") return clampOpacity(raw);
        return clampTo(field, raw);
      }
      case "select": {
        if (field.key === "reflowHorizontal" && typeof raw === "boolean") return raw ? "on" : "auto";
        if (field.key === "uiAccent" && raw === "rose") return "pink";
        const text2 = String(raw);
        if (typeof raw !== "string" && typeof raw !== "number") return void 0;
        if (!fieldChoices(field).some(([value]) => value === text2)) return void 0;
        return typeof fallback === "number" ? Number(text2) : text2;
      }
      case "color":
        if (typeof raw !== "string") return void 0;
        return raw === "" || COLOUR.test(raw) ? raw.toLowerCase() : void 0;
      case "chord":
        return typeof raw === "string" ? normalizeChord(raw) : void 0;
      case "buttons":
        return typeof raw === "string" ? serializeButtons(parseButtons(raw)) : void 0;
      case "text":
        if (typeof raw !== "string") return void 0;
        return field.key === "fontFamily" ? cleanFontFamily(raw) : raw.trim();
    }
  }
  const FONT_FAMILY_MAX = 200;
  function cleanFontFamily(raw) {
    return raw.replace(/[;{}<>\\\r\n\t\f\v]/g, "").trim().slice(0, FONT_FAMILY_MAX).trim();
  }
  function formPatch(entries2) {
    const patch = {};
    for (const [field, now, initial] of entries2) {
      if (now === initial) continue;
      patch[field.key] = coerce(field, now);
    }
    return patch;
  }
  function settingsDiffer(a, b) {
    return FIELDS.some((field) => a[field.key] !== b[field.key]);
  }
  function coerce(field, raw) {
    let candidate2 = raw;
    if (field.type === "checkbox") candidate2 = Boolean(raw);
    else if (field.type === "number" || field.type === "range") {
      candidate2 = String(raw).trim() === "" ? Number.NaN : Number(raw) * (field.scale ?? 1);
      if (field.scale && Number.isFinite(candidate2)) candidate2 = Math.round(candidate2);
    }
    return sanitize(field, candidate2) ?? DEFAULTS[field.key];
  }
  function shown(field, value) {
    if (field.scale && typeof value === "number") return String(Math.round(value / field.scale * 10) / 10);
    return String(value);
  }
  const EXPORT_MARK = "lens-translate";
  function exportSettings(settings, version) {
    const ordered = {};
    for (const key of Object.keys(DEFAULTS).sort()) ordered[key] = settings[key];
    return `${JSON.stringify({ [EXPORT_MARK]: version, settings: ordered }, null, 2)}
`;
  }
  function importSettings(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const outer = raw;
    const inner = Object.hasOwn(outer, EXPORT_MARK) ? outer["settings"] : outer;
    if (!inner || typeof inner !== "object" || Array.isArray(inner)) return null;
    const report = { patch: {}, applied: [], unknown: [], invalid: [] };
    const patch = {};
    for (const [key, value] of Object.entries(inner)) {
      const field = FIELDS.find((candidate2) => candidate2.key === key);
      if (!field) {
        report.unknown.push(key);
        continue;
      }
      const clean = sanitize(field, value);
      if (clean === void 0) {
        report.invalid.push(key);
        continue;
      }
      patch[key] = clean;
      report.applied.push(key);
    }
    report.patch = patch;
    return report.applied.length || report.unknown.length || report.invalid.length ? report : null;
  }
  const F = {
    AppliedFilter: {
      filterType: 1,
      translate: 3
    },
    AppliedFilter_Translate: {
      targetLanguage: 1,
      sourceLanguage: 2
    },
    AppliedFilters: {
      filter: 1
    },
    CenterRotatedBox: {
      centerX: 1,
      centerY: 2,
      width: 3,
      height: 4,
      rotationZ: 5,
      coordinateType: 6
    },
    ClientImage: {
      imageContent: 1
    },
    DeepGleamData: {
      translation: 10
    },
    Geometry: {
      boundingBox: 1
    },
    ImageCrop: {
      image: 2,
      zoomedCrop: 3
    },
    ImageData: {
      payload: 1,
      imageMetadata: 3
    },
    ImageMetadata: {
      width: 1,
      height: 2
    },
    ImagePayload: {
      imageBytes: 1
    },
    LensOverlayClientContext: {
      platform: 1,
      surface: 2,
      localeContext: 4,
      clientFilters: 17,
      renderingContext: 20
    },
    LensOverlayInteractionRequest: {
      requestContext: 1,
      interactionRequestMetadata: 2,
      imageCrop: 3
    },
    LensOverlayInteractionRequestMetadata: {
      type: 1,
      selectionMetadata: 2,
      queryMetadata: 4
    },
    LensOverlayInteractionRequestMetadata_QueryMetadata: {
      textQuery: 2
    },
    LensOverlayInteractionRequestMetadata_SelectionMetadata: {
      region: 2,
      object: 3
    },
    LensOverlayInteractionRequestMetadata_SelectionMetadata_Object: {
      objectId: 1
    },
    LensOverlayInteractionRequestMetadata_SelectionMetadata_Region: {
      region: 1
    },
    LensOverlayObjectsRequest: {
      requestContext: 1,
      imageData: 3
    },
    LensOverlayObjectsResponse: {
      overlayObjects: 2,
      text: 3,
      deepGleams: 4
    },
    LensOverlayRequestContext: {
      requestId: 3,
      clientContext: 4
    },
    LensOverlayRequestId: {
      uuid: 1,
      sequenceId: 2,
      imageSequenceId: 3,
      analyticsId: 4,
      longContextId: 9,
      routingInfo: 6,
      timeUsec: 7,
      contextId: 12
    },
    LensOverlayServerClusterInfoRequest: {
      enableSearchSessionId: 1,
      surface: 2,
      platform: 3,
      renderingContext: 4
    },
    LensOverlayServerClusterInfoResponse: {
      serverSessionId: 1,
      searchSessionId: 2,
      routingInfo: 3
    },
    LensOverlayServerError: {
      errorType: 1
    },
    LensOverlayServerRequest: {
      objectsRequest: 1,
      interactionRequest: 2
    },
    LensOverlayServerResponse: {
      error: 1,
      objectsResponse: 2
    },
    LocaleContext: {
      language: 1,
      region: 2,
      timeZone: 3
    },
    OverlayObject: {
      id: 1,
      geometry: 2
    },
    RenderingContext: {
      renderingEnvironment: 2
    },
    Text: {
      textLayout: 1,
      contentLanguage: 2
    },
    TextLayout: {
      paragraphs: 1
    },
    TextLayout_Line: {
      words: 1,
      geometry: 2
    },
    TextLayout_Paragraph: {
      lines: 2,
      geometry: 3,
      writingDirection: 4
    },
    TextLayout_Word: {
      plainText: 2,
      textSeparator: 3,
      geometry: 4,
      type: 5,
      formulaMetadata: 6
    },
    TextLayout_Word_FormulaMetadata: {
      latex: 1
    },
    TextQuery: {
      query: 1
    },
    TranslationData: {
      status: 1,
      targetLanguage: 2,
      sourceLanguage: 3,
      translation: 4,
      line: 5,
      writingDirection: 7,
      alignment: 8
    },
    TranslationData_BackgroundImageData: {
      backgroundImage: 1,
      verticalPadding: 4,
      horizontalPadding: 5
    },
    TranslationData_Line: {
      style: 3,
      word: 5,
      backgroundImageData: 9
    },
    TranslationData_Line_Word: {
      start: 1,
      end: 2
    },
    TranslationData_Status: {
      code: 1
    },
    TranslationData_TextStyle: {
      textColor: 1,
      backgroundPrimaryColor: 2
    },
    ZoomedCrop: {
      crop: 1,
      parentWidth: 2,
      parentHeight: 3,
      zoom: 4
    }
  };
  const Wire = {
    Varint: 0,
    Fixed64: 1,
    Length: 2,
    Fixed32: 5
  };
  function encodeVarint(value) {
    if (typeof value === "number" && !Number.isInteger(value)) {
      throw new RangeError(`${value} is not an integer, so it has no varint encoding`);
    }
    let v = BigInt.asUintN(64, BigInt(value));
    const out = [];
    while (v > 127n) {
      out.push(Number(v & 127n) | 128);
      v >>= 7n;
    }
    out.push(Number(v));
    return out;
  }
  function writer() {
    const parts = [];
    const self2 = {
      raw(bytes2) {
        parts.push(bytes2);
        return self2;
      },
      tag(field, wire) {
        return self2.raw(encodeVarint(field * 8 + wire));
      },
      int(field, value) {
        if (!value) return self2;
        return self2.tag(field, Wire.Varint).raw(encodeVarint(value));
      },
      str(field, value) {
        if (!value) return self2;
        const bytes2 = new TextEncoder().encode(value);
        return self2.tag(field, Wire.Length).raw(encodeVarint(bytes2.length)).raw(bytes2);
      },
      bytes(field, value) {
        if (!value || !value.length) return self2;
        return self2.tag(field, Wire.Length).raw(encodeVarint(value.length)).raw(value);
      },
      float(field, value) {
        if (!value) return self2;
        const out = new Uint8Array(4);
        new DataView(out.buffer).setFloat32(0, value, true);
        return self2.tag(field, Wire.Fixed32).raw(out);
      },
      sub(field, build) {
        const inner = writer();
        build(inner);
        const bytes2 = inner.finish();
        if (!bytes2.length) return self2;
        return self2.tag(field, Wire.Length).raw(encodeVarint(bytes2.length)).raw(bytes2);
      },
      finish() {
        let length2 = 0;
        for (const part of parts) length2 += part.length;
        const out = new Uint8Array(length2);
        let offset = 0;
        for (const part of parts) {
          out.set(part, offset);
          offset += part.length;
        }
        return out;
      }
    };
    return self2;
  }
  const MAX_VARINT_BYTES = 10;
  function decode(buf) {
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const out = {};
    let p2 = 0;
    const readVarint = () => {
      let shift = 0n;
      let result = 0n;
      for (let read = 0; read < MAX_VARINT_BYTES; read += 1) {
        const byte = buf[p2++];
        if (byte === void 0) throw new Error("Truncated protobuf varint");
        result |= BigInt(byte & 127) << shift;
        if (!(byte & 128)) return result;
        shift += 7n;
      }
      throw new Error(`Malformed protobuf varint at byte ${p2}: longer than ${MAX_VARINT_BYTES} bytes`);
    };
    const need = (count, what) => {
      if (count < 0 || p2 + count > buf.length) {
        throw new Error(
          `Truncated protobuf ${what}: needs ${count} bytes at byte ${p2}, ${buf.length - p2} left`
        );
      }
    };
    while (p2 < buf.length) {
      const key = Number(readVarint());
      const field = key >> 3;
      const wire = key & 7;
      let value;
      switch (wire) {
        case Wire.Varint:
          value = readVarint();
          break;
        case Wire.Fixed64:
          need(8, "fixed64");
          value = view.getFloat64(p2, true);
          p2 += 8;
          break;
        case Wire.Length: {
          const length2 = Number(readVarint());
          need(length2, "length-delimited field");
          value = buf.subarray(p2, p2 + length2);
          p2 += length2;
          break;
        }
        case Wire.Fixed32:
          need(4, "fixed32");
          value = view.getFloat32(p2, true);
          p2 += 4;
          break;
        default:
          throw new Error(`Unsupported protobuf wire type ${wire} at byte ${p2}`);
      }
      (out[field] ??= []).push(value);
    }
    return out;
  }
  function one(msg, field) {
    return msg?.[field]?.[0];
  }
  function all(msg, field) {
    return msg?.[field] ?? [];
  }
  function bytes(msg, field) {
    const value = one(msg, field);
    return value instanceof Uint8Array ? value : null;
  }
  function sub(msg, field) {
    const value = bytes(msg, field);
    return value ? decode(value) : null;
  }
  function subs(msg, field) {
    return all(msg, field).filter((value) => value instanceof Uint8Array).map(decode);
  }
  function text$1(msg, field) {
    const value = bytes(msg, field);
    return value ? new TextDecoder().decode(value) : "";
  }
  function num(msg, field, fallback = 0) {
    const value = one(msg, field);
    if (value === void 0 || value instanceof Uint8Array) return fallback;
    return Number(value);
  }
  const PLATFORM_WEB = 3;
  const SURFACE_CHROMIUM = 4;
  const FILTER_TRANSLATE$1 = 2;
  const FILTER_AUTO$1 = 7;
  const RENDERING_ENV_LENS_OVERLAY = 14;
  function randomUuid() {
    const high = BigInt(Math.floor(Math.random() * 1073741824));
    const low = BigInt(Math.floor(Math.random() * 4294967296));
    return high << 32n | low;
  }
  function writeClientContext(client, settings, translate) {
    client.int(F.LensOverlayClientContext.platform, PLATFORM_WEB);
    client.int(F.LensOverlayClientContext.surface, SURFACE_CHROMIUM);
    client.sub(
      F.LensOverlayClientContext.localeContext,
      (locale) => locale.str(F.LocaleContext.language, settings.ocrLang || settings.targetLang).str(F.LocaleContext.region, settings.region).str(F.LocaleContext.timeZone, settings.timeZone)
    );
    client.sub(
      F.LensOverlayClientContext.clientFilters,
      (filters) => filters.sub(F.AppliedFilters.filter, (filter) => {
        if (!translate) {
          filter.int(F.AppliedFilter.filterType, FILTER_AUTO$1);
          return;
        }
        filter.int(F.AppliedFilter.filterType, FILTER_TRANSLATE$1);
        filter.sub(
          F.AppliedFilter.translate,
          (t2) => t2.str(F.AppliedFilter_Translate.targetLanguage, settings.targetLang).str(F.AppliedFilter_Translate.sourceLanguage, settings.sourceLang)
        );
      })
    );
    client.sub(
      F.LensOverlayClientContext.renderingContext,
      (rendering) => rendering.int(F.RenderingContext.renderingEnvironment, RENDERING_ENV_LENS_OVERLAY)
    );
  }
  function writeImageData(data, image) {
    data.sub(F.ImageData.payload, (payload) => payload.bytes(F.ImagePayload.imageBytes, image.imageBytes));
    data.sub(
      F.ImageData.imageMetadata,
      (meta) => meta.int(F.ImageMetadata.width, image.width).int(F.ImageMetadata.height, image.height)
    );
  }
  function buildRequest(image, settings) {
    return writer().sub(F.LensOverlayServerRequest.objectsRequest, (objects) => {
      objects.sub(F.LensOverlayObjectsRequest.requestContext, (ctx) => {
        ctx.sub(
          F.LensOverlayRequestContext.requestId,
          (id) => id.int(F.LensOverlayRequestId.uuid, randomUuid()).int(F.LensOverlayRequestId.sequenceId, 1).int(F.LensOverlayRequestId.imageSequenceId, 1)
        );
        ctx.sub(
          F.LensOverlayRequestContext.clientContext,
          (client) => writeClientContext(client, settings, Boolean(settings.targetLang))
        );
      });
      objects.sub(F.LensOverlayObjectsRequest.imageData, (data) => writeImageData(data, image));
    }).finish();
  }
  const TRANSLATION_SUCCESS = 1;
  const WORD_TYPE_FORMULA = 1;
  function parseGeometry(geometry) {
    const box = sub(geometry, F.Geometry.boundingBox);
    if (!box) return null;
    return {
      cx: num(box, F.CenterRotatedBox.centerX),
      cy: num(box, F.CenterRotatedBox.centerY),
      w: num(box, F.CenterRotatedBox.width),
      h: num(box, F.CenterRotatedBox.height),
      // rotation_z is clockwise radians; CSS rotate() takes clockwise degrees.
      angle: num(box, F.CenterRotatedBox.rotationZ) * 180 / Math.PI
    };
  }
  function parseWord(word) {
    const parsed = {
      text: text$1(word, F.TextLayout_Word.plainText),
      separator: text$1(word, F.TextLayout_Word.textSeparator),
      geometry: parseGeometry(sub(word, F.TextLayout_Word.geometry))
    };
    if (num(word, F.TextLayout_Word.type) === WORD_TYPE_FORMULA) {
      parsed.type = "FORMULA";
      parsed.latex = text$1(sub(word, F.TextLayout_Word.formulaMetadata), F.TextLayout_Word_FormulaMetadata.latex);
    }
    return parsed;
  }
  function paragraphsOf(objects) {
    const layout = sub(sub(objects, F.LensOverlayObjectsResponse.text), F.Text.textLayout);
    return subs(layout, F.TextLayout.paragraphs);
  }
  function parseOcr(objects) {
    return paragraphsOf(objects).map((paragraph) => ({
      writingDirection: num(paragraph, F.TextLayout_Paragraph.writingDirection),
      geometry: parseGeometry(sub(paragraph, F.TextLayout_Paragraph.geometry)),
      lines: subs(paragraph, F.TextLayout_Paragraph.lines).map((line2) => {
        const words = subs(line2, F.TextLayout_Line.words).map(parseWord);
        return {
          text: words.map((w) => w.text + w.separator).join("").trim(),
          words,
          geometry: parseGeometry(sub(line2, F.TextLayout_Line.geometry))
        };
      })
    }));
  }
  function parseBackground(line2) {
    const data = sub(line2, F.TranslationData_Line.backgroundImageData);
    if (!data) return null;
    const image = bytes(data, F.TranslationData_BackgroundImageData.backgroundImage);
    if (!image) return null;
    return {
      bytes: image,
      vPad: num(data, F.TranslationData_BackgroundImageData.verticalPadding),
      hPad: num(data, F.TranslationData_BackgroundImageData.horizontalPadding)
    };
  }
  function parseTranslation(objects) {
    const paragraphs = paragraphsOf(objects);
    const gleams = subs(objects, F.LensOverlayObjectsResponse.deepGleams);
    const blocks = [];
    paragraphs.forEach((paragraph, index) => {
      const gleam = gleams[index];
      const translation = gleam ? sub(gleam, F.DeepGleamData.translation) : null;
      if (!translation) return;
      if (num(sub(translation, F.TranslationData.status), F.TranslationData_Status.code) !== TRANSLATION_SUCCESS) return;
      const sourceLines = subs(paragraph, F.TextLayout_Paragraph.lines);
      const translatedLines = subs(translation, F.TranslationData.line);
      if (sourceLines.length !== translatedLines.length) return;
      const lines = translatedLines.map((line2, i) => {
        const style = sub(line2, F.TranslationData_Line.style);
        const source = sourceLines[i];
        return {
          words: subs(line2, F.TranslationData_Line.word).map(
            (word) => [num(word, F.TranslationData_Line_Word.start), num(word, F.TranslationData_Line_Word.end)]
          ),
          textColor: num(style, F.TranslationData_TextStyle.textColor),
          bgColor: num(style, F.TranslationData_TextStyle.backgroundPrimaryColor),
          geometry: source ? parseGeometry(sub(source, F.TextLayout_Line.geometry)) : null,
          background: parseBackground(line2)
        };
      });
      blocks.push({
        translation: text$1(translation, F.TranslationData.translation),
        geometry: parseGeometry(sub(paragraph, F.TextLayout_Paragraph.geometry)),
        sourceLang: text$1(translation, F.TranslationData.sourceLanguage),
        targetLang: text$1(translation, F.TranslationData.targetLanguage),
        writingDirection: num(translation, F.TranslationData.writingDirection),
        alignment: num(translation, F.TranslationData.alignment),
        lines
      });
    });
    return blocks;
  }
  function parseResponse(raw) {
    const response = decode(raw);
    const error = sub(response, F.LensOverlayServerResponse.error);
    const errorType = error ? num(error, F.LensOverlayServerError.errorType) : 0;
    if (errorType) throw new Error(`Lens returned server error type ${errorType}`);
    const objects = sub(response, F.LensOverlayServerResponse.objectsResponse);
    if (!objects) return { contentLanguage: "", ocr: [], blocks: [] };
    return {
      contentLanguage: text$1(sub(objects, F.LensOverlayObjectsResponse.text), F.Text.contentLanguage),
      ocr: parseOcr(objects),
      blocks: parseTranslation(objects)
    };
  }
  const FILTER_TRANSLATE = 2;
  const FILTER_AUTO = 7;
  function jsonRequest(imageBase64, width, height, settings) {
    const translate = Boolean(settings.targetLang);
    const compact = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value));
    return JSON.stringify({
      objectsRequest: {
        requestContext: {
          requestId: { uuid: randomUuid().toString(), sequenceId: 1, imageSequenceId: 1 },
          clientContext: {
            platform: PLATFORM_WEB,
            surface: SURFACE_CHROMIUM,
            localeContext: compact({
              language: settings.ocrLang || settings.targetLang,
              region: settings.region,
              timeZone: settings.timeZone
            }),
            clientFilters: {
              filter: [
                translate ? {
                  filterType: FILTER_TRANSLATE,
                  translate: compact({ targetLanguage: settings.targetLang, sourceLanguage: settings.sourceLang })
                } : { filterType: FILTER_AUTO }
              ]
            },
            renderingContext: { renderingEnvironment: RENDERING_ENV_LENS_OVERLAY }
          }
        },
        imageData: { payload: { imageBytes: imageBase64 }, imageMetadata: { width, height } }
      }
    });
  }
  function toBase64(bytes2) {
    let binary = "";
    for (let i = 0; i < bytes2.length; i += 32768) {
      binary += String.fromCharCode(...bytes2.subarray(i, i + 32768));
    }
    return btoa(binary);
  }
  function fromBase64(text2) {
    const clean = text2.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(clean);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  }
  function isBase64Text(bytes2) {
    const head = bytes2.subarray(0, 256);
    if (!head.length) return false;
    for (const byte of head) {
      const ok = byte >= 65 && byte <= 90 || byte >= 97 && byte <= 122 || byte >= 48 && byte <= 57 || byte === 43 || byte === 47 || byte === 61 || byte === 45 || byte === 95 || byte === 10 || byte === 13;
      if (!ok) return false;
    }
    return true;
  }
  async function reencode(jpeg, width, height, scale, quality) {
    const bitmap = await createImageBitmap(new Blob([jpeg], { type: "image/jpeg" }));
    try {
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not get a 2d canvas context");
      ctx.drawImage(bitmap, 0, 0, w, h);
      const blob = await new Promise((resolve2) => canvas.toBlob(resolve2, "image/jpeg", quality));
      if (!blob) throw new Error("Could not encode the smaller picture");
      return { bytes: new Uint8Array(await blob.arrayBuffer()), width: w, height: h };
    } finally {
      bitmap.close();
    }
  }
  const STEPS = [
    [1, 0.7],
    [1, 0.55],
    [0.85, 0.55],
    [0.72, 0.55],
    [0.6, 0.5],
    [0.5, 0.5],
    [0.4, 0.45],
    [0.3, 0.4]
  ];
  function textAlternative(image, settings, url) {
    return {
      async build(fits) {
        const wrap = (body2) => ({
          url: `${url}?%24alt=proto`,
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": settings.apiKey,
            "X-Goog-Encode-Response-If-Executable": "base64"
          },
          body: body2
        });
        const first = jsonRequest(toBase64(image.imageBytes), image.width, image.height, settings);
        if (fits(first)) return wrap(first);
        for (const [scale, quality] of STEPS) {
          const smaller = await reencode(image.imageBytes, image.width, image.height, scale, quality);
          const body2 = jsonRequest(toBase64(smaller.bytes), smaller.width, smaller.height, settings);
          if (fits(body2)) return wrap(body2);
        }
        throw new Error("The picture does not fit what this userscript host can send, even made small");
      },
      decode(bytes2) {
        return isBase64Text(bytes2) ? fromBase64(new TextDecoder().decode(bytes2)) : bytes2;
      }
    };
  }
  const LENS_ENDPOINT = "https://lensfrontend-pa.googleapis.com/v1/crupload";
  const IMAGE_TIMEOUT_MS = 3e4;
  async function callLens(image, settings) {
    const response = await getTransport().post({
      url: LENS_ENDPOINT,
      headers: {
        "Content-Type": "application/x-protobuf",
        "X-Goog-Api-Key": settings.apiKey
      },
      body: buildRequest(image, settings),
      timeoutMs: settings.timeoutMs,
      text: textAlternative(image, settings, LENS_ENDPOINT)
    });
    try {
      return parseResponse(response.bytes);
    } catch (e) {
      throw new Error(`Could not parse the Lens response: ${e.message}`);
    }
  }
  async function fetchImageBlob(url) {
    const transport = getTransport();
    let response;
    try {
      response = await transport.get(url, IMAGE_TIMEOUT_MS, {
        ...typeof location === "undefined" ? {} : { referer: location.href }
      });
    } catch (error) {
      const hint = transport.hint?.() ?? "";
      throw new Error(`Could not fetch the image (${error.message}).${hint}`);
    }
    return new Blob([response.bytes], { type: response.contentType });
  }
  const CONTROL_URL = "https://fonts.googleapis.com/css?family=Roboto";
  const PROBE_TIMEOUT_MS = 12e3;
  const TRANSPORTS = ["gm", "fetch"];
  function targets$1() {
    const settings = getSettings();
    return [
      [
        "lens",
        {
          url: LENS_ENDPOINT,
          method: "POST",
          headers: {
            "Content-Type": "application/x-protobuf",
            "X-Goog-Api-Key": settings.apiKey
          }
        }
      ],
      ["control", { url: CONTROL_URL, method: "GET", headers: {} }]
    ];
  }
  const answered = (result) => result.startsWith("HTTP");
  function verdict(results) {
    const gmLens = answered(results.get("gm -> lens") ?? "");
    const fetchLens = answered(results.get("fetch -> lens") ?? "");
    const anyControl = answered(results.get("gm -> control") ?? "") || answered(results.get("fetch -> control") ?? "");
    if (gmLens && fetchLens) {
      return t("diag.both");
    }
    if (fetchLens) {
      return t("diag.fetchOnly");
    }
    if (gmLens) {
      return t("diag.gmOnly");
    }
    if (anyControl) {
      return t("diag.blocked");
    }
    return t("diag.offline");
  }
  function pageFacts(context) {
    const minSize = getSettings().minImageSize;
    const found = collect$1(minSize);
    const counts = /* @__PURE__ */ new Map();
    let biggest = "";
    let biggestArea = 0;
    for (const target of found) {
      counts.set(target.kind, (counts.get(target.kind) ?? 0) + 1);
      const rect2 = target.element.getBoundingClientRect();
      const area = rect2.width * rect2.height;
      if (area > biggestArea) {
        biggestArea = area;
        biggest = `${target.kind} ${Math.round(rect2.width)}x${Math.round(rect2.height)}`;
      }
    }
    const tally = [...counts].map(([kind, n]) => `${n} ${kind}`).join(", ") || "nothing";
    return [
      `page: ${window.location.href.slice(0, 80)}`,
      `button: ${context.pinned ? "pinned" : "on hover"}, minimum size ${minSize}px`,
      `found: ${tally}`,
      `biggest: ${biggest || "-"}`,
      `images in document: ${document.images.length}`
    ];
  }
  async function diagnose(context) {
    const lines = [...hostFacts(), ...pageFacts(context), ""];
    const results = /* @__PURE__ */ new Map();
    for (const [label, target] of targets$1()) {
      for (const transport of TRANSPORTS) {
        const key = `${transport} -> ${label}`;
        const result = await probe(transport, target, PROBE_TIMEOUT_MS);
        results.set(key, result);
        lines.push(`${key.padEnd(16)} ${result}`);
      }
    }
    lines.push("", verdict(results));
    return lines.join("\n");
  }
  function ocrOnly(result) {
    return !result.blocks.length && result.ocr.some((paragraph) => paragraph.lines.length > 0);
  }
  async function askSingle(options, send, mayRetry) {
    const first = await send(options);
    if (options.sourceLang || !ocrOnly(first)) return first;
    const language = first.contentLanguage.trim();
    if (!/^(?:[a-z]{2}|fil)(?:-[a-z0-9]+)*$/i.test(language)) return first;
    const base = (tag) => tag.toLowerCase().split("-")[0];
    if (base(language) === base(options.targetLang) || mayRetry && !mayRetry()) return first;
    try {
      const second = await send({ ...options, sourceLang: language, ocrLang: options.ocrLang || language });
      return second.blocks.length ? second : first;
    } catch {
      return first;
    }
  }
  const FACE_SIZE = 64;
  function faceOf(rgba, side, width, height, size = FACE_SIZE) {
    if (side % size !== 0 || rgba.length < side * side * 4 || !(width > 0) || !(height > 0)) return null;
    const block2 = side / size;
    const sums = new Float64Array(size * size);
    for (let y = 0; y < side; y += 1) {
      const row2 = Math.floor(y / block2) * size;
      for (let x = 0; x < side; x += 1) {
        const i = (y * side + x) * 4;
        sums[row2 + Math.floor(x / block2)] += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      }
    }
    const gray = new Uint8Array(size * size);
    const area = block2 * block2;
    for (let i = 0; i < gray.length; i += 1) gray[i] = Math.round(sums[i] / area);
    return { gray, coarse: coarseHash(gray, size), aspect: width / height };
  }
  function coarseHash(gray, size) {
    const cell = size / 8;
    const means = [];
    for (let by = 0; by < 8; by += 1) {
      for (let bx = 0; bx < 8; bx += 1) {
        let sum = 0;
        for (let y = 0; y < cell; y += 1) {
          for (let x = 0; x < cell; x += 1) sum += gray[(by * cell + y) * size + bx * cell + x];
        }
        means.push(sum);
      }
    }
    const mean = means.reduce((a, b) => a + b, 0) / means.length;
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < 64; i += 1) {
      if (means[i] <= mean) continue;
      if (i < 32) lo |= 1 << i;
      else hi |= 1 << i - 32;
    }
    return [lo >>> 0, hi >>> 0];
  }
  const bits = (n) => {
    let v = n >>> 0;
    let count = 0;
    while (v) {
      v &= v - 1;
      count += 1;
    }
    return count;
  };
  const coarseDistance = (a, b) => bits(a[0] ^ b[0]) + bits(a[1] ^ b[1]);
  const ASPECT_TOLERANCE = 0.02;
  const COARSE_MAX = 10;
  const CELL_DIFFERENCE = 24;
  const CELLS_MAX = 0.01;
  const MEAN_MAX = 5;
  function similarAspect(a, b) {
    return Math.abs(a - b) <= ASPECT_TOLERANCE * Math.max(a, b);
  }
  function candidate(a, b) {
    return similarAspect(a.aspect, b.aspect) && coarseDistance(a.coarse, b.coarse) <= COARSE_MAX;
  }
  function difference(a, b) {
    if (a.length !== b.length || !a.length) return { cells: 1, mean: 255 };
    let off2 = 0;
    let total2 = 0;
    for (let i = 0; i < a.length; i += 1) {
      const d = Math.abs(a[i] - b[i]);
      total2 += d;
      if (d > CELL_DIFFERENCE) off2 += 1;
    }
    return { cells: off2 / a.length, mean: total2 / a.length };
  }
  function sameFrame(a, b) {
    if (!candidate(a, b)) return false;
    const { cells, mean } = difference(a.gray, b.gray);
    return cells <= CELLS_MAX && mean <= MEAN_MAX;
  }
  const REUSE_DOWN_TO = 0.5;
  const reusable = (storedSize, wantedSize) => storedSize >= REUSE_DOWN_TO * wantedSize;
  const MARK_SHORT = 12;
  const MARK_LONG_MAX = MARK_SHORT * 16;
  const MARK_MIN_PX = 10;
  const MARK_AGREE = 0.94;
  const MARK_LINES = 24;
  function markShape(pixelW, pixelH) {
    const along = (long, short) => Math.max(MARK_SHORT, Math.min(MARK_LONG_MAX, Math.round(MARK_SHORT * long / Math.max(short, 1e-9))));
    return pixelW >= pixelH ? { w: along(pixelW, pixelH), h: MARK_SHORT } : { w: MARK_SHORT, h: along(pixelH, pixelW) };
  }
  function markBoxes(paragraphs) {
    const boxes = [];
    for (const paragraph of paragraphs) {
      for (const line2 of paragraph.lines) {
        const g = line2.geometry;
        if (!g || !(g.w > 0) || !(g.h > 0)) continue;
        const x = Math.max(0, g.cx - g.w / 2);
        const y = Math.max(0, g.cy - g.h / 2);
        const w = Math.min(1, g.cx + g.w / 2) - x;
        const h = Math.min(1, g.cy + g.h / 2) - y;
        if (w > 0 && h > 0) boxes.push({ x, y, w, h });
      }
    }
    return boxes.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, MARK_LINES);
  }
  function correlation(a, b) {
    if (a.length !== b.length || !a.length) return -1;
    let ma = 0;
    let mb = 0;
    for (let i = 0; i < a.length; i += 1) {
      ma += a[i];
      mb += b[i];
    }
    ma /= a.length;
    mb /= b.length;
    let num2 = 0;
    let da = 0;
    let db = 0;
    for (let i = 0; i < a.length; i += 1) {
      const x = a[i] - ma;
      const y = b[i] - mb;
      num2 += x * y;
      da += x * x;
      db += y * y;
    }
    const flat = 16 * a.length;
    if (da < flat && db < flat) return Number.NaN;
    if (da < flat || db < flat) return 0;
    return num2 / Math.sqrt(da * db);
  }
  function linesAgree(stored2, current, smaller) {
    let compared = 0;
    for (const [i, mark] of stored2.entries()) {
      const strip = current[i];
      if (!strip) return false;
      const short = Math.min(mark.box.w * smaller.width, mark.box.h * smaller.height);
      if (short < MARK_MIN_PX) continue;
      const r = correlation(mark.gray, strip);
      if (Number.isNaN(r)) continue;
      if (r < MARK_AGREE) return false;
      compared += 1;
    }
    return compared > 0;
  }
  function targetSize(width, height, { maxArea, maxSide }) {
    if (width * height <= maxArea || width <= maxSide && height <= maxSide) {
      return { width, height };
    }
    const scale = Math.min(maxSide / width, maxSide / height);
    return {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale))
    };
  }
  function sourceSize(source) {
    if (source instanceof HTMLImageElement) {
      return { width: source.naturalWidth, height: source.naturalHeight };
    }
    if (source instanceof HTMLVideoElement) {
      return { width: source.videoWidth, height: source.videoHeight };
    }
    return { width: source.width, height: source.height };
  }
  function ownPixels(target) {
    if (target.kind === "canvas") return target.element;
    if (target.kind === "video") {
      const video = target.element;
      return video.videoWidth && video.videoHeight ? video : null;
    }
    if (target.kind === "img") {
      const img = target.element;
      return img.naturalWidth && img.naturalHeight ? img : null;
    }
    return null;
  }
  const FINGERPRINT_SIZE = 128;
  function identify(source, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = FINGERPRINT_SIZE;
    canvas.height = FINGERPRINT_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { hash: "", face: null };
    try {
      ctx.drawImage(source, 0, 0, FINGERPRINT_SIZE, FINGERPRINT_SIZE);
      const { data } = ctx.getImageData(0, 0, FINGERPRINT_SIZE, FINGERPRINT_SIZE);
      let a = 2166136261;
      let b = 16777619;
      for (let i = 0; i < data.length; i += 1) {
        a = Math.imul(a ^ data[i], 16777619);
        b = Math.imul(b + data[i] + i, 2246822507);
      }
      const lane = (n) => (n >>> 0).toString(36);
      return {
        hash: `${lane(a)}.${lane(b)}.${width}x${height}`,
        face: faceOf(data, FINGERPRINT_SIZE, width, height)
      };
    } catch {
      return { hash: "", face: null };
    }
  }
  function markStrips(source, width, height, boxes) {
    const strips = [];
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return strips;
    try {
      for (const box of boxes) {
        const pw = box.w * width;
        const ph = box.h * height;
        const shape = markShape(pw, ph);
        canvas.width = shape.w;
        canvas.height = shape.h;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source, box.x * width, box.y * height, pw, ph, 0, 0, shape.w, shape.h);
        const { data } = ctx.getImageData(0, 0, shape.w, shape.h);
        const gray = new Uint8Array(shape.w * shape.h);
        for (let i = 0; i < gray.length; i += 1) {
          gray[i] = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
        }
        strips.push(gray);
      }
    } catch {
      return [];
    }
    return strips;
  }
  async function encodeForUpload(source, settings, release2 = () => {
  }) {
    const natural = sourceSize(source);
    const { width, height } = targetSize(natural.width, natural.height, settings);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2d canvas context");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    const jpeg = await new Promise((resolve2, reject) => {
      try {
        canvas.toBlob(resolve2, "image/jpeg", settings.jpegQuality);
      } catch (e) {
        reject(e);
      }
    });
    if (!jpeg) throw new Error("Canvas is tainted");
    return {
      imageBytes: new Uint8Array(await jpeg.arrayBuffer()),
      width,
      height,
      source,
      sourceWidth: natural.width,
      sourceHeight: natural.height,
      release: release2
    };
  }
  async function encodeRegion(image, box, settings) {
    const W = image.sourceWidth;
    const H = image.sourceHeight;
    const sx = Math.max(0, Math.floor((box.cx - box.w / 2) * W));
    const sy = Math.max(0, Math.floor((box.cy - box.h / 2) * H));
    const sw = Math.max(1, Math.min(W - sx, Math.ceil(box.w * W)));
    const sh = Math.max(1, Math.min(H - sy, Math.ceil(box.h * H)));
    return encodeRect(image.source, { x: sx, y: sy, width: sw, height: sh }, settings);
  }
  async function encodeRect(source, rect2, settings) {
    const { width, height } = targetSize(rect2.width, rect2.height, settings);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2d canvas context");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, rect2.x, rect2.y, rect2.width, rect2.height, 0, 0, width, height);
    const jpeg = await new Promise((resolve2, reject) => {
      try {
        canvas.toBlob(resolve2, "image/jpeg", settings.jpegQuality);
      } catch (e) {
        reject(e);
      }
    });
    if (!jpeg) throw new Error("Canvas is tainted");
    return { bytes: new Uint8Array(await jpeg.arrayBuffer()), width, height };
  }
  async function decoded$1(image) {
    if (typeof image.decode !== "function") return;
    await Promise.race([image.decode().catch(() => {
    }), new Promise((resolve2) => setTimeout(resolve2, 2e3))]);
  }
  function isTainted(error) {
    const e = error;
    return e?.name === "SecurityError" || /taint|insecure|cross-origin/i.test(e?.message ?? "");
  }
  async function sourceFromBytes(url) {
    const blob = await fetchImageBlob(url);
    try {
      const bitmap = await createImageBitmap(blob);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch (error) {
      const image = await imageFromBlob(blob).catch(() => null);
      if (!image) throw error;
      return {
        source: image.element,
        width: image.element.naturalWidth,
        height: image.element.naturalHeight,
        release: image.release
      };
    }
  }
  async function imageFromBlob(blob) {
    const address = URL.createObjectURL(blob);
    const element = new Image();
    element.src = address;
    try {
      await element.decode();
    } catch (error) {
      URL.revokeObjectURL(address);
      throw error;
    }
    if (!element.naturalWidth || !element.naturalHeight) {
      URL.revokeObjectURL(address);
      throw new Error("The image has no size of its own");
    }
    return { element, release: () => URL.revokeObjectURL(address) };
  }
  function loadWithCors(url) {
    return new Promise((resolve2, reject) => {
      const probe2 = new Image();
      probe2.crossOrigin = "anonymous";
      probe2.decoding = "sync";
      probe2.onload = () => resolve2(probe2);
      probe2.onerror = () => reject(new Error("CORS load failed"));
      probe2.src = url;
    });
  }
  function readable(candidate2) {
    try {
      const probe2 = document.createElement("canvas");
      probe2.width = 1;
      probe2.height = 1;
      const ctx = probe2.getContext("2d");
      if (!ctx) return false;
      ctx.drawImage(candidate2, 0, 0, 1, 1);
      ctx.getImageData(0, 0, 1, 1);
      return true;
    } catch {
      return false;
    }
  }
  async function peekSource(target, options) {
    const own = ownPixels(target);
    if (own instanceof HTMLImageElement) await decoded$1(own);
    if (own && readable(own)) return { source: own, ...sourceSize(own) };
    if (!options.network || !target.url) return null;
    try {
      const cors = await loadWithCors(target.url);
      return readable(cors) ? { source: cors, ...sourceSize(cors) } : null;
    } catch {
      return null;
    }
  }
  async function acquireSource(target, options = {}) {
    if (options.bytes && target.url) return sourceFromBytes(target.url);
    const own = ownPixels(target);
    if (own instanceof HTMLImageElement) await decoded$1(own);
    if (own && readable(own)) {
      const size = sourceSize(own);
      return { source: own, ...size, release: () => {
      } };
    }
    const url = target.url;
    if (!url) {
      throw new Error(
        own ? "This element is drawn from another origin and cannot be read" : "There is nothing to read from this element"
      );
    }
    try {
      const cors = await loadWithCors(url);
      if (readable(cors)) {
        const size = sourceSize(cors);
        return { source: cors, ...size, release: () => {
        } };
      }
    } catch {
    }
    return sourceFromBytes(url);
  }
  const TILE_BELOW = 0.7;
  const TILE_ASPECT = 1.5;
  const TILE_MAX_ASPECT = 4;
  const TILE_OVERLAP = 0.25;
  const MAX_TILES = 12;
  function planTiles(width, height, budget) {
    if (budget.tileLongImages === "off") return null;
    if (!(width > 0 && height > 0)) return null;
    const { maxArea, maxSide } = budget;
    const long = Math.max(width, height);
    const short = Math.min(width, height);
    if (width * height <= maxArea || long <= maxSide) return null;
    const single = maxSide / long;
    const byArea = Math.min(1, Math.sqrt(maxArea / (width * height)));
    if (single >= TILE_BELOW * byArea) return null;
    const unscaled = Math.min(maxSide, Math.floor(maxArea / short));
    let length2 = Math.round(
      Math.min(short * TILE_MAX_ASPECT, Math.max(short * TILE_ASPECT, unscaled))
    );
    if (length2 >= long) return null;
    let count = Math.ceil((long - length2 * TILE_OVERLAP) / (length2 * (1 - TILE_OVERLAP)));
    if (count > MAX_TILES) {
      count = MAX_TILES;
      length2 = Math.ceil(long / (count - (count - 1) * TILE_OVERLAP));
    }
    if (count < 2) return null;
    const starts = Array.from(
      { length: count },
      (_, i) => Math.round(i * (long - length2) / (count - 1))
    );
    const vertical = height >= width;
    const tiles = starts.map((start2, i) => {
      const previous = starts[i - 1];
      const next = starts[i + 1];
      const bandStart = previous === void 0 ? 0 : (start2 + previous + length2) / 2;
      const bandEnd = next === void 0 ? long : (next + start2 + length2) / 2;
      return vertical ? { x: 0, y: start2, width, height: length2, bandStart, bandEnd } : { x: start2, y: 0, width: length2, height, bandStart, bandEnd };
    });
    return { width, height, vertical, tiles };
  }
  function tilingTag(width, height, budget) {
    return planTiles(width, height, budget) ? ".tiled" : "";
  }
  function toPicture(box, tile, plan) {
    return {
      cx: (tile.x + box.cx * tile.width) / plan.width,
      cy: (tile.y + box.cy * tile.height) / plan.height,
      w: box.w * tile.width / plan.width,
      h: box.h * tile.height / plan.height,
      angle: box.angle
    };
  }
  const move = (box, tile, plan) => box ? toPicture(box, tile, plan) : null;
  function resultToPicture(result, tile, plan) {
    return {
      contentLanguage: result.contentLanguage,
      ocr: result.ocr.map((paragraph) => ({
        ...paragraph,
        geometry: move(paragraph.geometry, tile, plan),
        lines: paragraph.lines.map((line2) => ({
          ...line2,
          geometry: move(line2.geometry, tile, plan),
          words: line2.words.map((word) => ({ ...word, geometry: move(word.geometry, tile, plan) }))
        }))
      })),
      blocks: result.blocks.map((block2) => ({
        ...block2,
        geometry: move(block2.geometry, tile, plan),
        lines: block2.lines.map((line2) => ({ ...line2, geometry: move(line2.geometry, tile, plan) }))
      }))
    };
  }
  const DEG$2 = Math.PI / 180;
  function extentOf(box, plan) {
    const w = box.w * plan.width;
    const h = box.h * plan.height;
    const cos = Math.abs(Math.cos(box.angle * DEG$2));
    const sin = Math.abs(Math.sin(box.angle * DEG$2));
    const halfX = (w * cos + h * sin) / 2;
    const halfY = (w * sin + h * cos) / 2;
    const x = box.cx * plan.width;
    const y = box.cy * plan.height;
    return plan.vertical ? { a0: y - halfY, a1: y + halfY, c0: x - halfX, c1: x + halfX } : { a0: x - halfX, a1: x + halfX, c0: y - halfY, c1: y + halfY };
  }
  function union(extents) {
    const first = extents[0];
    if (!first) return null;
    const all2 = { ...first };
    for (const e of extents) {
      all2.a0 = Math.min(all2.a0, e.a0);
      all2.a1 = Math.max(all2.a1, e.a1);
      all2.c0 = Math.min(all2.c0, e.c0);
      all2.c1 = Math.max(all2.c1, e.c1);
    }
    return all2;
  }
  function paragraphExtent(para, plan) {
    const boxes = [para.geometry, ...para.lines.map((line2) => line2.geometry)];
    return union(boxes.flatMap((box) => box ? [extentOf(box, plan)] : []));
  }
  function edgeMargin(para, plan) {
    const thick = para.lines.flatMap(
      (line2) => line2.geometry ? [Math.min(line2.geometry.w * plan.width, line2.geometry.h * plan.height)] : []
    ).sort((a, b) => a - b);
    const median2 = thick[Math.floor(thick.length / 2)] ?? 0;
    return Math.max(4, median2 * 1.5);
  }
  const length = (from, to) => Math.max(0, to - from);
  function relation(a, b) {
    if (!a.extent || !b.extent) return null;
    const along = length(Math.max(a.extent.a0, b.extent.a0), Math.min(a.extent.a1, b.extent.a1));
    const across = length(Math.max(a.extent.c0, b.extent.c0), Math.min(a.extent.c1, b.extent.c1));
    if (along <= 0 || across <= 0) return null;
    if (along * across >= 0.5 * Math.min(a.area, b.area)) return "same";
    const [first, second] = a.tile < b.tile ? [a, b] : [b, a];
    const facing = first.cutEnd && second.cutStart;
    const narrower = Math.min(a.extent.c1 - a.extent.c0, b.extent.c1 - b.extent.c0);
    return facing && across >= 0.5 * narrower ? "pieces" : null;
  }
  function dedupe(perTile, plan, trim) {
    const candidates = [];
    perTile.forEach((items, t2) => {
      const tile = plan.tiles[t2];
      if (!tile) return;
      const start2 = plan.vertical ? tile.y : tile.x;
      const end = start2 + (plan.vertical ? tile.height : tile.width);
      items.forEach((item, index) => {
        const extent = paragraphExtent(item, plan);
        const margin = edgeMargin(item, plan);
        const cutStart = Boolean(extent) && t2 > 0 && extent.a0 - start2 <= margin;
        const cutEnd = Boolean(extent) && t2 < plan.tiles.length - 1 && end - extent.a1 <= margin;
        const centre = extent ? (extent.a0 + extent.a1) / 2 : 0;
        const owned = !extent || centre >= tile.bandStart && centre < tile.bandEnd;
        candidates.push({
          item,
          tile: t2,
          index,
          extent,
          cutStart,
          cutEnd,
          rank: cutStart || cutEnd ? 1 : owned ? 3 : 2,
          area: extent ? (extent.a1 - extent.a0) * (extent.c1 - extent.c0) : 0
        });
      });
    });
    const order = [...candidates].sort(
      (a, b) => b.rank - a.rank || b.area - a.area || a.tile - b.tile || a.index - b.index
    );
    const kept = [];
    for (const candidate2 of order) {
      let current = candidate2;
      for (const other of kept) {
        if (!current) break;
        if (other.tile === current.tile) continue;
        const how = relation(current, other);
        if (!how) continue;
        const bothCut = current.rank === 1 && other.rank === 1;
        if (how === "same" && !bothCut) {
          current = null;
          break;
        }
        const covered = other.extent;
        const keep = [];
        current.item.lines.forEach((line2, i) => {
          if (!line2.geometry) return;
          const e = extentOf(line2.geometry, plan);
          const centre = (e.a0 + e.a1) / 2;
          if (centre < covered.a0 || centre > covered.a1) keep.push(i);
        });
        const trimmed = keep.length ? trim(current.item, keep) : null;
        if (!trimmed) {
          current = null;
          break;
        }
        const extent = paragraphExtent(trimmed, plan);
        current = {
          ...current,
          item: trimmed,
          extent,
          area: extent ? (extent.a1 - extent.a0) * (extent.c1 - extent.c0) : 0
        };
      }
      if (current) kept.push(current);
    }
    return kept.sort((a, b) => a.tile - b.tile || a.index - b.index).map((c) => c.item);
  }
  function boxAround(item, lines, plan) {
    const old = item.geometry;
    if (!old || Math.abs(old.angle) > 1) return old;
    const all2 = union(lines.flatMap((line2) => line2.geometry ? [extentOf(line2.geometry, plan)] : []));
    if (!all2) return old;
    const [x0, x1, y0, y1] = plan.vertical ? [all2.c0, all2.c1, all2.a0, all2.a1] : [all2.a0, all2.a1, all2.c0, all2.c1];
    return {
      cx: (x0 + x1) / 2 / plan.width,
      cy: (y0 + y1) / 2 / plan.height,
      w: (x1 - x0) / plan.width,
      h: (y1 - y0) / plan.height,
      angle: 0
    };
  }
  function trimOcr(paragraph, keep, plan) {
    const lines = keep.flatMap((i) => paragraph.lines[i] ?? []);
    return { ...paragraph, lines, geometry: boxAround(paragraph, lines, plan) };
  }
  function trimBlock(block2, keep, plan) {
    const lines = keep.flatMap((i) => block2.lines[i] ?? []);
    const ranges = lines.flatMap((line2) => line2.words);
    if (!ranges.length) return null;
    const from = Math.min(...ranges.map(([start2]) => start2));
    const to = Math.max(...ranges.map(([, end]) => end));
    return {
      ...block2,
      translation: block2.translation.slice(from, to),
      geometry: boxAround(block2, lines, plan),
      lines: lines.map((line2) => ({
        ...line2,
        words: line2.words.map(([start2, end]) => [start2 - from, end - from])
      }))
    };
  }
  function mergeTiles(plan, results) {
    const moved = results.map((result, i) => {
      const tile = plan.tiles[i];
      return tile ? resultToPicture(result, tile, plan) : { contentLanguage: "", ocr: [], blocks: [] };
    });
    return {
      contentLanguage: moved.find((result) => result.contentLanguage)?.contentLanguage ?? "",
      ocr: dedupe(
        moved.map((result) => result.ocr),
        plan,
        (paragraph, keep) => trimOcr(paragraph, keep, plan)
      ),
      blocks: dedupe(
        moved.map((result) => result.blocks),
        plan,
        (block2, keep) => trimBlock(block2, keep, plan)
      )
    };
  }
  const TILE_PARALLEL = 2;
  function looksTransient(error) {
    if (error?.name === "TimeoutError") return false;
    const status = /\bHTTP (\d{3})\b/.exec(String(error?.message ?? ""))?.[1];
    if (!status) return true;
    return status === "408" || status === "429" || !status.startsWith("4");
  }
  async function askLens(source, options, mayRetry) {
    const { width, height } = sourceSize(source);
    const plan = planTiles(width, height, options);
    if (!plan) {
      const image = await encodeForUpload(source, options);
      return askSingle(options, (request2) => callLens(image, request2), mayRetry);
    }
    const total2 = plan.tiles.length;
    const results = new Array(total2);
    const ask = async (index) => {
      const tile = plan.tiles[index];
      if (!tile) return;
      const once = async () => {
        const encoded = await encodeRect(source, tile, options);
        return callLens(
          { imageBytes: encoded.bytes, width: encoded.width, height: encoded.height },
          options
        );
      };
      try {
        try {
          results[index] = await once();
        } catch (error) {
          if (!looksTransient(error)) throw error;
          results[index] = await once();
        }
      } catch (error) {
        throw new Error(`part ${index + 1} of ${total2} of a long picture: ${error.message}`);
      }
    };
    await ask(0);
    let next = 1;
    let failure = null;
    const worker = async () => {
      while (!failure && next < total2) {
        const index = next;
        next += 1;
        try {
          await ask(index);
        } catch (error) {
          failure ??= error;
        }
      }
    };
    await Promise.all(Array.from({ length: TILE_PARALLEL }, worker));
    if (failure) throw failure;
    return mergeTiles(plan, results);
  }
  const TUNING = {
    side: 1024,
    cell: 8,
    edge: 40,
    edgesX: 6,
    edgesY: 3,
    range: 70,
    cells: 16
  };
  function looksLikeText(gray, width, height, tuning = TUNING) {
    const { cell: CELL, edge: EDGE, edgesX: MIN_EDGES_X, edgesY: MIN_EDGES_Y, range: MIN_RANGE } = tuning;
    const cols = Math.floor(width / CELL);
    const rows = Math.floor(height / CELL);
    if (cols < 2 || rows < 1) return false;
    const lettered = new Uint8Array(cols * rows);
    for (let cy = 0; cy < rows; cy += 1) {
      for (let cx2 = 0; cx2 < cols; cx2 += 1) {
        let ex = 0;
        let ey = 0;
        let lo = 255;
        let hi = 0;
        for (let y = cy * CELL; y < (cy + 1) * CELL; y += 1) {
          for (let x = cx2 * CELL; x < (cx2 + 1) * CELL; x += 1) {
            const v = gray[y * width + x];
            if (v < lo) lo = v;
            if (v > hi) hi = v;
            if (x + 1 < width && Math.abs(v - gray[y * width + x + 1]) > EDGE) ex += 1;
            if (y + 1 < height && Math.abs(v - gray[(y + 1) * width + x]) > EDGE) ey += 1;
          }
        }
        if (hi - lo >= MIN_RANGE && ex >= MIN_EDGES_X && ey >= MIN_EDGES_Y) lettered[cy * cols + cx2] = 1;
      }
    }
    let joined = 0;
    for (let cy = 0; cy < rows; cy += 1) {
      for (let cx2 = 0; cx2 < cols; cx2 += 1) {
        if (!lettered[cy * cols + cx2]) continue;
        const beside = cx2 > 0 && lettered[cy * cols + cx2 - 1] || cx2 + 1 < cols && lettered[cy * cols + cx2 + 1] || cy > 0 && lettered[(cy - 1) * cols + cx2] || cy + 1 < rows && lettered[(cy + 1) * cols + cx2];
        if (beside) joined += 1;
      }
    }
    return joined >= tuning.cells;
  }
  const STRIP = 2;
  const MAX_PIECES = 12;
  function textPieces(width, height) {
    const long = Math.max(width, height);
    const short = Math.min(width, height);
    if (!(short > 0) || long / short <= STRIP) return [{ x: 0, y: 0, width, height }];
    const count = Math.min(MAX_PIECES, Math.ceil(long / (short * 1.5)));
    return Array.from({ length: count }, (_, i) => {
      const from = Math.round(long * i / count);
      const size = Math.round(long * (i + 1) / count) - from;
      return width > height ? { x: from, y: 0, width: size, height } : { x: 0, y: from, width, height: size };
    });
  }
  let native;
  function nativeDetector$1() {
    if (native !== void 0) return native;
    native = null;
    try {
      const Ctor = globalThis.TextDetector;
      if (typeof Ctor === "function") native = new Ctor();
    } catch {
    }
    return native;
  }
  async function mayHaveText(source, width, height, tuning = TUNING) {
    const detector2 = tuning === TUNING ? nativeDetector$1() : null;
    if (detector2) {
      try {
        return (await detector2.detect(source)).length > 0;
      } catch {
        native = null;
      }
    }
    return textPieces(width, height).some((piece) => pieceMayHaveText(source, piece, tuning));
  }
  function pieceMayHaveText(source, piece, tuning) {
    const scale = Math.min(1, tuning.side / Math.max(piece.width, piece.height));
    const w = Math.max(1, Math.round(piece.width * scale));
    const h = Math.max(1, Math.round(piece.height * scale));
    try {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, piece.x, piece.y, piece.width, piece.height, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      const gray = new Uint8Array(w * h);
      for (let i = 0; i < gray.length; i += 1) {
        gray[i] = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
      }
      return looksLikeText(gray, w, h, tuning);
    } catch {
      return true;
    }
  }
  function getDefaultExportFromCjs(x) {
    return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, "default") ? x["default"] : x;
  }
  var jsQR$2 = { exports: {} };
  var jsQR$1 = jsQR$2.exports;
  var hasRequiredJsQR;
  function requireJsQR() {
    if (hasRequiredJsQR) return jsQR$2.exports;
    hasRequiredJsQR = 1;
    (function(module, exports) {
      (function webpackUniversalModuleDefinition(root, factory) {
        module.exports = factory();
      })(typeof self !== "undefined" ? self : jsQR$1, function() {
        return (
          /******/
          (function(modules) {
            var installedModules = {};
            function __webpack_require__(moduleId) {
              if (installedModules[moduleId]) {
                return installedModules[moduleId].exports;
              }
              var module2 = installedModules[moduleId] = {
                /******/
                i: moduleId,
                /******/
                l: false,
                /******/
                exports: {}
                /******/
              };
              modules[moduleId].call(module2.exports, module2, module2.exports, __webpack_require__);
              module2.l = true;
              return module2.exports;
            }
            __webpack_require__.m = modules;
            __webpack_require__.c = installedModules;
            __webpack_require__.d = function(exports2, name, getter) {
              if (!__webpack_require__.o(exports2, name)) {
                Object.defineProperty(exports2, name, {
                  /******/
                  configurable: false,
                  /******/
                  enumerable: true,
                  /******/
                  get: getter
                  /******/
                });
              }
            };
            __webpack_require__.n = function(module2) {
              var getter = module2 && module2.__esModule ? (
                /******/
                function getDefault() {
                  return module2["default"];
                }
              ) : (
                /******/
                function getModuleExports() {
                  return module2;
                }
              );
              __webpack_require__.d(getter, "a", getter);
              return getter;
            };
            __webpack_require__.o = function(object, property) {
              return Object.prototype.hasOwnProperty.call(object, property);
            };
            __webpack_require__.p = "";
            return __webpack_require__(__webpack_require__.s = 3);
          })([
            /* 0 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix = (
                /** @class */
                (function() {
                  function BitMatrix2(data, width) {
                    this.width = width;
                    this.height = data.length / width;
                    this.data = data;
                  }
                  BitMatrix2.createEmpty = function(width, height) {
                    return new BitMatrix2(new Uint8ClampedArray(width * height), width);
                  };
                  BitMatrix2.prototype.get = function(x, y) {
                    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
                      return false;
                    }
                    return !!this.data[y * this.width + x];
                  };
                  BitMatrix2.prototype.set = function(x, y, v) {
                    this.data[y * this.width + x] = v ? 1 : 0;
                  };
                  BitMatrix2.prototype.setRegion = function(left, top2, width, height, v) {
                    for (var y = top2; y < top2 + height; y++) {
                      for (var x = left; x < left + width; x++) {
                        this.set(x, y, !!v);
                      }
                    }
                  };
                  return BitMatrix2;
                })()
              );
              exports2.BitMatrix = BitMatrix;
            }),
            /* 1 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var GenericGFPoly_1 = __webpack_require__(2);
              function addOrSubtractGF(a, b) {
                return a ^ b;
              }
              exports2.addOrSubtractGF = addOrSubtractGF;
              var GenericGF = (
                /** @class */
                (function() {
                  function GenericGF2(primitive, size, genBase) {
                    this.primitive = primitive;
                    this.size = size;
                    this.generatorBase = genBase;
                    this.expTable = new Array(this.size);
                    this.logTable = new Array(this.size);
                    var x = 1;
                    for (var i = 0; i < this.size; i++) {
                      this.expTable[i] = x;
                      x = x * 2;
                      if (x >= this.size) {
                        x = (x ^ this.primitive) & this.size - 1;
                      }
                    }
                    for (var i = 0; i < this.size - 1; i++) {
                      this.logTable[this.expTable[i]] = i;
                    }
                    this.zero = new GenericGFPoly_1.default(this, Uint8ClampedArray.from([0]));
                    this.one = new GenericGFPoly_1.default(this, Uint8ClampedArray.from([1]));
                  }
                  GenericGF2.prototype.multiply = function(a, b) {
                    if (a === 0 || b === 0) {
                      return 0;
                    }
                    return this.expTable[(this.logTable[a] + this.logTable[b]) % (this.size - 1)];
                  };
                  GenericGF2.prototype.inverse = function(a) {
                    if (a === 0) {
                      throw new Error("Can't invert 0");
                    }
                    return this.expTable[this.size - this.logTable[a] - 1];
                  };
                  GenericGF2.prototype.buildMonomial = function(degree, coefficient) {
                    if (degree < 0) {
                      throw new Error("Invalid monomial degree less than 0");
                    }
                    if (coefficient === 0) {
                      return this.zero;
                    }
                    var coefficients = new Uint8ClampedArray(degree + 1);
                    coefficients[0] = coefficient;
                    return new GenericGFPoly_1.default(this, coefficients);
                  };
                  GenericGF2.prototype.log = function(a) {
                    if (a === 0) {
                      throw new Error("Can't take log(0)");
                    }
                    return this.logTable[a];
                  };
                  GenericGF2.prototype.exp = function(a) {
                    return this.expTable[a];
                  };
                  return GenericGF2;
                })()
              );
              exports2.default = GenericGF;
            }),
            /* 2 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var GenericGF_1 = __webpack_require__(1);
              var GenericGFPoly = (
                /** @class */
                (function() {
                  function GenericGFPoly2(field, coefficients) {
                    if (coefficients.length === 0) {
                      throw new Error("No coefficients.");
                    }
                    this.field = field;
                    var coefficientsLength = coefficients.length;
                    if (coefficientsLength > 1 && coefficients[0] === 0) {
                      var firstNonZero = 1;
                      while (firstNonZero < coefficientsLength && coefficients[firstNonZero] === 0) {
                        firstNonZero++;
                      }
                      if (firstNonZero === coefficientsLength) {
                        this.coefficients = field.zero.coefficients;
                      } else {
                        this.coefficients = new Uint8ClampedArray(coefficientsLength - firstNonZero);
                        for (var i = 0; i < this.coefficients.length; i++) {
                          this.coefficients[i] = coefficients[firstNonZero + i];
                        }
                      }
                    } else {
                      this.coefficients = coefficients;
                    }
                  }
                  GenericGFPoly2.prototype.degree = function() {
                    return this.coefficients.length - 1;
                  };
                  GenericGFPoly2.prototype.isZero = function() {
                    return this.coefficients[0] === 0;
                  };
                  GenericGFPoly2.prototype.getCoefficient = function(degree) {
                    return this.coefficients[this.coefficients.length - 1 - degree];
                  };
                  GenericGFPoly2.prototype.addOrSubtract = function(other) {
                    var _a;
                    if (this.isZero()) {
                      return other;
                    }
                    if (other.isZero()) {
                      return this;
                    }
                    var smallerCoefficients = this.coefficients;
                    var largerCoefficients = other.coefficients;
                    if (smallerCoefficients.length > largerCoefficients.length) {
                      _a = [largerCoefficients, smallerCoefficients], smallerCoefficients = _a[0], largerCoefficients = _a[1];
                    }
                    var sumDiff = new Uint8ClampedArray(largerCoefficients.length);
                    var lengthDiff = largerCoefficients.length - smallerCoefficients.length;
                    for (var i = 0; i < lengthDiff; i++) {
                      sumDiff[i] = largerCoefficients[i];
                    }
                    for (var i = lengthDiff; i < largerCoefficients.length; i++) {
                      sumDiff[i] = GenericGF_1.addOrSubtractGF(smallerCoefficients[i - lengthDiff], largerCoefficients[i]);
                    }
                    return new GenericGFPoly2(this.field, sumDiff);
                  };
                  GenericGFPoly2.prototype.multiply = function(scalar) {
                    if (scalar === 0) {
                      return this.field.zero;
                    }
                    if (scalar === 1) {
                      return this;
                    }
                    var size = this.coefficients.length;
                    var product = new Uint8ClampedArray(size);
                    for (var i = 0; i < size; i++) {
                      product[i] = this.field.multiply(this.coefficients[i], scalar);
                    }
                    return new GenericGFPoly2(this.field, product);
                  };
                  GenericGFPoly2.prototype.multiplyPoly = function(other) {
                    if (this.isZero() || other.isZero()) {
                      return this.field.zero;
                    }
                    var aCoefficients = this.coefficients;
                    var aLength = aCoefficients.length;
                    var bCoefficients = other.coefficients;
                    var bLength = bCoefficients.length;
                    var product = new Uint8ClampedArray(aLength + bLength - 1);
                    for (var i = 0; i < aLength; i++) {
                      var aCoeff = aCoefficients[i];
                      for (var j = 0; j < bLength; j++) {
                        product[i + j] = GenericGF_1.addOrSubtractGF(product[i + j], this.field.multiply(aCoeff, bCoefficients[j]));
                      }
                    }
                    return new GenericGFPoly2(this.field, product);
                  };
                  GenericGFPoly2.prototype.multiplyByMonomial = function(degree, coefficient) {
                    if (degree < 0) {
                      throw new Error("Invalid degree less than 0");
                    }
                    if (coefficient === 0) {
                      return this.field.zero;
                    }
                    var size = this.coefficients.length;
                    var product = new Uint8ClampedArray(size + degree);
                    for (var i = 0; i < size; i++) {
                      product[i] = this.field.multiply(this.coefficients[i], coefficient);
                    }
                    return new GenericGFPoly2(this.field, product);
                  };
                  GenericGFPoly2.prototype.evaluateAt = function(a) {
                    var result = 0;
                    if (a === 0) {
                      return this.getCoefficient(0);
                    }
                    var size = this.coefficients.length;
                    if (a === 1) {
                      this.coefficients.forEach(function(coefficient) {
                        result = GenericGF_1.addOrSubtractGF(result, coefficient);
                      });
                      return result;
                    }
                    result = this.coefficients[0];
                    for (var i = 1; i < size; i++) {
                      result = GenericGF_1.addOrSubtractGF(this.field.multiply(a, result), this.coefficients[i]);
                    }
                    return result;
                  };
                  return GenericGFPoly2;
                })()
              );
              exports2.default = GenericGFPoly;
            }),
            /* 3 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var binarizer_1 = __webpack_require__(4);
              var decoder_1 = __webpack_require__(5);
              var extractor_1 = __webpack_require__(11);
              var locator_1 = __webpack_require__(12);
              function scan(matrix) {
                var locations = locator_1.locate(matrix);
                if (!locations) {
                  return null;
                }
                for (var _i = 0, locations_1 = locations; _i < locations_1.length; _i++) {
                  var location_1 = locations_1[_i];
                  var extracted = extractor_1.extract(matrix, location_1);
                  var decoded2 = decoder_1.decode(extracted.matrix);
                  if (decoded2) {
                    return {
                      binaryData: decoded2.bytes,
                      data: decoded2.text,
                      chunks: decoded2.chunks,
                      version: decoded2.version,
                      location: {
                        topRightCorner: extracted.mappingFunction(location_1.dimension, 0),
                        topLeftCorner: extracted.mappingFunction(0, 0),
                        bottomRightCorner: extracted.mappingFunction(location_1.dimension, location_1.dimension),
                        bottomLeftCorner: extracted.mappingFunction(0, location_1.dimension),
                        topRightFinderPattern: location_1.topRight,
                        topLeftFinderPattern: location_1.topLeft,
                        bottomLeftFinderPattern: location_1.bottomLeft,
                        bottomRightAlignmentPattern: location_1.alignmentPattern
                      }
                    };
                  }
                }
                return null;
              }
              var defaultOptions = {
                inversionAttempts: "attemptBoth"
              };
              function jsQR2(data, width, height, providedOptions) {
                if (providedOptions === void 0) {
                  providedOptions = {};
                }
                var options = defaultOptions;
                Object.keys(options || {}).forEach(function(opt) {
                  options[opt] = providedOptions[opt] || options[opt];
                });
                var shouldInvert = options.inversionAttempts === "attemptBoth" || options.inversionAttempts === "invertFirst";
                var tryInvertedFirst = options.inversionAttempts === "onlyInvert" || options.inversionAttempts === "invertFirst";
                var _a = binarizer_1.binarize(data, width, height, shouldInvert), binarized = _a.binarized, inverted = _a.inverted;
                var result = scan(tryInvertedFirst ? inverted : binarized);
                if (!result && (options.inversionAttempts === "attemptBoth" || options.inversionAttempts === "invertFirst")) {
                  result = scan(tryInvertedFirst ? binarized : inverted);
                }
                return result;
              }
              jsQR2.default = jsQR2;
              exports2.default = jsQR2;
            }),
            /* 4 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix_1 = __webpack_require__(0);
              var REGION_SIZE = 8;
              var MIN_DYNAMIC_RANGE = 24;
              function numBetween(value, min, max) {
                return value < min ? min : value > max ? max : value;
              }
              var Matrix = (
                /** @class */
                (function() {
                  function Matrix2(width, height) {
                    this.width = width;
                    this.data = new Uint8ClampedArray(width * height);
                  }
                  Matrix2.prototype.get = function(x, y) {
                    return this.data[y * this.width + x];
                  };
                  Matrix2.prototype.set = function(x, y, value) {
                    this.data[y * this.width + x] = value;
                  };
                  return Matrix2;
                })()
              );
              function binarize(data, width, height, returnInverted) {
                if (data.length !== width * height * 4) {
                  throw new Error("Malformed data passed to binarizer.");
                }
                var greyscalePixels = new Matrix(width, height);
                for (var x = 0; x < width; x++) {
                  for (var y = 0; y < height; y++) {
                    var r = data[(y * width + x) * 4 + 0];
                    var g = data[(y * width + x) * 4 + 1];
                    var b = data[(y * width + x) * 4 + 2];
                    greyscalePixels.set(x, y, 0.2126 * r + 0.7152 * g + 0.0722 * b);
                  }
                }
                var horizontalRegionCount = Math.ceil(width / REGION_SIZE);
                var verticalRegionCount = Math.ceil(height / REGION_SIZE);
                var blackPoints = new Matrix(horizontalRegionCount, verticalRegionCount);
                for (var verticalRegion = 0; verticalRegion < verticalRegionCount; verticalRegion++) {
                  for (var hortizontalRegion = 0; hortizontalRegion < horizontalRegionCount; hortizontalRegion++) {
                    var sum = 0;
                    var min = Infinity;
                    var max = 0;
                    for (var y = 0; y < REGION_SIZE; y++) {
                      for (var x = 0; x < REGION_SIZE; x++) {
                        var pixelLumosity = greyscalePixels.get(hortizontalRegion * REGION_SIZE + x, verticalRegion * REGION_SIZE + y);
                        sum += pixelLumosity;
                        min = Math.min(min, pixelLumosity);
                        max = Math.max(max, pixelLumosity);
                      }
                    }
                    var average = sum / Math.pow(REGION_SIZE, 2);
                    if (max - min <= MIN_DYNAMIC_RANGE) {
                      average = min / 2;
                      if (verticalRegion > 0 && hortizontalRegion > 0) {
                        var averageNeighborBlackPoint = (blackPoints.get(hortizontalRegion, verticalRegion - 1) + 2 * blackPoints.get(hortizontalRegion - 1, verticalRegion) + blackPoints.get(hortizontalRegion - 1, verticalRegion - 1)) / 4;
                        if (min < averageNeighborBlackPoint) {
                          average = averageNeighborBlackPoint;
                        }
                      }
                    }
                    blackPoints.set(hortizontalRegion, verticalRegion, average);
                  }
                }
                var binarized = BitMatrix_1.BitMatrix.createEmpty(width, height);
                var inverted = null;
                if (returnInverted) {
                  inverted = BitMatrix_1.BitMatrix.createEmpty(width, height);
                }
                for (var verticalRegion = 0; verticalRegion < verticalRegionCount; verticalRegion++) {
                  for (var hortizontalRegion = 0; hortizontalRegion < horizontalRegionCount; hortizontalRegion++) {
                    var left = numBetween(hortizontalRegion, 2, horizontalRegionCount - 3);
                    var top_1 = numBetween(verticalRegion, 2, verticalRegionCount - 3);
                    var sum = 0;
                    for (var xRegion = -2; xRegion <= 2; xRegion++) {
                      for (var yRegion = -2; yRegion <= 2; yRegion++) {
                        sum += blackPoints.get(left + xRegion, top_1 + yRegion);
                      }
                    }
                    var threshold = sum / 25;
                    for (var xRegion = 0; xRegion < REGION_SIZE; xRegion++) {
                      for (var yRegion = 0; yRegion < REGION_SIZE; yRegion++) {
                        var x = hortizontalRegion * REGION_SIZE + xRegion;
                        var y = verticalRegion * REGION_SIZE + yRegion;
                        var lum = greyscalePixels.get(x, y);
                        binarized.set(x, y, lum <= threshold);
                        if (returnInverted) {
                          inverted.set(x, y, !(lum <= threshold));
                        }
                      }
                    }
                  }
                }
                if (returnInverted) {
                  return { binarized, inverted };
                }
                return { binarized };
              }
              exports2.binarize = binarize;
            }),
            /* 5 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix_1 = __webpack_require__(0);
              var decodeData_1 = __webpack_require__(6);
              var reedsolomon_1 = __webpack_require__(9);
              var version_1 = __webpack_require__(10);
              function numBitsDiffering(x, y) {
                var z = x ^ y;
                var bitCount = 0;
                while (z) {
                  bitCount++;
                  z &= z - 1;
                }
                return bitCount;
              }
              function pushBit(bit, byte) {
                return byte << 1 | bit;
              }
              var FORMAT_INFO_TABLE = [
                { bits: 21522, formatInfo: { errorCorrectionLevel: 1, dataMask: 0 } },
                { bits: 20773, formatInfo: { errorCorrectionLevel: 1, dataMask: 1 } },
                { bits: 24188, formatInfo: { errorCorrectionLevel: 1, dataMask: 2 } },
                { bits: 23371, formatInfo: { errorCorrectionLevel: 1, dataMask: 3 } },
                { bits: 17913, formatInfo: { errorCorrectionLevel: 1, dataMask: 4 } },
                { bits: 16590, formatInfo: { errorCorrectionLevel: 1, dataMask: 5 } },
                { bits: 20375, formatInfo: { errorCorrectionLevel: 1, dataMask: 6 } },
                { bits: 19104, formatInfo: { errorCorrectionLevel: 1, dataMask: 7 } },
                { bits: 30660, formatInfo: { errorCorrectionLevel: 0, dataMask: 0 } },
                { bits: 29427, formatInfo: { errorCorrectionLevel: 0, dataMask: 1 } },
                { bits: 32170, formatInfo: { errorCorrectionLevel: 0, dataMask: 2 } },
                { bits: 30877, formatInfo: { errorCorrectionLevel: 0, dataMask: 3 } },
                { bits: 26159, formatInfo: { errorCorrectionLevel: 0, dataMask: 4 } },
                { bits: 25368, formatInfo: { errorCorrectionLevel: 0, dataMask: 5 } },
                { bits: 27713, formatInfo: { errorCorrectionLevel: 0, dataMask: 6 } },
                { bits: 26998, formatInfo: { errorCorrectionLevel: 0, dataMask: 7 } },
                { bits: 5769, formatInfo: { errorCorrectionLevel: 3, dataMask: 0 } },
                { bits: 5054, formatInfo: { errorCorrectionLevel: 3, dataMask: 1 } },
                { bits: 7399, formatInfo: { errorCorrectionLevel: 3, dataMask: 2 } },
                { bits: 6608, formatInfo: { errorCorrectionLevel: 3, dataMask: 3 } },
                { bits: 1890, formatInfo: { errorCorrectionLevel: 3, dataMask: 4 } },
                { bits: 597, formatInfo: { errorCorrectionLevel: 3, dataMask: 5 } },
                { bits: 3340, formatInfo: { errorCorrectionLevel: 3, dataMask: 6 } },
                { bits: 2107, formatInfo: { errorCorrectionLevel: 3, dataMask: 7 } },
                { bits: 13663, formatInfo: { errorCorrectionLevel: 2, dataMask: 0 } },
                { bits: 12392, formatInfo: { errorCorrectionLevel: 2, dataMask: 1 } },
                { bits: 16177, formatInfo: { errorCorrectionLevel: 2, dataMask: 2 } },
                { bits: 14854, formatInfo: { errorCorrectionLevel: 2, dataMask: 3 } },
                { bits: 9396, formatInfo: { errorCorrectionLevel: 2, dataMask: 4 } },
                { bits: 8579, formatInfo: { errorCorrectionLevel: 2, dataMask: 5 } },
                { bits: 11994, formatInfo: { errorCorrectionLevel: 2, dataMask: 6 } },
                { bits: 11245, formatInfo: { errorCorrectionLevel: 2, dataMask: 7 } }
              ];
              var DATA_MASKS = [
                function(p2) {
                  return (p2.y + p2.x) % 2 === 0;
                },
                function(p2) {
                  return p2.y % 2 === 0;
                },
                function(p2) {
                  return p2.x % 3 === 0;
                },
                function(p2) {
                  return (p2.y + p2.x) % 3 === 0;
                },
                function(p2) {
                  return (Math.floor(p2.y / 2) + Math.floor(p2.x / 3)) % 2 === 0;
                },
                function(p2) {
                  return p2.x * p2.y % 2 + p2.x * p2.y % 3 === 0;
                },
                function(p2) {
                  return (p2.y * p2.x % 2 + p2.y * p2.x % 3) % 2 === 0;
                },
                function(p2) {
                  return ((p2.y + p2.x) % 2 + p2.y * p2.x % 3) % 2 === 0;
                }
              ];
              function buildFunctionPatternMask(version) {
                var dimension = 17 + 4 * version.versionNumber;
                var matrix = BitMatrix_1.BitMatrix.createEmpty(dimension, dimension);
                matrix.setRegion(0, 0, 9, 9, true);
                matrix.setRegion(dimension - 8, 0, 8, 9, true);
                matrix.setRegion(0, dimension - 8, 9, 8, true);
                for (var _i = 0, _a = version.alignmentPatternCenters; _i < _a.length; _i++) {
                  var x = _a[_i];
                  for (var _b = 0, _c = version.alignmentPatternCenters; _b < _c.length; _b++) {
                    var y = _c[_b];
                    if (!(x === 6 && y === 6 || x === 6 && y === dimension - 7 || x === dimension - 7 && y === 6)) {
                      matrix.setRegion(x - 2, y - 2, 5, 5, true);
                    }
                  }
                }
                matrix.setRegion(6, 9, 1, dimension - 17, true);
                matrix.setRegion(9, 6, dimension - 17, 1, true);
                if (version.versionNumber > 6) {
                  matrix.setRegion(dimension - 11, 0, 3, 6, true);
                  matrix.setRegion(0, dimension - 11, 6, 3, true);
                }
                return matrix;
              }
              function readCodewords(matrix, version, formatInfo) {
                var dataMask = DATA_MASKS[formatInfo.dataMask];
                var dimension = matrix.height;
                var functionPatternMask = buildFunctionPatternMask(version);
                var codewords = [];
                var currentByte = 0;
                var bitsRead = 0;
                var readingUp = true;
                for (var columnIndex = dimension - 1; columnIndex > 0; columnIndex -= 2) {
                  if (columnIndex === 6) {
                    columnIndex--;
                  }
                  for (var i = 0; i < dimension; i++) {
                    var y = readingUp ? dimension - 1 - i : i;
                    for (var columnOffset = 0; columnOffset < 2; columnOffset++) {
                      var x = columnIndex - columnOffset;
                      if (!functionPatternMask.get(x, y)) {
                        bitsRead++;
                        var bit = matrix.get(x, y);
                        if (dataMask({ y, x })) {
                          bit = !bit;
                        }
                        currentByte = pushBit(bit, currentByte);
                        if (bitsRead === 8) {
                          codewords.push(currentByte);
                          bitsRead = 0;
                          currentByte = 0;
                        }
                      }
                    }
                  }
                  readingUp = !readingUp;
                }
                return codewords;
              }
              function readVersion(matrix) {
                var dimension = matrix.height;
                var provisionalVersion = Math.floor((dimension - 17) / 4);
                if (provisionalVersion <= 6) {
                  return version_1.VERSIONS[provisionalVersion - 1];
                }
                var topRightVersionBits = 0;
                for (var y = 5; y >= 0; y--) {
                  for (var x = dimension - 9; x >= dimension - 11; x--) {
                    topRightVersionBits = pushBit(matrix.get(x, y), topRightVersionBits);
                  }
                }
                var bottomLeftVersionBits = 0;
                for (var x = 5; x >= 0; x--) {
                  for (var y = dimension - 9; y >= dimension - 11; y--) {
                    bottomLeftVersionBits = pushBit(matrix.get(x, y), bottomLeftVersionBits);
                  }
                }
                var bestDifference = Infinity;
                var bestVersion;
                for (var _i = 0, VERSIONS_1 = version_1.VERSIONS; _i < VERSIONS_1.length; _i++) {
                  var version = VERSIONS_1[_i];
                  if (version.infoBits === topRightVersionBits || version.infoBits === bottomLeftVersionBits) {
                    return version;
                  }
                  var difference2 = numBitsDiffering(topRightVersionBits, version.infoBits);
                  if (difference2 < bestDifference) {
                    bestVersion = version;
                    bestDifference = difference2;
                  }
                  difference2 = numBitsDiffering(bottomLeftVersionBits, version.infoBits);
                  if (difference2 < bestDifference) {
                    bestVersion = version;
                    bestDifference = difference2;
                  }
                }
                if (bestDifference <= 3) {
                  return bestVersion;
                }
              }
              function readFormatInformation(matrix) {
                var topLeftFormatInfoBits = 0;
                for (var x = 0; x <= 8; x++) {
                  if (x !== 6) {
                    topLeftFormatInfoBits = pushBit(matrix.get(x, 8), topLeftFormatInfoBits);
                  }
                }
                for (var y = 7; y >= 0; y--) {
                  if (y !== 6) {
                    topLeftFormatInfoBits = pushBit(matrix.get(8, y), topLeftFormatInfoBits);
                  }
                }
                var dimension = matrix.height;
                var topRightBottomRightFormatInfoBits = 0;
                for (var y = dimension - 1; y >= dimension - 7; y--) {
                  topRightBottomRightFormatInfoBits = pushBit(matrix.get(8, y), topRightBottomRightFormatInfoBits);
                }
                for (var x = dimension - 8; x < dimension; x++) {
                  topRightBottomRightFormatInfoBits = pushBit(matrix.get(x, 8), topRightBottomRightFormatInfoBits);
                }
                var bestDifference = Infinity;
                var bestFormatInfo = null;
                for (var _i = 0, FORMAT_INFO_TABLE_1 = FORMAT_INFO_TABLE; _i < FORMAT_INFO_TABLE_1.length; _i++) {
                  var _a = FORMAT_INFO_TABLE_1[_i], bits2 = _a.bits, formatInfo = _a.formatInfo;
                  if (bits2 === topLeftFormatInfoBits || bits2 === topRightBottomRightFormatInfoBits) {
                    return formatInfo;
                  }
                  var difference2 = numBitsDiffering(topLeftFormatInfoBits, bits2);
                  if (difference2 < bestDifference) {
                    bestFormatInfo = formatInfo;
                    bestDifference = difference2;
                  }
                  if (topLeftFormatInfoBits !== topRightBottomRightFormatInfoBits) {
                    difference2 = numBitsDiffering(topRightBottomRightFormatInfoBits, bits2);
                    if (difference2 < bestDifference) {
                      bestFormatInfo = formatInfo;
                      bestDifference = difference2;
                    }
                  }
                }
                if (bestDifference <= 3) {
                  return bestFormatInfo;
                }
                return null;
              }
              function getDataBlocks(codewords, version, ecLevel) {
                var ecInfo = version.errorCorrectionLevels[ecLevel];
                var dataBlocks = [];
                var totalCodewords = 0;
                ecInfo.ecBlocks.forEach(function(block2) {
                  for (var i2 = 0; i2 < block2.numBlocks; i2++) {
                    dataBlocks.push({ numDataCodewords: block2.dataCodewordsPerBlock, codewords: [] });
                    totalCodewords += block2.dataCodewordsPerBlock + ecInfo.ecCodewordsPerBlock;
                  }
                });
                if (codewords.length < totalCodewords) {
                  return null;
                }
                codewords = codewords.slice(0, totalCodewords);
                var shortBlockSize = ecInfo.ecBlocks[0].dataCodewordsPerBlock;
                for (var i = 0; i < shortBlockSize; i++) {
                  for (var _i = 0, dataBlocks_1 = dataBlocks; _i < dataBlocks_1.length; _i++) {
                    var dataBlock = dataBlocks_1[_i];
                    dataBlock.codewords.push(codewords.shift());
                  }
                }
                if (ecInfo.ecBlocks.length > 1) {
                  var smallBlockCount = ecInfo.ecBlocks[0].numBlocks;
                  var largeBlockCount = ecInfo.ecBlocks[1].numBlocks;
                  for (var i = 0; i < largeBlockCount; i++) {
                    dataBlocks[smallBlockCount + i].codewords.push(codewords.shift());
                  }
                }
                while (codewords.length > 0) {
                  for (var _a = 0, dataBlocks_2 = dataBlocks; _a < dataBlocks_2.length; _a++) {
                    var dataBlock = dataBlocks_2[_a];
                    dataBlock.codewords.push(codewords.shift());
                  }
                }
                return dataBlocks;
              }
              function decodeMatrix(matrix) {
                var version = readVersion(matrix);
                if (!version) {
                  return null;
                }
                var formatInfo = readFormatInformation(matrix);
                if (!formatInfo) {
                  return null;
                }
                var codewords = readCodewords(matrix, version, formatInfo);
                var dataBlocks = getDataBlocks(codewords, version, formatInfo.errorCorrectionLevel);
                if (!dataBlocks) {
                  return null;
                }
                var totalBytes2 = dataBlocks.reduce(function(a, b) {
                  return a + b.numDataCodewords;
                }, 0);
                var resultBytes = new Uint8ClampedArray(totalBytes2);
                var resultIndex = 0;
                for (var _i = 0, dataBlocks_3 = dataBlocks; _i < dataBlocks_3.length; _i++) {
                  var dataBlock = dataBlocks_3[_i];
                  var correctedBytes = reedsolomon_1.decode(dataBlock.codewords, dataBlock.codewords.length - dataBlock.numDataCodewords);
                  if (!correctedBytes) {
                    return null;
                  }
                  for (var i = 0; i < dataBlock.numDataCodewords; i++) {
                    resultBytes[resultIndex++] = correctedBytes[i];
                  }
                }
                try {
                  return decodeData_1.decode(resultBytes, version.versionNumber);
                } catch (_a) {
                  return null;
                }
              }
              function decode2(matrix) {
                if (matrix == null) {
                  return null;
                }
                var result = decodeMatrix(matrix);
                if (result) {
                  return result;
                }
                for (var x = 0; x < matrix.width; x++) {
                  for (var y = x + 1; y < matrix.height; y++) {
                    if (matrix.get(x, y) !== matrix.get(y, x)) {
                      matrix.set(x, y, !matrix.get(x, y));
                      matrix.set(y, x, !matrix.get(y, x));
                    }
                  }
                }
                return decodeMatrix(matrix);
              }
              exports2.decode = decode2;
            }),
            /* 6 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitStream_1 = __webpack_require__(7);
              var shiftJISTable_1 = __webpack_require__(8);
              var Mode;
              (function(Mode2) {
                Mode2["Numeric"] = "numeric";
                Mode2["Alphanumeric"] = "alphanumeric";
                Mode2["Byte"] = "byte";
                Mode2["Kanji"] = "kanji";
                Mode2["ECI"] = "eci";
              })(Mode = exports2.Mode || (exports2.Mode = {}));
              var ModeByte;
              (function(ModeByte2) {
                ModeByte2[ModeByte2["Terminator"] = 0] = "Terminator";
                ModeByte2[ModeByte2["Numeric"] = 1] = "Numeric";
                ModeByte2[ModeByte2["Alphanumeric"] = 2] = "Alphanumeric";
                ModeByte2[ModeByte2["Byte"] = 4] = "Byte";
                ModeByte2[ModeByte2["Kanji"] = 8] = "Kanji";
                ModeByte2[ModeByte2["ECI"] = 7] = "ECI";
              })(ModeByte || (ModeByte = {}));
              function decodeNumeric(stream, size) {
                var bytes2 = [];
                var text2 = "";
                var characterCountSize = [10, 12, 14][size];
                var length2 = stream.readBits(characterCountSize);
                while (length2 >= 3) {
                  var num2 = stream.readBits(10);
                  if (num2 >= 1e3) {
                    throw new Error("Invalid numeric value above 999");
                  }
                  var a = Math.floor(num2 / 100);
                  var b = Math.floor(num2 / 10) % 10;
                  var c = num2 % 10;
                  bytes2.push(48 + a, 48 + b, 48 + c);
                  text2 += a.toString() + b.toString() + c.toString();
                  length2 -= 3;
                }
                if (length2 === 2) {
                  var num2 = stream.readBits(7);
                  if (num2 >= 100) {
                    throw new Error("Invalid numeric value above 99");
                  }
                  var a = Math.floor(num2 / 10);
                  var b = num2 % 10;
                  bytes2.push(48 + a, 48 + b);
                  text2 += a.toString() + b.toString();
                } else if (length2 === 1) {
                  var num2 = stream.readBits(4);
                  if (num2 >= 10) {
                    throw new Error("Invalid numeric value above 9");
                  }
                  bytes2.push(48 + num2);
                  text2 += num2.toString();
                }
                return { bytes: bytes2, text: text2 };
              }
              var AlphanumericCharacterCodes = [
                "0",
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                "8",
                "9",
                "A",
                "B",
                "C",
                "D",
                "E",
                "F",
                "G",
                "H",
                "I",
                "J",
                "K",
                "L",
                "M",
                "N",
                "O",
                "P",
                "Q",
                "R",
                "S",
                "T",
                "U",
                "V",
                "W",
                "X",
                "Y",
                "Z",
                " ",
                "$",
                "%",
                "*",
                "+",
                "-",
                ".",
                "/",
                ":"
              ];
              function decodeAlphanumeric(stream, size) {
                var bytes2 = [];
                var text2 = "";
                var characterCountSize = [9, 11, 13][size];
                var length2 = stream.readBits(characterCountSize);
                while (length2 >= 2) {
                  var v = stream.readBits(11);
                  var a = Math.floor(v / 45);
                  var b = v % 45;
                  bytes2.push(AlphanumericCharacterCodes[a].charCodeAt(0), AlphanumericCharacterCodes[b].charCodeAt(0));
                  text2 += AlphanumericCharacterCodes[a] + AlphanumericCharacterCodes[b];
                  length2 -= 2;
                }
                if (length2 === 1) {
                  var a = stream.readBits(6);
                  bytes2.push(AlphanumericCharacterCodes[a].charCodeAt(0));
                  text2 += AlphanumericCharacterCodes[a];
                }
                return { bytes: bytes2, text: text2 };
              }
              function decodeByte(stream, size) {
                var bytes2 = [];
                var text2 = "";
                var characterCountSize = [8, 16, 16][size];
                var length2 = stream.readBits(characterCountSize);
                for (var i = 0; i < length2; i++) {
                  var b = stream.readBits(8);
                  bytes2.push(b);
                }
                try {
                  text2 += decodeURIComponent(bytes2.map(function(b2) {
                    return "%" + ("0" + b2.toString(16)).substr(-2);
                  }).join(""));
                } catch (_a) {
                }
                return { bytes: bytes2, text: text2 };
              }
              function decodeKanji(stream, size) {
                var bytes2 = [];
                var text2 = "";
                var characterCountSize = [8, 10, 12][size];
                var length2 = stream.readBits(characterCountSize);
                for (var i = 0; i < length2; i++) {
                  var k = stream.readBits(13);
                  var c = Math.floor(k / 192) << 8 | k % 192;
                  if (c < 7936) {
                    c += 33088;
                  } else {
                    c += 49472;
                  }
                  bytes2.push(c >> 8, c & 255);
                  text2 += String.fromCharCode(shiftJISTable_1.shiftJISTable[c]);
                }
                return { bytes: bytes2, text: text2 };
              }
              function decode2(data, version) {
                var _a, _b, _c, _d;
                var stream = new BitStream_1.BitStream(data);
                var size = version <= 9 ? 0 : version <= 26 ? 1 : 2;
                var result = {
                  text: "",
                  bytes: [],
                  chunks: [],
                  version
                };
                while (stream.available() >= 4) {
                  var mode = stream.readBits(4);
                  if (mode === ModeByte.Terminator) {
                    return result;
                  } else if (mode === ModeByte.ECI) {
                    if (stream.readBits(1) === 0) {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: stream.readBits(7)
                      });
                    } else if (stream.readBits(1) === 0) {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: stream.readBits(14)
                      });
                    } else if (stream.readBits(1) === 0) {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: stream.readBits(21)
                      });
                    } else {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: -1
                      });
                    }
                  } else if (mode === ModeByte.Numeric) {
                    var numericResult = decodeNumeric(stream, size);
                    result.text += numericResult.text;
                    (_a = result.bytes).push.apply(_a, numericResult.bytes);
                    result.chunks.push({
                      type: Mode.Numeric,
                      text: numericResult.text
                    });
                  } else if (mode === ModeByte.Alphanumeric) {
                    var alphanumericResult = decodeAlphanumeric(stream, size);
                    result.text += alphanumericResult.text;
                    (_b = result.bytes).push.apply(_b, alphanumericResult.bytes);
                    result.chunks.push({
                      type: Mode.Alphanumeric,
                      text: alphanumericResult.text
                    });
                  } else if (mode === ModeByte.Byte) {
                    var byteResult = decodeByte(stream, size);
                    result.text += byteResult.text;
                    (_c = result.bytes).push.apply(_c, byteResult.bytes);
                    result.chunks.push({
                      type: Mode.Byte,
                      bytes: byteResult.bytes,
                      text: byteResult.text
                    });
                  } else if (mode === ModeByte.Kanji) {
                    var kanjiResult = decodeKanji(stream, size);
                    result.text += kanjiResult.text;
                    (_d = result.bytes).push.apply(_d, kanjiResult.bytes);
                    result.chunks.push({
                      type: Mode.Kanji,
                      bytes: kanjiResult.bytes,
                      text: kanjiResult.text
                    });
                  }
                }
                if (stream.available() === 0 || stream.readBits(stream.available()) === 0) {
                  return result;
                }
              }
              exports2.decode = decode2;
            }),
            /* 7 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitStream = (
                /** @class */
                (function() {
                  function BitStream2(bytes2) {
                    this.byteOffset = 0;
                    this.bitOffset = 0;
                    this.bytes = bytes2;
                  }
                  BitStream2.prototype.readBits = function(numBits) {
                    if (numBits < 1 || numBits > 32 || numBits > this.available()) {
                      throw new Error("Cannot read " + numBits.toString() + " bits");
                    }
                    var result = 0;
                    if (this.bitOffset > 0) {
                      var bitsLeft = 8 - this.bitOffset;
                      var toRead = numBits < bitsLeft ? numBits : bitsLeft;
                      var bitsToNotRead = bitsLeft - toRead;
                      var mask = 255 >> 8 - toRead << bitsToNotRead;
                      result = (this.bytes[this.byteOffset] & mask) >> bitsToNotRead;
                      numBits -= toRead;
                      this.bitOffset += toRead;
                      if (this.bitOffset === 8) {
                        this.bitOffset = 0;
                        this.byteOffset++;
                      }
                    }
                    if (numBits > 0) {
                      while (numBits >= 8) {
                        result = result << 8 | this.bytes[this.byteOffset] & 255;
                        this.byteOffset++;
                        numBits -= 8;
                      }
                      if (numBits > 0) {
                        var bitsToNotRead = 8 - numBits;
                        var mask = 255 >> bitsToNotRead << bitsToNotRead;
                        result = result << numBits | (this.bytes[this.byteOffset] & mask) >> bitsToNotRead;
                        this.bitOffset += numBits;
                      }
                    }
                    return result;
                  };
                  BitStream2.prototype.available = function() {
                    return 8 * (this.bytes.length - this.byteOffset) - this.bitOffset;
                  };
                  return BitStream2;
                })()
              );
              exports2.BitStream = BitStream;
            }),
            /* 8 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              exports2.shiftJISTable = (function() {
                var decoder = null;
                var jis = { 33119: 92, 33120: 12316, 33121: 8214, 33148: 8722, 33169: 162, 33170: 163, 33226: 172 };
                var read = function(code2) {
                  if (jis[code2] !== void 0) return jis[code2];
                  try {
                    decoder = decoder || new TextDecoder("shift_jis");
                    var bytes2 = code2 > 255 ? [code2 >> 8, code2 & 255] : [code2];
                    var text2 = decoder.decode(new Uint8Array(bytes2));
                    return text2 && text2 !== "�" ? text2.codePointAt(0) : void 0;
                  } catch (_a) {
                    return void 0;
                  }
                };
                return new Proxy({}, { get: function(_t, key) {
                  return typeof key === "string" ? read(Number(key)) : void 0;
                } });
              })();
            }),
            /* 9 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var GenericGF_1 = __webpack_require__(1);
              var GenericGFPoly_1 = __webpack_require__(2);
              function runEuclideanAlgorithm(field, a, b, R) {
                var _a;
                if (a.degree() < b.degree()) {
                  _a = [b, a], a = _a[0], b = _a[1];
                }
                var rLast = a;
                var r = b;
                var tLast = field.zero;
                var t2 = field.one;
                while (r.degree() >= R / 2) {
                  var rLastLast = rLast;
                  var tLastLast = tLast;
                  rLast = r;
                  tLast = t2;
                  if (rLast.isZero()) {
                    return null;
                  }
                  r = rLastLast;
                  var q = field.zero;
                  var denominatorLeadingTerm = rLast.getCoefficient(rLast.degree());
                  var dltInverse = field.inverse(denominatorLeadingTerm);
                  while (r.degree() >= rLast.degree() && !r.isZero()) {
                    var degreeDiff = r.degree() - rLast.degree();
                    var scale = field.multiply(r.getCoefficient(r.degree()), dltInverse);
                    q = q.addOrSubtract(field.buildMonomial(degreeDiff, scale));
                    r = r.addOrSubtract(rLast.multiplyByMonomial(degreeDiff, scale));
                  }
                  t2 = q.multiplyPoly(tLast).addOrSubtract(tLastLast);
                  if (r.degree() >= rLast.degree()) {
                    return null;
                  }
                }
                var sigmaTildeAtZero = t2.getCoefficient(0);
                if (sigmaTildeAtZero === 0) {
                  return null;
                }
                var inverse = field.inverse(sigmaTildeAtZero);
                return [t2.multiply(inverse), r.multiply(inverse)];
              }
              function findErrorLocations(field, errorLocator) {
                var numErrors = errorLocator.degree();
                if (numErrors === 1) {
                  return [errorLocator.getCoefficient(1)];
                }
                var result = new Array(numErrors);
                var errorCount = 0;
                for (var i = 1; i < field.size && errorCount < numErrors; i++) {
                  if (errorLocator.evaluateAt(i) === 0) {
                    result[errorCount] = field.inverse(i);
                    errorCount++;
                  }
                }
                if (errorCount !== numErrors) {
                  return null;
                }
                return result;
              }
              function findErrorMagnitudes(field, errorEvaluator, errorLocations) {
                var s = errorLocations.length;
                var result = new Array(s);
                for (var i = 0; i < s; i++) {
                  var xiInverse = field.inverse(errorLocations[i]);
                  var denominator = 1;
                  for (var j = 0; j < s; j++) {
                    if (i !== j) {
                      denominator = field.multiply(denominator, GenericGF_1.addOrSubtractGF(1, field.multiply(errorLocations[j], xiInverse)));
                    }
                  }
                  result[i] = field.multiply(errorEvaluator.evaluateAt(xiInverse), field.inverse(denominator));
                  if (field.generatorBase !== 0) {
                    result[i] = field.multiply(result[i], xiInverse);
                  }
                }
                return result;
              }
              function decode2(bytes2, twoS) {
                var outputBytes = new Uint8ClampedArray(bytes2.length);
                outputBytes.set(bytes2);
                var field = new GenericGF_1.default(285, 256, 0);
                var poly = new GenericGFPoly_1.default(field, outputBytes);
                var syndromeCoefficients = new Uint8ClampedArray(twoS);
                var error = false;
                for (var s = 0; s < twoS; s++) {
                  var evaluation = poly.evaluateAt(field.exp(s + field.generatorBase));
                  syndromeCoefficients[syndromeCoefficients.length - 1 - s] = evaluation;
                  if (evaluation !== 0) {
                    error = true;
                  }
                }
                if (!error) {
                  return outputBytes;
                }
                var syndrome = new GenericGFPoly_1.default(field, syndromeCoefficients);
                var sigmaOmega = runEuclideanAlgorithm(field, field.buildMonomial(twoS, 1), syndrome, twoS);
                if (sigmaOmega === null) {
                  return null;
                }
                var errorLocations = findErrorLocations(field, sigmaOmega[0]);
                if (errorLocations == null) {
                  return null;
                }
                var errorMagnitudes = findErrorMagnitudes(field, sigmaOmega[1], errorLocations);
                for (var i = 0; i < errorLocations.length; i++) {
                  var position = outputBytes.length - 1 - field.log(errorLocations[i]);
                  if (position < 0) {
                    return null;
                  }
                  outputBytes[position] = GenericGF_1.addOrSubtractGF(outputBytes[position], errorMagnitudes[i]);
                }
                return outputBytes;
              }
              exports2.decode = decode2;
            }),
            /* 10 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              exports2.VERSIONS = [
                {
                  infoBits: null,
                  versionNumber: 1,
                  alignmentPatternCenters: [],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 7,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 19 }]
                    },
                    {
                      ecCodewordsPerBlock: 10,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 16 }]
                    },
                    {
                      ecCodewordsPerBlock: 13,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 13 }]
                    },
                    {
                      ecCodewordsPerBlock: 17,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 9 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 2,
                  alignmentPatternCenters: [6, 18],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 10,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 34 }]
                    },
                    {
                      ecCodewordsPerBlock: 16,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 28 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 22 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 16 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 3,
                  alignmentPatternCenters: [6, 22],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 15,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 55 }]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 44 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 17 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 13 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 4,
                  alignmentPatternCenters: [6, 26],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 80 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 32 }]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 24 }]
                    },
                    {
                      ecCodewordsPerBlock: 16,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 9 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 5,
                  alignmentPatternCenters: [6, 30],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 108 }]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 43 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 15 },
                        { numBlocks: 2, dataCodewordsPerBlock: 16 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 11 },
                        { numBlocks: 2, dataCodewordsPerBlock: 12 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 6,
                  alignmentPatternCenters: [6, 34],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 68 }]
                    },
                    {
                      ecCodewordsPerBlock: 16,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 27 }]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 19 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 15 }]
                    }
                  ]
                },
                {
                  infoBits: 31892,
                  versionNumber: 7,
                  alignmentPatternCenters: [6, 22, 38],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 78 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 31 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 14 },
                        { numBlocks: 4, dataCodewordsPerBlock: 15 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 13 },
                        { numBlocks: 1, dataCodewordsPerBlock: 14 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 34236,
                  versionNumber: 8,
                  alignmentPatternCenters: [6, 24, 42],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 97 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 38 },
                        { numBlocks: 2, dataCodewordsPerBlock: 39 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 18 },
                        { numBlocks: 2, dataCodewordsPerBlock: 19 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 14 },
                        { numBlocks: 2, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 39577,
                  versionNumber: 9,
                  alignmentPatternCenters: [6, 26, 46],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 116 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 36 },
                        { numBlocks: 2, dataCodewordsPerBlock: 37 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 16 },
                        { numBlocks: 4, dataCodewordsPerBlock: 17 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 12 },
                        { numBlocks: 4, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 42195,
                  versionNumber: 10,
                  alignmentPatternCenters: [6, 28, 50],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 68 },
                        { numBlocks: 2, dataCodewordsPerBlock: 69 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 43 },
                        { numBlocks: 1, dataCodewordsPerBlock: 44 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 19 },
                        { numBlocks: 2, dataCodewordsPerBlock: 20 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 15 },
                        { numBlocks: 2, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 48118,
                  versionNumber: 11,
                  alignmentPatternCenters: [6, 30, 54],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 81 }]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 50 },
                        { numBlocks: 4, dataCodewordsPerBlock: 51 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 22 },
                        { numBlocks: 4, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 12 },
                        { numBlocks: 8, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 51042,
                  versionNumber: 12,
                  alignmentPatternCenters: [6, 32, 58],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 92 },
                        { numBlocks: 2, dataCodewordsPerBlock: 93 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 36 },
                        { numBlocks: 2, dataCodewordsPerBlock: 37 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 20 },
                        { numBlocks: 6, dataCodewordsPerBlock: 21 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 14 },
                        { numBlocks: 4, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 55367,
                  versionNumber: 13,
                  alignmentPatternCenters: [6, 34, 62],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 107 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 37 },
                        { numBlocks: 1, dataCodewordsPerBlock: 38 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 20 },
                        { numBlocks: 4, dataCodewordsPerBlock: 21 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 11 },
                        { numBlocks: 4, dataCodewordsPerBlock: 12 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 58893,
                  versionNumber: 14,
                  alignmentPatternCenters: [6, 26, 46, 66],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 115 },
                        { numBlocks: 1, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 40 },
                        { numBlocks: 5, dataCodewordsPerBlock: 41 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 16 },
                        { numBlocks: 5, dataCodewordsPerBlock: 17 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 12 },
                        { numBlocks: 5, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 63784,
                  versionNumber: 15,
                  alignmentPatternCenters: [6, 26, 48, 70],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 87 },
                        { numBlocks: 1, dataCodewordsPerBlock: 88 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 41 },
                        { numBlocks: 5, dataCodewordsPerBlock: 42 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 24 },
                        { numBlocks: 7, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 12 },
                        { numBlocks: 7, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 68472,
                  versionNumber: 16,
                  alignmentPatternCenters: [6, 26, 50, 74],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 98 },
                        { numBlocks: 1, dataCodewordsPerBlock: 99 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 45 },
                        { numBlocks: 3, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 19 },
                        { numBlocks: 2, dataCodewordsPerBlock: 20 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 15 },
                        { numBlocks: 13, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 70749,
                  versionNumber: 17,
                  alignmentPatternCenters: [6, 30, 54, 78],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 107 },
                        { numBlocks: 5, dataCodewordsPerBlock: 108 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 46 },
                        { numBlocks: 1, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 22 },
                        { numBlocks: 15, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 14 },
                        { numBlocks: 17, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 76311,
                  versionNumber: 18,
                  alignmentPatternCenters: [6, 30, 56, 82],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 120 },
                        { numBlocks: 1, dataCodewordsPerBlock: 121 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 9, dataCodewordsPerBlock: 43 },
                        { numBlocks: 4, dataCodewordsPerBlock: 44 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 22 },
                        { numBlocks: 1, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 14 },
                        { numBlocks: 19, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 79154,
                  versionNumber: 19,
                  alignmentPatternCenters: [6, 30, 58, 86],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 113 },
                        { numBlocks: 4, dataCodewordsPerBlock: 114 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 44 },
                        { numBlocks: 11, dataCodewordsPerBlock: 45 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 21 },
                        { numBlocks: 4, dataCodewordsPerBlock: 22 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 9, dataCodewordsPerBlock: 13 },
                        { numBlocks: 16, dataCodewordsPerBlock: 14 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 84390,
                  versionNumber: 20,
                  alignmentPatternCenters: [6, 34, 62, 90],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 107 },
                        { numBlocks: 5, dataCodewordsPerBlock: 108 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 41 },
                        { numBlocks: 13, dataCodewordsPerBlock: 42 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 24 },
                        { numBlocks: 5, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 15 },
                        { numBlocks: 10, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 87683,
                  versionNumber: 21,
                  alignmentPatternCenters: [6, 28, 50, 72, 94],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 116 },
                        { numBlocks: 4, dataCodewordsPerBlock: 117 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 17, dataCodewordsPerBlock: 42 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 22 },
                        { numBlocks: 6, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 16 },
                        { numBlocks: 6, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 92361,
                  versionNumber: 22,
                  alignmentPatternCenters: [6, 26, 50, 74, 98],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 111 },
                        { numBlocks: 7, dataCodewordsPerBlock: 112 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [{ numBlocks: 17, dataCodewordsPerBlock: 46 }]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 24 },
                        { numBlocks: 16, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 34, dataCodewordsPerBlock: 13 }]
                    }
                  ]
                },
                {
                  infoBits: 96236,
                  versionNumber: 23,
                  alignmentPatternCenters: [6, 30, 54, 74, 102],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 121 },
                        { numBlocks: 5, dataCodewordsPerBlock: 122 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 47 },
                        { numBlocks: 14, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 24 },
                        { numBlocks: 14, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 16, dataCodewordsPerBlock: 15 },
                        { numBlocks: 14, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 102084,
                  versionNumber: 24,
                  alignmentPatternCenters: [6, 28, 54, 80, 106],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 117 },
                        { numBlocks: 4, dataCodewordsPerBlock: 118 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 45 },
                        { numBlocks: 14, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 24 },
                        { numBlocks: 16, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 30, dataCodewordsPerBlock: 16 },
                        { numBlocks: 2, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 102881,
                  versionNumber: 25,
                  alignmentPatternCenters: [6, 32, 58, 84, 110],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 106 },
                        { numBlocks: 4, dataCodewordsPerBlock: 107 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 47 },
                        { numBlocks: 13, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 24 },
                        { numBlocks: 22, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 22, dataCodewordsPerBlock: 15 },
                        { numBlocks: 13, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 110507,
                  versionNumber: 26,
                  alignmentPatternCenters: [6, 30, 58, 86, 114],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 114 },
                        { numBlocks: 2, dataCodewordsPerBlock: 115 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 46 },
                        { numBlocks: 4, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 28, dataCodewordsPerBlock: 22 },
                        { numBlocks: 6, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 33, dataCodewordsPerBlock: 16 },
                        { numBlocks: 4, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 110734,
                  versionNumber: 27,
                  alignmentPatternCenters: [6, 34, 62, 90, 118],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 122 },
                        { numBlocks: 4, dataCodewordsPerBlock: 123 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 22, dataCodewordsPerBlock: 45 },
                        { numBlocks: 3, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 23 },
                        { numBlocks: 26, dataCodewordsPerBlock: 24 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 15 },
                        { numBlocks: 28, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 117786,
                  versionNumber: 28,
                  alignmentPatternCenters: [6, 26, 50, 74, 98, 122],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 117 },
                        { numBlocks: 10, dataCodewordsPerBlock: 118 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 45 },
                        { numBlocks: 23, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 24 },
                        { numBlocks: 31, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 15 },
                        { numBlocks: 31, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 119615,
                  versionNumber: 29,
                  alignmentPatternCenters: [6, 30, 54, 78, 102, 126],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 116 },
                        { numBlocks: 7, dataCodewordsPerBlock: 117 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 21, dataCodewordsPerBlock: 45 },
                        { numBlocks: 7, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 23 },
                        { numBlocks: 37, dataCodewordsPerBlock: 24 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 15 },
                        { numBlocks: 26, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 126325,
                  versionNumber: 30,
                  alignmentPatternCenters: [6, 26, 52, 78, 104, 130],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 115 },
                        { numBlocks: 10, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 47 },
                        { numBlocks: 10, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 24 },
                        { numBlocks: 25, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 23, dataCodewordsPerBlock: 15 },
                        { numBlocks: 25, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 127568,
                  versionNumber: 31,
                  alignmentPatternCenters: [6, 30, 56, 82, 108, 134],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 13, dataCodewordsPerBlock: 115 },
                        { numBlocks: 3, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 46 },
                        { numBlocks: 29, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 42, dataCodewordsPerBlock: 24 },
                        { numBlocks: 1, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 23, dataCodewordsPerBlock: 15 },
                        { numBlocks: 28, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 133589,
                  versionNumber: 32,
                  alignmentPatternCenters: [6, 34, 60, 86, 112, 138],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [{ numBlocks: 17, dataCodewordsPerBlock: 115 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 46 },
                        { numBlocks: 23, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 24 },
                        { numBlocks: 35, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 15 },
                        { numBlocks: 35, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 136944,
                  versionNumber: 33,
                  alignmentPatternCenters: [6, 30, 58, 86, 114, 142],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 115 },
                        { numBlocks: 1, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 14, dataCodewordsPerBlock: 46 },
                        { numBlocks: 21, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 29, dataCodewordsPerBlock: 24 },
                        { numBlocks: 19, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 15 },
                        { numBlocks: 46, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 141498,
                  versionNumber: 34,
                  alignmentPatternCenters: [6, 34, 62, 90, 118, 146],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 13, dataCodewordsPerBlock: 115 },
                        { numBlocks: 6, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 14, dataCodewordsPerBlock: 46 },
                        { numBlocks: 23, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 44, dataCodewordsPerBlock: 24 },
                        { numBlocks: 7, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 59, dataCodewordsPerBlock: 16 },
                        { numBlocks: 1, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 145311,
                  versionNumber: 35,
                  alignmentPatternCenters: [6, 30, 54, 78, 102, 126, 150],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 121 },
                        { numBlocks: 7, dataCodewordsPerBlock: 122 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 47 },
                        { numBlocks: 26, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 39, dataCodewordsPerBlock: 24 },
                        { numBlocks: 14, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 22, dataCodewordsPerBlock: 15 },
                        { numBlocks: 41, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 150283,
                  versionNumber: 36,
                  alignmentPatternCenters: [6, 24, 50, 76, 102, 128, 154],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 121 },
                        { numBlocks: 14, dataCodewordsPerBlock: 122 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 47 },
                        { numBlocks: 34, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 46, dataCodewordsPerBlock: 24 },
                        { numBlocks: 10, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 15 },
                        { numBlocks: 64, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 152622,
                  versionNumber: 37,
                  alignmentPatternCenters: [6, 28, 54, 80, 106, 132, 158],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 122 },
                        { numBlocks: 4, dataCodewordsPerBlock: 123 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 29, dataCodewordsPerBlock: 46 },
                        { numBlocks: 14, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 49, dataCodewordsPerBlock: 24 },
                        { numBlocks: 10, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 24, dataCodewordsPerBlock: 15 },
                        { numBlocks: 46, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 158308,
                  versionNumber: 38,
                  alignmentPatternCenters: [6, 32, 58, 84, 110, 136, 162],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 122 },
                        { numBlocks: 18, dataCodewordsPerBlock: 123 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 13, dataCodewordsPerBlock: 46 },
                        { numBlocks: 32, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 48, dataCodewordsPerBlock: 24 },
                        { numBlocks: 14, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 42, dataCodewordsPerBlock: 15 },
                        { numBlocks: 32, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 161089,
                  versionNumber: 39,
                  alignmentPatternCenters: [6, 26, 54, 82, 110, 138, 166],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 20, dataCodewordsPerBlock: 117 },
                        { numBlocks: 4, dataCodewordsPerBlock: 118 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 40, dataCodewordsPerBlock: 47 },
                        { numBlocks: 7, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 43, dataCodewordsPerBlock: 24 },
                        { numBlocks: 22, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 15 },
                        { numBlocks: 67, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 167017,
                  versionNumber: 40,
                  alignmentPatternCenters: [6, 30, 58, 86, 114, 142, 170],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 118 },
                        { numBlocks: 6, dataCodewordsPerBlock: 119 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 18, dataCodewordsPerBlock: 47 },
                        { numBlocks: 31, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 34, dataCodewordsPerBlock: 24 },
                        { numBlocks: 34, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 20, dataCodewordsPerBlock: 15 },
                        { numBlocks: 61, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                }
              ];
            }),
            /* 11 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix_1 = __webpack_require__(0);
              function squareToQuadrilateral(p1, p2, p3, p4) {
                var dx3 = p1.x - p2.x + p3.x - p4.x;
                var dy3 = p1.y - p2.y + p3.y - p4.y;
                if (dx3 === 0 && dy3 === 0) {
                  return {
                    a11: p2.x - p1.x,
                    a12: p2.y - p1.y,
                    a13: 0,
                    a21: p3.x - p2.x,
                    a22: p3.y - p2.y,
                    a23: 0,
                    a31: p1.x,
                    a32: p1.y,
                    a33: 1
                  };
                } else {
                  var dx1 = p2.x - p3.x;
                  var dx2 = p4.x - p3.x;
                  var dy1 = p2.y - p3.y;
                  var dy2 = p4.y - p3.y;
                  var denominator = dx1 * dy2 - dx2 * dy1;
                  var a13 = (dx3 * dy2 - dx2 * dy3) / denominator;
                  var a23 = (dx1 * dy3 - dx3 * dy1) / denominator;
                  return {
                    a11: p2.x - p1.x + a13 * p2.x,
                    a12: p2.y - p1.y + a13 * p2.y,
                    a13,
                    a21: p4.x - p1.x + a23 * p4.x,
                    a22: p4.y - p1.y + a23 * p4.y,
                    a23,
                    a31: p1.x,
                    a32: p1.y,
                    a33: 1
                  };
                }
              }
              function quadrilateralToSquare(p1, p2, p3, p4) {
                var sToQ = squareToQuadrilateral(p1, p2, p3, p4);
                return {
                  a11: sToQ.a22 * sToQ.a33 - sToQ.a23 * sToQ.a32,
                  a12: sToQ.a13 * sToQ.a32 - sToQ.a12 * sToQ.a33,
                  a13: sToQ.a12 * sToQ.a23 - sToQ.a13 * sToQ.a22,
                  a21: sToQ.a23 * sToQ.a31 - sToQ.a21 * sToQ.a33,
                  a22: sToQ.a11 * sToQ.a33 - sToQ.a13 * sToQ.a31,
                  a23: sToQ.a13 * sToQ.a21 - sToQ.a11 * sToQ.a23,
                  a31: sToQ.a21 * sToQ.a32 - sToQ.a22 * sToQ.a31,
                  a32: sToQ.a12 * sToQ.a31 - sToQ.a11 * sToQ.a32,
                  a33: sToQ.a11 * sToQ.a22 - sToQ.a12 * sToQ.a21
                };
              }
              function times(a, b) {
                return {
                  a11: a.a11 * b.a11 + a.a21 * b.a12 + a.a31 * b.a13,
                  a12: a.a12 * b.a11 + a.a22 * b.a12 + a.a32 * b.a13,
                  a13: a.a13 * b.a11 + a.a23 * b.a12 + a.a33 * b.a13,
                  a21: a.a11 * b.a21 + a.a21 * b.a22 + a.a31 * b.a23,
                  a22: a.a12 * b.a21 + a.a22 * b.a22 + a.a32 * b.a23,
                  a23: a.a13 * b.a21 + a.a23 * b.a22 + a.a33 * b.a23,
                  a31: a.a11 * b.a31 + a.a21 * b.a32 + a.a31 * b.a33,
                  a32: a.a12 * b.a31 + a.a22 * b.a32 + a.a32 * b.a33,
                  a33: a.a13 * b.a31 + a.a23 * b.a32 + a.a33 * b.a33
                };
              }
              function extract(image, location2) {
                var qToS = quadrilateralToSquare({ x: 3.5, y: 3.5 }, { x: location2.dimension - 3.5, y: 3.5 }, { x: location2.dimension - 6.5, y: location2.dimension - 6.5 }, { x: 3.5, y: location2.dimension - 3.5 });
                var sToQ = squareToQuadrilateral(location2.topLeft, location2.topRight, location2.alignmentPattern, location2.bottomLeft);
                var transform = times(sToQ, qToS);
                var matrix = BitMatrix_1.BitMatrix.createEmpty(location2.dimension, location2.dimension);
                var mappingFunction = function(x2, y2) {
                  var denominator = transform.a13 * x2 + transform.a23 * y2 + transform.a33;
                  return {
                    x: (transform.a11 * x2 + transform.a21 * y2 + transform.a31) / denominator,
                    y: (transform.a12 * x2 + transform.a22 * y2 + transform.a32) / denominator
                  };
                };
                for (var y = 0; y < location2.dimension; y++) {
                  for (var x = 0; x < location2.dimension; x++) {
                    var xValue = x + 0.5;
                    var yValue = y + 0.5;
                    var sourcePixel = mappingFunction(xValue, yValue);
                    matrix.set(x, y, image.get(Math.floor(sourcePixel.x), Math.floor(sourcePixel.y)));
                  }
                }
                return {
                  matrix,
                  mappingFunction
                };
              }
              exports2.extract = extract;
            }),
            /* 12 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              Object.defineProperty(exports2, "__esModule", { value: true });
              var MAX_FINDERPATTERNS_TO_SEARCH = 4;
              var MIN_QUAD_RATIO = 0.5;
              var MAX_QUAD_RATIO = 1.5;
              var distance = function(a, b) {
                return Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2));
              };
              function sum(values) {
                return values.reduce(function(a, b) {
                  return a + b;
                });
              }
              function reorderFinderPatterns(pattern1, pattern2, pattern3) {
                var _a, _b, _c, _d;
                var oneTwoDistance = distance(pattern1, pattern2);
                var twoThreeDistance = distance(pattern2, pattern3);
                var oneThreeDistance = distance(pattern1, pattern3);
                var bottomLeft;
                var topLeft;
                var topRight;
                if (twoThreeDistance >= oneTwoDistance && twoThreeDistance >= oneThreeDistance) {
                  _a = [pattern2, pattern1, pattern3], bottomLeft = _a[0], topLeft = _a[1], topRight = _a[2];
                } else if (oneThreeDistance >= twoThreeDistance && oneThreeDistance >= oneTwoDistance) {
                  _b = [pattern1, pattern2, pattern3], bottomLeft = _b[0], topLeft = _b[1], topRight = _b[2];
                } else {
                  _c = [pattern1, pattern3, pattern2], bottomLeft = _c[0], topLeft = _c[1], topRight = _c[2];
                }
                if ((topRight.x - topLeft.x) * (bottomLeft.y - topLeft.y) - (topRight.y - topLeft.y) * (bottomLeft.x - topLeft.x) < 0) {
                  _d = [topRight, bottomLeft], bottomLeft = _d[0], topRight = _d[1];
                }
                return { bottomLeft, topLeft, topRight };
              }
              function computeDimension(topLeft, topRight, bottomLeft, matrix) {
                var moduleSize = (sum(countBlackWhiteRun(topLeft, bottomLeft, matrix, 5)) / 7 + // Divide by 7 since the ratio is 1:1:3:1:1
                sum(countBlackWhiteRun(topLeft, topRight, matrix, 5)) / 7 + sum(countBlackWhiteRun(bottomLeft, topLeft, matrix, 5)) / 7 + sum(countBlackWhiteRun(topRight, topLeft, matrix, 5)) / 7) / 4;
                if (moduleSize < 1) {
                  throw new Error("Invalid module size");
                }
                var topDimension = Math.round(distance(topLeft, topRight) / moduleSize);
                var sideDimension = Math.round(distance(topLeft, bottomLeft) / moduleSize);
                var dimension = Math.floor((topDimension + sideDimension) / 2) + 7;
                switch (dimension % 4) {
                  case 0:
                    dimension++;
                    break;
                  case 2:
                    dimension--;
                    break;
                }
                return { dimension, moduleSize };
              }
              function countBlackWhiteRunTowardsPoint(origin, end, matrix, length2) {
                var switchPoints = [{ x: Math.floor(origin.x), y: Math.floor(origin.y) }];
                var steep = Math.abs(end.y - origin.y) > Math.abs(end.x - origin.x);
                var fromX;
                var fromY;
                var toX;
                var toY;
                if (steep) {
                  fromX = Math.floor(origin.y);
                  fromY = Math.floor(origin.x);
                  toX = Math.floor(end.y);
                  toY = Math.floor(end.x);
                } else {
                  fromX = Math.floor(origin.x);
                  fromY = Math.floor(origin.y);
                  toX = Math.floor(end.x);
                  toY = Math.floor(end.y);
                }
                var dx = Math.abs(toX - fromX);
                var dy = Math.abs(toY - fromY);
                var error = Math.floor(-dx / 2);
                var xStep = fromX < toX ? 1 : -1;
                var yStep = fromY < toY ? 1 : -1;
                var currentPixel = true;
                for (var x = fromX, y = fromY; x !== toX + xStep; x += xStep) {
                  var realX = steep ? y : x;
                  var realY = steep ? x : y;
                  if (matrix.get(realX, realY) !== currentPixel) {
                    currentPixel = !currentPixel;
                    switchPoints.push({ x: realX, y: realY });
                    if (switchPoints.length === length2 + 1) {
                      break;
                    }
                  }
                  error += dy;
                  if (error > 0) {
                    if (y === toY) {
                      break;
                    }
                    y += yStep;
                    error -= dx;
                  }
                }
                var distances = [];
                for (var i = 0; i < length2; i++) {
                  if (switchPoints[i] && switchPoints[i + 1]) {
                    distances.push(distance(switchPoints[i], switchPoints[i + 1]));
                  } else {
                    distances.push(0);
                  }
                }
                return distances;
              }
              function countBlackWhiteRun(origin, end, matrix, length2) {
                var _a;
                var rise = end.y - origin.y;
                var run = end.x - origin.x;
                var towardsEnd = countBlackWhiteRunTowardsPoint(origin, end, matrix, Math.ceil(length2 / 2));
                var awayFromEnd = countBlackWhiteRunTowardsPoint(origin, { x: origin.x - run, y: origin.y - rise }, matrix, Math.ceil(length2 / 2));
                var middleValue = towardsEnd.shift() + awayFromEnd.shift() - 1;
                return (_a = awayFromEnd.concat(middleValue)).concat.apply(_a, towardsEnd);
              }
              function scoreBlackWhiteRun(sequence, ratios) {
                var averageSize = sum(sequence) / sum(ratios);
                var error = 0;
                ratios.forEach(function(ratio, i) {
                  error += Math.pow(sequence[i] - ratio * averageSize, 2);
                });
                return { averageSize, error };
              }
              function scorePattern(point, ratios, matrix) {
                try {
                  var horizontalRun = countBlackWhiteRun(point, { x: -1, y: point.y }, matrix, ratios.length);
                  var verticalRun = countBlackWhiteRun(point, { x: point.x, y: -1 }, matrix, ratios.length);
                  var topLeftPoint = {
                    x: Math.max(0, point.x - point.y) - 1,
                    y: Math.max(0, point.y - point.x) - 1
                  };
                  var topLeftBottomRightRun = countBlackWhiteRun(point, topLeftPoint, matrix, ratios.length);
                  var bottomLeftPoint = {
                    x: Math.min(matrix.width, point.x + point.y) + 1,
                    y: Math.min(matrix.height, point.y + point.x) + 1
                  };
                  var bottomLeftTopRightRun = countBlackWhiteRun(point, bottomLeftPoint, matrix, ratios.length);
                  var horzError = scoreBlackWhiteRun(horizontalRun, ratios);
                  var vertError = scoreBlackWhiteRun(verticalRun, ratios);
                  var diagDownError = scoreBlackWhiteRun(topLeftBottomRightRun, ratios);
                  var diagUpError = scoreBlackWhiteRun(bottomLeftTopRightRun, ratios);
                  var ratioError = Math.sqrt(horzError.error * horzError.error + vertError.error * vertError.error + diagDownError.error * diagDownError.error + diagUpError.error * diagUpError.error);
                  var avgSize = (horzError.averageSize + vertError.averageSize + diagDownError.averageSize + diagUpError.averageSize) / 4;
                  var sizeError = (Math.pow(horzError.averageSize - avgSize, 2) + Math.pow(vertError.averageSize - avgSize, 2) + Math.pow(diagDownError.averageSize - avgSize, 2) + Math.pow(diagUpError.averageSize - avgSize, 2)) / avgSize;
                  return ratioError + sizeError;
                } catch (_a) {
                  return Infinity;
                }
              }
              function recenterLocation(matrix, p2) {
                var leftX = Math.round(p2.x);
                while (matrix.get(leftX, Math.round(p2.y))) {
                  leftX--;
                }
                var rightX = Math.round(p2.x);
                while (matrix.get(rightX, Math.round(p2.y))) {
                  rightX++;
                }
                var x = (leftX + rightX) / 2;
                var topY = Math.round(p2.y);
                while (matrix.get(Math.round(x), topY)) {
                  topY--;
                }
                var bottomY = Math.round(p2.y);
                while (matrix.get(Math.round(x), bottomY)) {
                  bottomY++;
                }
                var y = (topY + bottomY) / 2;
                return { x, y };
              }
              function locate(matrix) {
                var finderPatternQuads = [];
                var activeFinderPatternQuads = [];
                var alignmentPatternQuads = [];
                var activeAlignmentPatternQuads = [];
                var _loop_1 = function(y2) {
                  var length_1 = 0;
                  var lastBit = false;
                  var scans = [0, 0, 0, 0, 0];
                  var _loop_2 = function(x2) {
                    var v = matrix.get(x2, y2);
                    if (v === lastBit) {
                      length_1++;
                    } else {
                      scans = [scans[1], scans[2], scans[3], scans[4], length_1];
                      length_1 = 1;
                      lastBit = v;
                      var averageFinderPatternBlocksize = sum(scans) / 7;
                      var validFinderPattern = Math.abs(scans[0] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && Math.abs(scans[1] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && Math.abs(scans[2] - 3 * averageFinderPatternBlocksize) < 3 * averageFinderPatternBlocksize && Math.abs(scans[3] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && Math.abs(scans[4] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && !v;
                      var averageAlignmentPatternBlocksize = sum(scans.slice(-3)) / 3;
                      var validAlignmentPattern = Math.abs(scans[2] - averageAlignmentPatternBlocksize) < averageAlignmentPatternBlocksize && Math.abs(scans[3] - averageAlignmentPatternBlocksize) < averageAlignmentPatternBlocksize && Math.abs(scans[4] - averageAlignmentPatternBlocksize) < averageAlignmentPatternBlocksize && v;
                      if (validFinderPattern) {
                        var endX_1 = x2 - scans[3] - scans[4];
                        var startX_1 = endX_1 - scans[2];
                        var line2 = { startX: startX_1, endX: endX_1, y: y2 };
                        var matchingQuads = activeFinderPatternQuads.filter(function(q) {
                          return startX_1 >= q.bottom.startX && startX_1 <= q.bottom.endX || endX_1 >= q.bottom.startX && startX_1 <= q.bottom.endX || startX_1 <= q.bottom.startX && endX_1 >= q.bottom.endX && (scans[2] / (q.bottom.endX - q.bottom.startX) < MAX_QUAD_RATIO && scans[2] / (q.bottom.endX - q.bottom.startX) > MIN_QUAD_RATIO);
                        });
                        if (matchingQuads.length > 0) {
                          matchingQuads[0].bottom = line2;
                        } else {
                          activeFinderPatternQuads.push({ top: line2, bottom: line2 });
                        }
                      }
                      if (validAlignmentPattern) {
                        var endX_2 = x2 - scans[4];
                        var startX_2 = endX_2 - scans[3];
                        var line2 = { startX: startX_2, y: y2, endX: endX_2 };
                        var matchingQuads = activeAlignmentPatternQuads.filter(function(q) {
                          return startX_2 >= q.bottom.startX && startX_2 <= q.bottom.endX || endX_2 >= q.bottom.startX && startX_2 <= q.bottom.endX || startX_2 <= q.bottom.startX && endX_2 >= q.bottom.endX && (scans[2] / (q.bottom.endX - q.bottom.startX) < MAX_QUAD_RATIO && scans[2] / (q.bottom.endX - q.bottom.startX) > MIN_QUAD_RATIO);
                        });
                        if (matchingQuads.length > 0) {
                          matchingQuads[0].bottom = line2;
                        } else {
                          activeAlignmentPatternQuads.push({ top: line2, bottom: line2 });
                        }
                      }
                    }
                  };
                  for (var x = -1; x <= matrix.width; x++) {
                    _loop_2(x);
                  }
                  finderPatternQuads.push.apply(finderPatternQuads, activeFinderPatternQuads.filter(function(q) {
                    return q.bottom.y !== y2 && q.bottom.y - q.top.y >= 2;
                  }));
                  activeFinderPatternQuads = activeFinderPatternQuads.filter(function(q) {
                    return q.bottom.y === y2;
                  });
                  alignmentPatternQuads.push.apply(alignmentPatternQuads, activeAlignmentPatternQuads.filter(function(q) {
                    return q.bottom.y !== y2;
                  }));
                  activeAlignmentPatternQuads = activeAlignmentPatternQuads.filter(function(q) {
                    return q.bottom.y === y2;
                  });
                };
                for (var y = 0; y <= matrix.height; y++) {
                  _loop_1(y);
                }
                finderPatternQuads.push.apply(finderPatternQuads, activeFinderPatternQuads.filter(function(q) {
                  return q.bottom.y - q.top.y >= 2;
                }));
                alignmentPatternQuads.push.apply(alignmentPatternQuads, activeAlignmentPatternQuads);
                var finderPatternGroups = finderPatternQuads.filter(function(q) {
                  return q.bottom.y - q.top.y >= 2;
                }).map(function(q) {
                  var x = (q.top.startX + q.top.endX + q.bottom.startX + q.bottom.endX) / 4;
                  var y2 = (q.top.y + q.bottom.y + 1) / 2;
                  if (!matrix.get(Math.round(x), Math.round(y2))) {
                    return;
                  }
                  var lengths = [q.top.endX - q.top.startX, q.bottom.endX - q.bottom.startX, q.bottom.y - q.top.y + 1];
                  var size = sum(lengths) / lengths.length;
                  var score = scorePattern({ x: Math.round(x), y: Math.round(y2) }, [1, 1, 3, 1, 1], matrix);
                  return { score, x, y: y2, size };
                }).filter(function(q) {
                  return !!q;
                }).sort(function(a, b) {
                  return a.score - b.score;
                }).map(function(point, i, finderPatterns) {
                  if (i > MAX_FINDERPATTERNS_TO_SEARCH) {
                    return null;
                  }
                  var otherPoints = finderPatterns.filter(function(p2, ii) {
                    return i !== ii;
                  }).map(function(p2) {
                    return { x: p2.x, y: p2.y, score: p2.score + Math.pow(p2.size - point.size, 2) / point.size, size: p2.size };
                  }).sort(function(a, b) {
                    return a.score - b.score;
                  });
                  if (otherPoints.length < 2) {
                    return null;
                  }
                  var score = point.score + otherPoints[0].score + otherPoints[1].score;
                  return { points: [point].concat(otherPoints.slice(0, 2)), score };
                }).filter(function(q) {
                  return !!q;
                }).sort(function(a, b) {
                  return a.score - b.score;
                });
                if (finderPatternGroups.length === 0) {
                  return null;
                }
                var _a = reorderFinderPatterns(finderPatternGroups[0].points[0], finderPatternGroups[0].points[1], finderPatternGroups[0].points[2]), topRight = _a.topRight, topLeft = _a.topLeft, bottomLeft = _a.bottomLeft;
                var alignment = findAlignmentPattern(matrix, alignmentPatternQuads, topRight, topLeft, bottomLeft);
                var result = [];
                if (alignment) {
                  result.push({
                    alignmentPattern: { x: alignment.alignmentPattern.x, y: alignment.alignmentPattern.y },
                    bottomLeft: { x: bottomLeft.x, y: bottomLeft.y },
                    dimension: alignment.dimension,
                    topLeft: { x: topLeft.x, y: topLeft.y },
                    topRight: { x: topRight.x, y: topRight.y }
                  });
                }
                var midTopRight = recenterLocation(matrix, topRight);
                var midTopLeft = recenterLocation(matrix, topLeft);
                var midBottomLeft = recenterLocation(matrix, bottomLeft);
                var centeredAlignment = findAlignmentPattern(matrix, alignmentPatternQuads, midTopRight, midTopLeft, midBottomLeft);
                if (centeredAlignment) {
                  result.push({
                    alignmentPattern: { x: centeredAlignment.alignmentPattern.x, y: centeredAlignment.alignmentPattern.y },
                    bottomLeft: { x: midBottomLeft.x, y: midBottomLeft.y },
                    topLeft: { x: midTopLeft.x, y: midTopLeft.y },
                    topRight: { x: midTopRight.x, y: midTopRight.y },
                    dimension: centeredAlignment.dimension
                  });
                }
                if (result.length === 0) {
                  return null;
                }
                return result;
              }
              exports2.locate = locate;
              function findAlignmentPattern(matrix, alignmentPatternQuads, topRight, topLeft, bottomLeft) {
                var _a;
                var dimension;
                var moduleSize;
                try {
                  _a = computeDimension(topLeft, topRight, bottomLeft, matrix), dimension = _a.dimension, moduleSize = _a.moduleSize;
                } catch (e) {
                  return null;
                }
                var bottomRightFinderPattern = {
                  x: topRight.x - topLeft.x + bottomLeft.x,
                  y: topRight.y - topLeft.y + bottomLeft.y
                };
                var modulesBetweenFinderPatterns = (distance(topLeft, bottomLeft) + distance(topLeft, topRight)) / 2 / moduleSize;
                var correctionToTopLeft = 1 - 3 / modulesBetweenFinderPatterns;
                var expectedAlignmentPattern = {
                  x: topLeft.x + correctionToTopLeft * (bottomRightFinderPattern.x - topLeft.x),
                  y: topLeft.y + correctionToTopLeft * (bottomRightFinderPattern.y - topLeft.y)
                };
                var alignmentPatterns = alignmentPatternQuads.map(function(q) {
                  var x = (q.top.startX + q.top.endX + q.bottom.startX + q.bottom.endX) / 4;
                  var y = (q.top.y + q.bottom.y + 1) / 2;
                  if (!matrix.get(Math.floor(x), Math.floor(y))) {
                    return;
                  }
                  var lengths = [q.top.endX - q.top.startX, q.bottom.endX - q.bottom.startX, q.bottom.y - q.top.y + 1];
                  sum(lengths) / lengths.length;
                  var sizeScore = scorePattern({ x: Math.floor(x), y: Math.floor(y) }, [1, 1, 1], matrix);
                  var score = sizeScore + distance({ x, y }, expectedAlignmentPattern);
                  return { x, y, score };
                }).filter(function(v) {
                  return !!v;
                }).sort(function(a, b) {
                  return a.score - b.score;
                });
                var alignmentPattern = modulesBetweenFinderPatterns >= 15 && alignmentPatterns.length ? alignmentPatterns[0] : expectedAlignmentPattern;
                return { alignmentPattern, dimension };
              }
            })
            /******/
          ])["default"]
        );
      });
    })(jsQR$2);
    return jsQR$2.exports;
  }
  var jsQRExports = requireJsQR();
  const jsQR = /* @__PURE__ */ getDefaultExportFromCjs(jsQRExports);
  const LONG_SIDE = 1200;
  const SMALL_SIDE = 480;
  const QUICK_SIDE = 800;
  let detector = null;
  function nativeDetector() {
    detector ??= (async () => {
      const Native = globalThis.BarcodeDetector;
      if (!Native) return null;
      try {
        const formats = await Native.getSupportedFormats?.() ?? [];
        return formats.includes("qr_code") ? new Native() : null;
      } catch {
        return null;
      }
    })();
    return detector;
  }
  function draw(source, width, height, crop, longSide) {
    const area = crop ?? { x: 0, y: 0, width, height };
    const scale = Math.min(1, longSide / Math.max(area.width, area.height));
    const w = Math.max(1, Math.round(area.width * scale));
    const h = Math.max(1, Math.round(area.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, w, h);
    context.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, w, h);
    return context.getImageData(0, 0, w, h);
  }
  function padded(image) {
    const pad = Math.max(8, Math.round(Math.max(image.width, image.height) * 0.05));
    const width = image.width + pad * 2;
    const height = image.height + pad * 2;
    const out = new ImageData(width, height);
    out.data.fill(255);
    for (let y = 0; y < image.height; y += 1) {
      out.data.set(image.data.subarray(y * image.width * 4, (y + 1) * image.width * 4), ((y + pad) * width + pad) * 4);
    }
    return out;
  }
  async function findCodes(source, width, height, options = {}) {
    const native2 = await nativeDetector();
    if (native2) {
      try {
        const image = draw(source, width, height, options.crop, options.quick ? QUICK_SIDE : LONG_SIDE * 2);
        if (image) {
          const found = await native2.detect(image);
          const unique = new Map(found.map((code2) => [code2.rawValue, code2.format]));
          if (unique.size) return [...unique].map(([text2, format2]) => ({ text: text2, format: format2 }));
          if (options.quick) return [];
        }
      } catch {
      }
    }
    const sizes = options.quick ? [QUICK_SIDE] : [LONG_SIDE, SMALL_SIDE];
    for (const side of sizes) {
      const image = draw(source, width, height, options.crop, side);
      if (!image) return [];
      const looked = options.crop ? padded(image) : image;
      const code2 = jsQR(looked.data, looked.width, looked.height, {
        inversionAttempts: options.quick ? "dontInvert" : "attemptBoth"
      });
      if (code2?.data) return [{ text: code2.data, format: "qr_code" }];
      if (Math.max(width, height) <= side) break;
    }
    return [];
  }
  const OPENS = /* @__PURE__ */ new Set(["http:", "https:", "mailto:", "tel:", "sms:"]);
  const BARE_HOST = /^(?:www\.)?[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)*\.[a-z]{2,63}(?:[/:?#]\S*)?$/i;
  function wifiField(body2, key) {
    let at2 = 0;
    while (at2 < body2.length) {
      let end = at2;
      let value = "";
      while (end < body2.length && body2[end] !== ";") {
        if (body2[end] === "\\" && end + 1 < body2.length) {
          value += body2[end + 1];
          end += 2;
        } else {
          value += body2[end];
          end += 1;
        }
      }
      const colon = value.indexOf(":");
      if (colon > 0 && value.slice(0, colon).toUpperCase() === key) return value.slice(colon + 1);
      at2 = end + 1;
    }
    return null;
  }
  function opensUnseen(reading) {
    return reading.kind === "link" && /^https?:/.test(reading.href) && reading.warnings.length === 0;
  }
  function readCode(raw) {
    const text2 = raw.trim();
    if (/^WIFI:/i.test(text2)) {
      const body2 = text2.slice(5);
      const ssid = wifiField(body2, "S");
      if (ssid !== null) {
        return {
          kind: "wifi",
          ssid,
          password: wifiField(body2, "P") ?? "",
          security: (wifiField(body2, "T") ?? "").toUpperCase() || "nopass",
          hidden: (wifiField(body2, "H") ?? "").toLowerCase() === "true"
        };
      }
    }
    if (/\s/.test(text2)) return { kind: "text", text: text2 };
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(text2)?.[1]?.toLowerCase();
    const explicit = scheme !== void 0 && (text2.includes("://") || OPENS.has(`${scheme}:`));
    let candidate2 = text2;
    if (!explicit && BARE_HOST.test(text2)) candidate2 = `https://${text2}`;
    else if (!scheme) return { kind: "text", text: text2 };
    let url;
    try {
      url = new URL(candidate2);
    } catch {
      return { kind: "text", text: text2 };
    }
    if (!OPENS.has(url.protocol)) return { kind: "text", text: text2, scheme: url.protocol.slice(0, -1) };
    const warnings = [];
    const web = url.protocol === "http:" || url.protocol === "https:";
    if (web) {
      if (url.username || url.password) warnings.push("credentials");
      if (url.hostname.split(".").some((label) => label.startsWith("xn--"))) warnings.push("punycode");
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) || url.hostname.startsWith("[")) warnings.push("ip");
      if (url.protocol === "http:") warnings.push("insecure");
    }
    return {
      kind: "link",
      href: url.href,
      host: web ? url.host : url.href.slice(url.protocol.length).split("?")[0] ?? "",
      warnings
    };
  }
  const AD_WORDS = /* @__PURE__ */ new Set([
    "ad",
    "ads",
    "adv",
    "advert",
    "adverts",
    "advertisement",
    "advertising",
    "adsense",
    "adsbygoogle",
    "adbox",
    "adslot",
    "adunit",
    "adfox",
    "adriver",
    "sponsored",
    "reklama",
    "taboola",
    "outbrain",
    "mgid"
  ]);
  const ABOUT_WORDS = /* @__PURE__ */ new Set(["no", "non", "not", "has", "with", "without", "hide", "remove", "after", "before"]);
  const AD_PREFIX = /^(google_ads_|div-gpt-ad|yandex_rtb|adfox_|begun)/i;
  function namesAnAd(name) {
    if (AD_PREFIX.test(name)) return true;
    const words = name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase().split(/[^a-z]+/).filter(Boolean);
    return words.some((word) => AD_WORDS.has(word)) && !words.some((word) => ABOUT_WORDS.has(word));
  }
  const AD_HOSTS = [
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "an.yandex.ru",
    "yabs.yandex.ru",
    "adfox.ru",
    "adriver.ru",
    "taboola.com",
    "outbrain.com",
    "criteo.com",
    "criteo.net",
    "adnxs.com",
    "amazon-adsystem.com",
    "mgid.com",
    "exoclick.com",
    "exosrv.com",
    "juicyads.com",
    "trafficjunky.net",
    "propellerads.com",
    "adsterra.com",
    "popads.net"
  ];
  function isAdAddress(address) {
    try {
      const host2 = new URL(address).hostname;
      return AD_HOSTS.some((known) => host2 === known || host2.endsWith(`.${known}`));
    } catch {
      return false;
    }
  }
  const BANNERS = [
    [300, 250],
    [336, 280],
    [728, 90],
    [970, 90],
    [970, 250],
    [468, 60],
    [320, 50],
    [320, 100],
    [160, 600],
    [300, 600],
    [120, 600]
  ];
  function isBannerShape(width, height) {
    if (height > 0 && width / height >= 3) return true;
    return BANNERS.some(([w, h]) => Math.abs(w - width) <= 1 && Math.abs(h - height) <= 1);
  }
  function leavesSite(href, page) {
    const site = (host2) => {
      const labels = host2.split(".");
      const short = labels.length > 2 && (labels[labels.length - 2] ?? "").length <= 3;
      return labels.slice(short ? -3 : -2).join(".");
    };
    try {
      const to = new URL(href, page);
      if (!/^https?:$/.test(to.protocol)) return false;
      return site(to.hostname) !== site(new URL(page).hostname);
    } catch {
      return false;
    }
  }
  function parentOf(element) {
    if (element.parentElement) return element.parentElement;
    const root = element.getRootNode();
    return root instanceof ShadowRoot ? root.host : null;
  }
  function holds(outer, inner) {
    for (let node = inner; node; node = parentOf(node)) if (node === outer) return true;
    return false;
  }
  const HUGS = 3;
  const BAR = 0.35;
  const AVATAR_PX = 250;
  function judge(target) {
    const { element } = target;
    const box = element.getBoundingClientRect();
    const area = box.width * box.height;
    const short = Math.min(box.width, box.height);
    let ad = isAdAddress(target.url);
    let furniture = false;
    if (short <= AVATAR_PX && Math.abs(box.width - box.height) <= 2) {
      const radius = window.getComputedStyle(element).borderTopLeftRadius;
      const size = Number.parseFloat(radius);
      furniture = radius.includes("%") ? size >= 45 : size >= short * 0.45;
    }
    for (let node = element; node && node !== document.body && node !== document.documentElement; node = parentOf(node)) {
      const around = node.getBoundingClientRect();
      if (!ad && around.width * around.height <= area * HUGS) {
        ad = [node.id, ...node.classList].some((name) => name !== "" && namesAnAd(name)) || node.hasAttribute("data-ad-slot") || node.hasAttribute("data-ad-client") || node.hasAttribute("data-google-query-id") || /^(advertisement|реклама)$/i.test((node.getAttribute("aria-label") ?? "").trim());
      }
      if (!ad && node instanceof HTMLAnchorElement && node.href) {
        ad = node.relList.contains("sponsored") || isAdAddress(node.href) || isBannerShape(box.width, box.height) && leavesSite(node.href, window.location.href);
      }
      if (!furniture) {
        const role = node.getAttribute("role");
        const position = window.getComputedStyle(node).position;
        furniture = node.tagName === "NAV" || role === "navigation" || role === "toolbar" || (position === "fixed" || position === "sticky") && (around.height < window.innerHeight * BAR || // A layer drawn over the whole page that no pointer can touch: a
        // devtools highlighter, a snow effect. Outranked while anything
        // pointable is in view, which is no longer a given.
        target.kind === "canvas" && !target.pointable);
      }
      if (ad && furniture) break;
    }
    return { ad, furniture };
  }
  const JUDGED_MS = 2e3;
  const judged = /* @__PURE__ */ new WeakMap();
  function judgementOf(target) {
    const now = Date.now();
    const known = judged.get(target.element);
    if (known && known.url === target.url && now - known.at < JUDGED_MS) return known;
    const fresh = { ...judge(target), url: target.url, at: now };
    judged.set(target.element, fresh);
    return fresh;
  }
  function stackAt(x, y, ours) {
    const read = (root, seen) => {
      const out = [];
      for (const element of root.elementsFromPoint(x, y)) {
        if (seen.has(element) || ours(element)) continue;
        seen.add(element);
        if (element.shadowRoot) out.push(...read(element.shadowRoot, seen));
        out.push(element);
      }
      return out;
    };
    return read(document, /* @__PURE__ */ new Set());
  }
  function covers$1(element) {
    if (/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(element.tagName)) {
      return Number(window.getComputedStyle(element).opacity) > 0.5;
    }
    const style = window.getComputedStyle(element);
    if (Number(style.opacity) <= 0.5) return false;
    const colour = style.backgroundColor;
    if (colour === "transparent") return false;
    const alpha = (colour.startsWith("rgba") ? /,\s*([\d.]+)\)$/ : /\/\s*([\d.]+)\)$/).exec(colour);
    return Number(alpha?.[1] ?? 1) > 0.5;
  }
  function isShowing(target, part, ours) {
    const { element } = target;
    if (typeof element.checkVisibility === "function" && !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
      return false;
    }
    if (!target.pointable) return true;
    let clear = 0;
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const stack2 = stackAt(part.left + part.width * fx, part.top + part.height * fy, ours);
      const at2 = stack2.indexOf(element);
      if (at2 < 0) continue;
      if (stack2.slice(0, at2).some((above) => !holds(element, above) && covers$1(above))) continue;
      clear += 1;
      if (clear === 2) return true;
    }
    return false;
  }
  const CONTROLS = 'a[href],button,input,select,textarea,summary,label,[role="button"],[role="link"],[role="menuitem"],[role="tab"],[role="checkbox"],[role="switch"],[role="slider"],[onclick],[contenteditable="true"]';
  const SMALL_CONTROL_PX = 100;
  const OWN_SHARE = 0.25;
  function wouldCover(row2, target, part, ours) {
    const limit = part.width * part.height * OWN_SHARE;
    const seen = /* @__PURE__ */ new Map();
    const inTheWay = (element) => {
      const known = seen.get(element);
      if (known !== void 0) return known;
      const box = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      const control = element.matches(CONTROLS) || style.cursor === "pointer" && box.width <= SMALL_CONTROL_PX && box.height <= SMALL_CONTROL_PX;
      const bar = (style.position === "fixed" || style.position === "sticky") && box.height < window.innerHeight * BAR;
      const answer = bar || control && box.width * box.height <= limit;
      seen.set(element, answer);
      return answer;
    };
    for (const fx of [0.1, 0.5, 0.9]) {
      for (const fy of [0.15, 0.85]) {
        const top2 = stackAt(row2.left + row2.width * fx, row2.top + row2.height * fy, ours)[0];
        for (let node = top2 ?? null; node && !holds(node, target.element); node = parentOf(node)) {
          if (inTheWay(node)) return true;
        }
      }
    }
    return false;
  }
  function spotsFrom(corner) {
    const across = (c) => `${c[0]}${c[1] === "l" ? "r" : "l"}`;
    const opposite = (c) => `${c[0] === "t" ? "b" : "t"}${c[1]}`;
    return [
      ...[corner, across(corner), opposite(corner), opposite(across(corner))].map((c) => ({ corner: c, along: 0 })),
      ...[0.25, 0.5, 0.75].map((along) => ({ corner, along }))
    ];
  }
  function anchorFor(spot, part) {
    const skipped = part.height * spot.along;
    return {
      left: part.left,
      width: part.width,
      top: spot.corner[0] === "t" ? part.top + skipped : part.top,
      height: part.height - skipped
    };
  }
  const CLUSTER_INFO_ENDPOINT = "https://lensfrontend-pa.googleapis.com/v1/gsessionid";
  const RESULTS_URL = "https://www.google.com/search";
  const SESSION_LIFETIME_MS = 1800 * 1e3;
  const SESSION_MARGIN_MS = 60 * 1e3;
  const COORDINATE_NORMALIZED = 1;
  const INTERACTION_TAP = 1;
  const INTERACTION_REGION_SEARCH = 4;
  function randomBytes(n) {
    const out = new Uint8Array(n);
    crypto.getRandomValues(out);
    return out;
  }
  function writeRequestId(w, id, routingInfo) {
    w.int(F.LensOverlayRequestId.uuid, id.uuid).int(F.LensOverlayRequestId.sequenceId, id.sequenceId).int(F.LensOverlayRequestId.imageSequenceId, id.imageSequenceId).bytes(F.LensOverlayRequestId.analyticsId, id.analyticsId).int(F.LensOverlayRequestId.longContextId, 1).bytes(F.LensOverlayRequestId.routingInfo, routingInfo ?? void 0).int(F.LensOverlayRequestId.timeUsec, BigInt(Date.now()) * 1000n).int(F.LensOverlayRequestId.contextId, id.contextId);
  }
  function base64Url(data) {
    let binary = "";
    for (const byte of data) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function post(url, body2, settings) {
    const response = await getTransport().post({
      url,
      headers: { "Content-Type": "application/x-protobuf", "X-Goog-Api-Key": settings.apiKey },
      body: body2,
      timeoutMs: settings.timeoutMs
    });
    return decode(response.bytes);
  }
  async function openSession(settings) {
    const body2 = writer().int(F.LensOverlayServerClusterInfoRequest.enableSearchSessionId, 1).int(F.LensOverlayServerClusterInfoRequest.surface, SURFACE_CHROMIUM).int(F.LensOverlayServerClusterInfoRequest.platform, PLATFORM_WEB).sub(
      F.LensOverlayServerClusterInfoRequest.renderingContext,
      (r) => r.int(F.RenderingContext.renderingEnvironment, RENDERING_ENV_LENS_OVERLAY)
    ).finish();
    const response = await post(CLUSTER_INFO_ENDPOINT, body2, settings);
    const ids = {
      serverSessionId: text$1(response, F.LensOverlayServerClusterInfoResponse.serverSessionId),
      searchSessionId: text$1(response, F.LensOverlayServerClusterInfoResponse.searchSessionId),
      routingInfo: bytes(response, F.LensOverlayServerClusterInfoResponse.routingInfo),
      openedAt: Date.now()
    };
    if (!ids.serverSessionId || !ids.searchSessionId) {
      throw new Error("Lens did not open a search session");
    }
    return ids;
  }
  function parseObjects(raw) {
    const objects = sub(decode(raw), F.LensOverlayServerResponse.objectsResponse);
    return subs(objects, F.LensOverlayObjectsResponse.overlayObjects).map((object) => ({
      id: text$1(object, F.OverlayObject.id),
      geometry: parseGeometry(sub(object, F.OverlayObject.geometry))
    })).filter((object) => object.id);
  }
  function writeBox(w, box) {
    w.float(F.CenterRotatedBox.centerX, box.cx).float(F.CenterRotatedBox.centerY, box.cy).float(F.CenterRotatedBox.width, box.w).float(F.CenterRotatedBox.height, box.h).int(F.CenterRotatedBox.coordinateType, COORDINATE_NORMALIZED);
  }
  const WHOLE = { cx: 0.5, cy: 0.5, w: 1, h: 1 };
  function clampBox(box) {
    const x0 = Math.max(0, box.cx - box.w / 2);
    const y0 = Math.max(0, box.cy - box.h / 2);
    const x1 = Math.min(1, box.cx + box.w / 2);
    const y1 = Math.min(1, box.cy + box.h / 2);
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
  }
  function buildSearchUrl(searchSessionId, vsrid, options = {}) {
    const mode = options.mode ?? "visual";
    const query = options.text?.trim() ?? "";
    const multimodal = Boolean(query) || mode === "ai";
    const udm = mode === "ai" ? "50" : multimodal ? "24" : "26";
    const params = new URLSearchParams({
      q: query,
      lns_mode: multimodal ? "mu" : "un",
      lns_fp: "1",
      lns_surface: "42",
      gsessionid: searchSessionId,
      udm,
      vsrid,
      source: "chrome.cr.ctxi"
    });
    if (options.uiLanguage) params.set("hl", options.uiLanguage);
    if (options.dark !== void 0) params.set("cs", options.dark ? "1" : "0");
    return `${RESULTS_URL}?${params.toString()}`;
  }
  function textSearchUrl(words, options = {}) {
    const params = new URLSearchParams({ q: words.trim(), lns_fp: "1", lns_mode: "text", lns_surface: "42" });
    if (options.uiLanguage) params.set("hl", options.uiLanguage);
    if (options.dark !== void 0) params.set("cs", options.dark ? "1" : "0");
    return `${RESULTS_URL}?${params.toString()}`;
  }
  class ImageSearch {
    constructor(image, settings) {
      this.image = image;
      this.settings = settings;
    }
    image;
    settings;
    /** The objects Lens detected, normalised to the picture. */
    objects = [];
    /** OCR from the same upload; a search asks for no translation. */
    result = { contentLanguage: "", ocr: [], blocks: [] };
    ids = null;
    uuid = randomUuid();
    contextId = randomUuid();
    sequence = 0;
    /**
     * Every request goes through this chain, one at a time. The sequence numbers
     * are a counter, and two searches interleaving their requests would number
     * them 2,3,4,5 in the wrong order - or, on an expired session, both reopen it.
     */
    queue = Promise.resolve();
    static async upload(image, settings) {
      const search = new ImageSearch(image, settings);
      await search.start();
      return search;
    }
    /** Whether the session behind this upload is still good. */
    get fresh() {
      return Boolean(this.ids) && Date.now() - (this.ids?.openedAt ?? 0) < SESSION_LIFETIME_MS - SESSION_MARGIN_MS;
    }
    static endpoint(ids) {
      return `${LENS_ENDPOINT}?gsessionid=${encodeURIComponent(ids.serverSessionId)}`;
    }
    nextId(analyticsId) {
      this.sequence += 1;
      return {
        uuid: this.uuid,
        sequenceId: this.sequence,
        imageSequenceId: 1,
        analyticsId,
        contextId: this.contextId
      };
    }
    /**
     * Open a session and upload the picture into it.
     *
     * Nothing is kept until the upload has succeeded: a session whose upload
     * failed has no picture in it, and searching it would mint URLs that show
     * nothing.
     */
    async start() {
      const ids = await openSession(this.settings);
      const uuid = randomUuid();
      const contextId = randomUuid();
      const id = { uuid, sequenceId: 1, imageSequenceId: 1, analyticsId: randomBytes(16), contextId };
      const routing = ids.routingInfo;
      const body2 = writer().sub(F.LensOverlayServerRequest.objectsRequest, (objects) => {
        objects.sub(F.LensOverlayObjectsRequest.requestContext, (ctx) => {
          ctx.sub(F.LensOverlayRequestContext.requestId, (w) => writeRequestId(w, id, routing));
          ctx.sub(
            F.LensOverlayRequestContext.clientContext,
            (client) => writeClientContext(client, this.settings, false)
          );
        });
        objects.sub(F.LensOverlayObjectsRequest.imageData, (data) => writeImageData(data, this.image));
      }).finish();
      const response = await getTransport().post({
        url: ImageSearch.endpoint(ids),
        headers: { "Content-Type": "application/x-protobuf", "X-Goog-Api-Key": this.settings.apiKey },
        body: body2,
        timeoutMs: this.settings.timeoutMs
      });
      const result = parseResponse(response.bytes);
      this.result = result;
      this.objects = parseObjects(response.bytes);
      this.ids = ids;
      this.uuid = uuid;
      this.contextId = contextId;
      this.sequence = 1;
    }
    /**
     * Describe a selection to Lens and return the results URL for it.
     *
     * Chrome builds the URL as soon as the interaction is *sent*, but the page
     * resolves `vsrid` against the interaction, so this waits for the answer:
     * opening the page first would race the request it names.
     */
    search(selection, options = {}) {
      const run = this.queue.then(() => this.searchNow(selection, options));
      this.queue = run.catch(() => void 0);
      return run;
    }
    async searchNow(selection, options) {
      if (!this.fresh) await this.start();
      const ids = this.ids;
      if (!ids) throw new Error("Lens did not open a search session");
      const analytics = randomBytes(16);
      const interactionId = this.nextId(analytics);
      const routing = ids.routingInfo;
      const query = options.text?.trim() ?? "";
      const body2 = writer().sub(F.LensOverlayServerRequest.interactionRequest, (interaction) => {
        interaction.sub(F.LensOverlayInteractionRequest.requestContext, (ctx) => {
          ctx.sub(F.LensOverlayRequestContext.requestId, (w) => writeRequestId(w, interactionId, routing));
          ctx.sub(
            F.LensOverlayRequestContext.clientContext,
            (client) => writeClientContext(client, this.settings, false)
          );
        });
        interaction.sub(F.LensOverlayInteractionRequest.interactionRequestMetadata, (meta) => {
          if (selection.kind === "object") {
            meta.int(F.LensOverlayInteractionRequestMetadata.type, INTERACTION_TAP);
            meta.sub(
              F.LensOverlayInteractionRequestMetadata.selectionMetadata,
              (s) => s.sub(
                F.LensOverlayInteractionRequestMetadata_SelectionMetadata.object,
                (o) => o.str(F.LensOverlayInteractionRequestMetadata_SelectionMetadata_Object.objectId, selection.id)
              )
            );
          } else {
            const box = selection.kind === "region" ? clampBox(selection.box) : WHOLE;
            meta.int(F.LensOverlayInteractionRequestMetadata.type, INTERACTION_REGION_SEARCH);
            meta.sub(
              F.LensOverlayInteractionRequestMetadata.selectionMetadata,
              (s) => s.sub(
                F.LensOverlayInteractionRequestMetadata_SelectionMetadata.region,
                (r) => r.sub(F.LensOverlayInteractionRequestMetadata_SelectionMetadata_Region.region, (b) => writeBox(b, box))
              )
            );
          }
          if (query) {
            meta.sub(
              F.LensOverlayInteractionRequestMetadata.queryMetadata,
              (q) => q.sub(
                F.LensOverlayInteractionRequestMetadata_QueryMetadata.textQuery,
                (t2) => t2.str(F.TextQuery.query, query)
              )
            );
          }
        });
        if (selection.kind !== "object") {
          const box = selection.kind === "region" ? clampBox(selection.box) : WHOLE;
          const crop = selection.kind === "region" && selection.crop ? selection.crop : null;
          interaction.sub(F.LensOverlayInteractionRequest.imageCrop, (c) => {
            c.sub(
              F.ImageCrop.image,
              (img) => img.bytes(F.ClientImage.imageContent, crop ? crop.bytes : this.image.imageBytes)
            );
            c.sub(F.ImageCrop.zoomedCrop, (z) => {
              z.sub(F.ZoomedCrop.crop, (b) => writeBox(b, box));
              z.int(F.ZoomedCrop.parentWidth, this.image.width).int(F.ZoomedCrop.parentHeight, this.image.height).float(F.ZoomedCrop.zoom, 1);
            });
          });
        }
      }).finish();
      const response = await getTransport().post({
        url: ImageSearch.endpoint(ids),
        headers: { "Content-Type": "application/x-protobuf", "X-Goog-Api-Key": this.settings.apiKey },
        body: body2,
        timeoutMs: this.settings.timeoutMs
      });
      const error = sub(decode(response.bytes), F.LensOverlayServerResponse.error);
      const errorType = error ? num(error, F.LensOverlayServerError.errorType) : 0;
      if (errorType) throw new Error(`Lens returned server error type ${errorType}`);
      const urlId = this.nextId(analytics);
      const vsrid = base64Url(requestIdBytes(urlId, routing));
      return buildSearchUrl(ids.searchSessionId, vsrid, options);
    }
  }
  function requestIdBytes(id, routingInfo) {
    const w = writer();
    writeRequestId(w, id, routingInfo);
    return w.finish();
  }
  function translationText(result) {
    return result.blocks.map((block2) => block2.translation.trim()).filter(Boolean).join("\n\n");
  }
  function ocrText(result) {
    return result.ocr.map(
      (paragraph) => paragraph.lines.map((line2) => line2.text.trim()).filter(Boolean).join("\n")
    ).filter(Boolean).join("\n\n");
  }
  const SCALE_MIN = 0.3;
  const SCALE_MAX = 3;
  const OFFSET_MAX = 1;
  const HEX = /^#[0-9a-f]{6}$/i;
  const clamp$2 = (value, low, high) => Math.min(high, Math.max(low, value));
  function cleanEdit(edit) {
    if (!edit) return null;
    if (edit.original) return { original: true };
    const out = {};
    if (typeof edit.text === "string") out.text = edit.text.slice(0, 2e3);
    if (typeof edit.scale === "number" && Number.isFinite(edit.scale)) {
      const scale = clamp$2(edit.scale, SCALE_MIN, SCALE_MAX);
      if (Math.abs(scale - 1) > 5e-3) out.scale = Math.round(scale * 100) / 100;
    }
    if (typeof edit.color === "string" && HEX.test(edit.color)) out.color = edit.color.toLowerCase();
    if (typeof edit.outline === "string" && HEX.test(edit.outline)) out.outline = edit.outline.toLowerCase();
    for (const axis of ["dx", "dy"]) {
      const value = edit[axis];
      if (typeof value === "number" && Number.isFinite(value) && Math.abs(value) > 5e-4) {
        out[axis] = Math.round(clamp$2(value, -OFFSET_MAX, OFFSET_MAX) * 1e4) / 1e4;
      }
    }
    if (edit.hidden) out.hidden = true;
    return Object.keys(out).length ? out : null;
  }
  function cleanEdits(edits, blocks) {
    if (!edits || typeof edits !== "object") return void 0;
    const out = {};
    for (const [key, value] of Object.entries(edits)) {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= blocks) continue;
      const edit = cleanEdit(value);
      if (edit) out[index] = edit;
    }
    return Object.keys(out).length ? out : void 0;
  }
  const resets = (edit) => Boolean(edit && (edit.text !== void 0 || edit.scale !== void 0 || edit.dx || edit.dy));
  function editsTag(edits) {
    if (!edits) return "";
    const keys = Object.keys(edits).sort((a, b) => Number(a) - Number(b));
    if (!keys.length) return "";
    return `|e=${JSON.stringify(keys.map((key) => [key, edits[Number(key)]]))}`;
  }
  const argbToHex = (value) => `#${(value & 16777215).toString(16).padStart(6, "0")}`;
  const DB_NAME = "lens-translate";
  const DB_VERSION = 3;
  const RESPONSES = "responses";
  const META = "meta";
  const FACES = "faces";
  const faceBytes = (record) => record.gray.byteLength + record.marks.reduce((sum, mark) => sum + mark.gray.byteLength + 32, 0);
  let open$1 = null;
  function database() {
    if (open$1) return open$1;
    open$1 = new Promise((resolve2) => {
      let request2;
      try {
        request2 = indexedDB.open(DB_NAME, DB_VERSION);
      } catch {
        resolve2(null);
        return;
      }
      request2.onupgradeneeded = (event) => {
        const oldVersion = event.oldVersion;
        const db = request2.result;
        if (oldVersion < 2) {
          if (db.objectStoreNames.contains(RESPONSES)) db.deleteObjectStore(RESPONSES);
          if (db.objectStoreNames.contains(META)) db.deleteObjectStore(META);
        }
        if (!db.objectStoreNames.contains(RESPONSES)) db.createObjectStore(RESPONSES, { keyPath: "key" });
        if (!db.objectStoreNames.contains(META)) {
          db.createObjectStore(META, { keyPath: "key" }).createIndex("used", "used");
        }
        if (!db.objectStoreNames.contains(FACES)) db.createObjectStore(FACES, { keyPath: "key" });
      };
      request2.onsuccess = () => {
        const db = request2.result;
        db.onversionchange = () => {
          db.close();
          open$1 = null;
        };
        resolve2(db);
      };
      request2.onerror = () => resolve2(null);
      request2.onblocked = () => resolve2(null);
    });
    return open$1;
  }
  function transact(mode, stores, body2) {
    return database().then(
      (db) => new Promise((resolve2) => {
        if (!db) {
          resolve2(false);
          return;
        }
        try {
          const tx = db.transaction(stores, mode);
          tx.oncomplete = () => resolve2(true);
          tx.onabort = () => resolve2(false);
          tx.onerror = () => resolve2(false);
          body2(tx);
        } catch {
          resolve2(false);
        }
      })
    );
  }
  const languagesOf = (settings) => [settings.targetLang, settings.sourceLang, settings.ocrLang].join("|");
  const entryKey = (hash, settings) => `${hash}\0${languagesOf(settings)}`;
  function weigh$1(result) {
    let bytes2 = 0;
    for (const block2 of result.blocks) {
      bytes2 += block2.translation.length * 2;
      for (const line2 of block2.lines) bytes2 += line2.background?.bytes.byteLength ?? 0;
    }
    return bytes2;
  }
  const TOUCH_INTERVAL_MS = 6e4;
  const lastTouched = /* @__PURE__ */ new Map();
  async function readEntry(key) {
    let entry;
    await transact("readonly", [RESPONSES], (tx) => {
      const request2 = tx.objectStore(RESPONSES).get(key);
      request2.onsuccess = () => {
        entry = request2.result;
      };
    });
    return entry && !ocrOnly(entry.result) ? entry : void 0;
  }
  const keyOfResult = /* @__PURE__ */ new WeakMap();
  const askOf = (settings, tag) => `${languagesOf(settings)}\0${tag}`;
  let nearIndex = null;
  let nearRead = 0;
  const NEAR_TTL_MS = 6e4;
  async function nearCandidates() {
    if (!nearIndex || Date.now() - nearRead > NEAR_TTL_MS) {
      nearIndex = (await stored()).filter((meta) => meta.near);
      nearRead = Date.now();
    }
    return nearIndex;
  }
  const NEAR_READS = 4;
  async function findNear(near, settings) {
    const ask = askOf(settings, near.tag);
    const found = (await nearCandidates()).filter(
      (meta) => meta.near.ask === ask && reusable(meta.near.size, near.size) && candidate(near.face, meta.near)
    ).sort((a, b) => b.near.size - a.near.size).slice(0, NEAR_READS);
    for (const meta of found) {
      let record;
      await transact("readonly", [FACES], (tx) => {
        const request2 = tx.objectStore(FACES).get(meta.key);
        request2.onsuccess = () => {
          record = request2.result;
        };
      });
      if (!record?.gray || !record.marks?.length) continue;
      if (!sameFrame(near.face, { gray: record.gray, coarse: meta.near.coarse, aspect: meta.near.aspect })) continue;
      const strips = near.sample(record.marks.map((mark) => mark.box));
      const smaller = record.width * record.height < near.width * near.height ? { width: record.width, height: record.height } : { width: near.width, height: near.height };
      if (linesAgree(record.marks, strips, smaller)) return meta.key;
    }
    return null;
  }
  async function getStored(hash, settings, near) {
    if (!hash || !settings.persistCache) return null;
    let key = entryKey(hash, settings);
    let entry = await readEntry(key);
    if (!entry && near) {
      const other = await findNear(near, settings);
      if (other) {
        key = other;
        entry = await readEntry(key);
      }
    }
    if (!entry) return null;
    const edits = cleanEdits(entry.result.edits, entry.result.blocks?.length ?? 0);
    if (edits) entry.result.edits = edits;
    else delete entry.result.edits;
    keyOfResult.set(entry.result, key);
    const now = Date.now();
    if (now - (lastTouched.get(key) ?? 0) >= TOUCH_INTERVAL_MS) {
      lastTouched.set(key, now);
      const meta = { key, used: now, bytes: entry.bytes };
      void transact("readwrite", [META], (tx) => {
        tx.objectStore(META).put(meta);
      });
    }
    return entry.result;
  }
  let total = null;
  let writesSinceCount = 0;
  const RECOUNT_EVERY = 50;
  async function stored() {
    let all2 = [];
    await transact("readonly", [META], (tx) => {
      const request2 = tx.objectStore(META).getAll();
      request2.onsuccess = () => {
        all2 = request2.result;
      };
    });
    return all2;
  }
  const budgetOf = (settings) => settings.storeBytes ?? settings.cacheBytes;
  async function putStored(hash, result, settings, near) {
    const budget = budgetOf(settings);
    if (!hash || !settings.persistCache || budget <= 0 || ocrOnly(result)) return;
    let face = null;
    if (near) {
      const boxes = markBoxes(result.ocr);
      const strips = boxes.length ? near.sample(boxes) : [];
      if (strips.length === boxes.length && boxes.length) {
        face = {
          key: "",
          gray: near.face.gray,
          width: near.width,
          height: near.height,
          marks: boxes.map((box, i) => ({ box, gray: strips[i] }))
        };
      }
    }
    const bytes2 = weigh$1(result) + (face ? faceBytes(face) : 0);
    if (bytes2 > budget) return;
    const key = entryKey(hash, settings);
    const now = Date.now();
    const entry = { key, hash, languages: languagesOf(settings), result, bytes: bytes2 };
    let delta = bytes2;
    const meta = { key, used: now, bytes: bytes2 };
    if (near && face) {
      meta.near = {
        ask: askOf(settings, near.tag),
        aspect: near.face.aspect,
        coarse: near.face.coarse,
        size: near.size
      };
    }
    const written = await transact("readwrite", [RESPONSES, META, FACES], (tx) => {
      const metas = tx.objectStore(META);
      const previous = metas.get(key);
      previous.onsuccess = () => {
        delta = bytes2 - (previous.result?.bytes ?? 0);
        tx.objectStore(RESPONSES).put(entry);
        metas.put(meta);
        if (face) tx.objectStore(FACES).put({ ...face, key });
        else tx.objectStore(FACES).delete(key);
      };
    });
    if (!written) return;
    keyOfResult.set(result, key);
    if (nearIndex) nearIndex = [...nearIndex.filter((m) => m.key !== key), ...meta.near ? [meta] : []];
    lastTouched.set(key, now);
    writesSinceCount += 1;
    if (writesSinceCount >= RECOUNT_EVERY) total = null;
    if (total !== null) total += delta;
    await evict$1(budget);
  }
  async function evict$1(budget) {
    if (total === null) {
      total = (await stored()).reduce((sum, meta) => sum + meta.bytes, 0);
      writesSinceCount = 0;
    }
    if (total <= budget) return;
    let remaining = total;
    const done = await transact("readwrite", [RESPONSES, META, FACES], (tx) => {
      const metas = tx.objectStore(META);
      const responses = tx.objectStore(RESPONSES);
      const faces = tx.objectStore(FACES);
      const cursor = metas.index("used").openCursor();
      cursor.onsuccess = () => {
        const at2 = cursor.result;
        if (!at2 || remaining <= budget) return;
        const meta = at2.value;
        remaining -= meta.bytes;
        responses.delete(meta.key);
        faces.delete(meta.key);
        lastTouched.delete(meta.key);
        at2.delete();
        at2.continue();
      };
    });
    total = done ? remaining : null;
    nearIndex = null;
  }
  async function putEdits(result) {
    const key = keyOfResult.get(result);
    if (!key) return false;
    const entry = await readEntry(key);
    if (!entry) return false;
    if (result.edits) entry.result.edits = result.edits;
    else delete entry.result.edits;
    return transact("readwrite", [RESPONSES], (tx) => {
      tx.objectStore(RESPONSES).put(entry);
    });
  }
  async function clearStored() {
    await transact("readwrite", [RESPONSES, META, FACES], (tx) => {
      tx.objectStore(RESPONSES).clear();
      tx.objectStore(META).clear();
      tx.objectStore(FACES).clear();
    });
    lastTouched.clear();
    nearIndex = null;
    total = 0;
    writesSinceCount = 0;
  }
  async function storedStats() {
    const all2 = await stored();
    return { entries: all2.length, bytes: all2.reduce((sum, meta) => sum + meta.bytes, 0) };
  }
  const WritingDirection = {
    LeftToRight: 0,
    RightToLeft: 1,
    TopToBottom: 2
  };
  const Alignment = {
    Left: 0,
    Right: 1,
    Center: 2
  };
  const MIN_FONT_SIZE = 3;
  const MAX_FONT_SIZE = 150;
  const OUTLINE_RATIO = 0.02;
  const RTL_LANGS = /* @__PURE__ */ new Set([
    "ar",
    "bal",
    "ckb",
    "dv",
    "fa",
    "he",
    "iw",
    "ji",
    "ks",
    "ps",
    "sd",
    "ug",
    "ur",
    "yi"
  ]);
  const CJK_LANGS = /* @__PURE__ */ new Set(["ja", "zh", "ko", "yue"]);
  const DEG$1 = Math.PI / 180;
  let measureCtx;
  function measurer() {
    if (measureCtx === void 0) {
      measureCtx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    }
    return measureCtx;
  }
  function fontOf(px2, family, weight = 400) {
    return weight === 400 ? `${px2}px ${family}` : `${weight} ${px2}px ${family}`;
  }
  const baseLang = (tag) => tag.split("-")[0]?.toLowerCase() ?? "";
  function fitFontSize(str, boxWidth, boxHeight, fontFamily, maxSize = MAX_FONT_SIZE, fontWeight = 400) {
    const ctx = measurer();
    if (!ctx) return MIN_FONT_SIZE;
    let low = MIN_FONT_SIZE;
    let high = maxSize;
    while (low <= high) {
      const mid = low + high >> 1;
      ctx.font = fontOf(mid, fontFamily, fontWeight);
      const metrics = ctx.measureText(str);
      const height = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
      if (metrics.width >= boxWidth || height >= boxHeight) high = mid - 1;
      else low = mid + 1;
    }
    return Math.max(MIN_FONT_SIZE, Math.min(low - 1, maxSize));
  }
  function buildLineText(translation, line2, nextLine) {
    let out = "";
    line2.words.forEach(([start2, end], i) => {
      out += translation.slice(start2, end);
      const next = line2.words[i + 1];
      if (next) out += translation.slice(end, next[0]);
      else if (nextLine?.words[0]) out += translation.slice(end, nextLine.words[0][0]);
    });
    return out;
  }
  function wrapText(measure, text2, maxWidth, perCharacter = false) {
    const lines = [];
    for (const hardLine of text2.split("\n")) {
      if (!hardLine) {
        lines.push("");
        continue;
      }
      const tokens = perCharacter ? [...hardLine] : hardLine.split(/\s+/);
      const joiner = perCharacter ? "" : " ";
      let current = "";
      for (const token of tokens) {
        const candidate2 = current ? `${current}${joiner}${token}` : token;
        if (measure(candidate2) <= maxWidth || !current) current = candidate2;
        else {
          lines.push(current);
          current = token;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }
  function fitTextBlock(setFont, measure, lineHeight, text2, boxWidth, boxHeight, perCharacter = false, maxSize = MAX_FONT_SIZE) {
    let low = MIN_FONT_SIZE;
    let high = maxSize;
    let best = [];
    while (low <= high) {
      const mid = low + high >> 1;
      setFont(mid);
      const lines = wrapText(measure, text2, boxWidth, perCharacter);
      const widest = lines.reduce((max, line2) => Math.max(max, measure(line2)), 0);
      if (widest >= boxWidth || lines.length * lineHeight(mid) >= boxHeight) high = mid - 1;
      else {
        low = mid + 1;
        best = lines;
      }
    }
    const size = Math.max(MIN_FONT_SIZE, Math.min(low - 1, maxSize));
    if (!best.length) {
      setFont(size);
      best = wrapText(measure, text2, boxWidth, perCharacter);
    }
    return { size, lines: best };
  }
  function argbToCss(value) {
    const alpha = (value >>> 24 & 255) / 255;
    return `rgba(${value >> 16 & 255}, ${value >> 8 & 255}, ${value & 255}, ${alpha})`;
  }
  function shouldStayVertical(block2, mode) {
    if (block2.writingDirection !== WritingDirection.TopToBottom) return false;
    if (mode === "keep") return true;
    if (mode === "horizontal") return false;
    return CJK_LANGS.has(baseLang(block2.targetLang));
  }
  function wrapsPerCharacter(block2) {
    return CJK_LANGS.has(baseLang(block2.targetLang));
  }
  function isRtl(block2) {
    if (block2.writingDirection === WritingDirection.RightToLeft) return true;
    return RTL_LANGS.has(baseLang(block2.targetLang));
  }
  function justification(alignment, rtl, override = "auto") {
    if (override !== "auto") {
      return { left: "flex-start", center: "center", right: "flex-end" }[override];
    }
    const map = {
      [Alignment.Left]: "flex-start",
      [Alignment.Right]: "flex-end",
      [Alignment.Center]: "center"
    };
    const value = map[alignment] ?? "center";
    return rtl && value === "flex-start" ? "flex-end" : value;
  }
  const UPRIGHT_RANGES = [
    [4352, 4607],
    [11904, 12351],
    [12353, 13311],
    [13312, 19903],
    [19968, 40959],
    [44032, 55215],
    [63744, 64255],
    [65040, 65103],
    [65280, 65376],
    [65504, 65510]
  ];
  const isUpright = (char) => {
    const code2 = char.codePointAt(0) ?? 0;
    return UPRIGHT_RANGES.some(([low, high]) => code2 >= low && code2 <= high);
  };
  const CORNER_PUNCT = new Set("、。，．");
  const ROTATED_PUNCT = new Set("ー〜～‐‑‒–—―－…‥（）｛｝〔〕［］【】「」『』〈〉《》");
  function verticalRuns(text2) {
    const runs = [];
    for (const char of text2) {
      let upright = isUpright(char);
      const last = runs[runs.length - 1];
      if (/\s/.test(char) && last) upright = last[0];
      if (last && last[0] === upright) last[1] += char;
      else runs.push([upright, char]);
    }
    return runs;
  }
  function fitInside(box, width, height) {
    const radians = box.angle * DEG$1;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const spanX = box.w * cos + box.h * sin;
    const spanY = box.w * sin + box.h * cos;
    const scale = Math.min(1, width / spanX, height / spanY);
    const w = box.w * scale;
    const h = box.h * scale;
    const halfX = (w * cos + h * sin) / 2;
    const halfY = (w * sin + h * cos) / 2;
    const place2 = (centre, half, limit) => half * 2 >= limit ? limit / 2 : Math.min(Math.max(centre, half), limit - half);
    return { cx: place2(box.cx, halfX, width), cy: place2(box.cy, halfY, height), w, h };
  }
  const rectOf = (geometry, width, height) => ({
    left: (geometry.cx - geometry.w / 2) * width,
    right: (geometry.cx + geometry.w / 2) * width,
    top: (geometry.cy - geometry.h / 2) * height,
    bottom: (geometry.cy + geometry.h / 2) * height
  });
  const GAP = 2;
  function roomFor(own, others, growth, width, height) {
    const growX = (own.right - own.left) * (growth - 1) / 2;
    const growY = (own.bottom - own.top) * (growth - 1) / 2;
    let left = Math.max(0, own.left - growX);
    let right = Math.min(width, own.right + growX);
    let top2 = Math.max(0, own.top - growY);
    let bottom = Math.min(height, own.bottom + growY);
    for (const other of others) {
      if (other.bottom > own.top && other.top < own.bottom) {
        if (other.right <= own.left) left = Math.max(left, other.right + GAP);
        if (other.left >= own.right) right = Math.min(right, other.left - GAP);
      }
      if (other.right > own.left && other.left < own.right) {
        if (other.bottom <= own.top) top2 = Math.max(top2, other.bottom + GAP);
        if (other.top >= own.bottom) bottom = Math.min(bottom, other.top - GAP);
      }
    }
    return {
      left: Math.min(left, own.left),
      right: Math.max(right, own.right),
      top: Math.min(top2, own.top),
      bottom: Math.max(bottom, own.bottom)
    };
  }
  function weigh(blocks) {
    let bytes2 = 0;
    for (const block2 of blocks) {
      bytes2 += block2.translation.length * 2;
      for (const line2 of block2.lines) bytes2 += line2.background?.bytes.byteLength ?? 0;
    }
    return bytes2;
  }
  const entries = /* @__PURE__ */ new Map();
  const renders = /* @__PURE__ */ new Map();
  let totalBytes = 0;
  let clock = 0;
  const SIZE_NAME = /^(thumb|tiny|small|medium|large|orig|original|\d{2,4}x\d{2,4}|\d{2,4})$/i;
  const RENDITION_PARAMS = {
    name: SIZE_NAME,
    format: /^(jpe?g|png|webp|avif|gif|auto)$/i,
    fm: /^(jpe?g|png|webp|avif|gif|auto)$/i,
    q: /^\d+$/,
    quality: /^\d+$/,
    dpr: /^\d+(\.\d+)?$/,
    auto: /^[a-z,]+$/i
  };
  function normalizeUrl(raw) {
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return raw;
    try {
      const url = new URL(raw, document.baseURI);
      for (const [name, value] of [...url.searchParams]) {
        if (RENDITION_PARAMS[name.toLowerCase()]?.test(value)) url.searchParams.delete(name);
      }
      url.hash = "";
      const query = url.searchParams.toString();
      return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
    } catch {
      return raw;
    }
  }
  function sameShape(a, b) {
    if (!a || !b) return true;
    if (!(a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0)) return true;
    const ratio = a.width / a.height / (b.width / b.height);
    return Math.abs(ratio - 1) <= 0.02;
  }
  function cacheKey(url, settings) {
    const key = [normalizeUrl(url), settings.targetLang, settings.sourceLang, settings.ocrLang];
    if (settings.tileLongImages === "off") key.push("untiled");
    return key.join("\0");
  }
  function evict(limit) {
    while (totalBytes > limit && entries.size + renders.size > 1) {
      let oldest = null;
      let oldestUsed = Infinity;
      for (const [key, entry] of entries) {
        if (entry.used < oldestUsed) {
          oldestUsed = entry.used;
          oldest = { map: "response", key };
        }
      }
      for (const [key, entry] of renders) {
        if (entry.used < oldestUsed) {
          oldestUsed = entry.used;
          oldest = { map: "render", key };
        }
      }
      if (!oldest) break;
      if (oldest.map === "response") {
        totalBytes -= entries.get(oldest.key)?.bytes ?? 0;
        entries.delete(oldest.key);
      } else {
        totalBytes -= renders.get(oldest.key)?.blob.size ?? 0;
        renders.delete(oldest.key);
      }
    }
  }
  function getCached(key, settings, size) {
    if (settings.cacheBytes <= 0) return null;
    const entry = entries.get(key);
    if (!entry) return null;
    if (!sameShape(entry.size, size)) return null;
    entry.used = ++clock;
    return entry.result;
  }
  function putCached(key, result, settings, size) {
    const limit = settings.cacheBytes;
    if (limit <= 0) return;
    if (ocrOnly(result)) return;
    const bytes2 = weigh(result.blocks);
    if (bytes2 > limit) return;
    const existing = entries.get(key);
    if (existing) totalBytes -= existing.bytes;
    entries.set(key, { result, bytes: bytes2, used: ++clock, size });
    totalBytes += bytes2;
    evict(limit);
  }
  const SEPARATOR = String.fromCharCode(0);
  const DRAWN$1 = Object.keys({
    fontFamily: 0,
    fontWeight: 0,
    textColor: 0,
    outlineColor: 0,
    fillColor: 0,
    drawBackground: 0,
    patchPadding: 0,
    maxCanvasSide: 0,
    mangaMinPx: 0,
    verticalText: 0,
    minReadablePx: 0,
    supersample: 0,
    mangaMode: 0,
    mangaBoxGrowth: 0,
    outlineScale: 0,
    eraseMode: 0,
    hullPadding: 0,
    reflowHorizontal: 0,
    bubbleShape: 0,
    fitToBox: 0,
    keepMinSize: 0,
    lineSpacing: 0,
    textAlign: 0
  }).sort();
  function renderKey(key, settings, displayedWidth, edits) {
    const parts = [key];
    for (const name of DRAWN$1) parts.push(`${name}=${String(settings[name])}`);
    parts.push(`w=${Math.round(displayedWidth / 50)}`);
    return parts.join(SEPARATOR) + editsTag(edits);
  }
  function getRender(key, settings, size) {
    if (settings.cacheBytes <= 0) return null;
    const entry = renders.get(key);
    if (!entry) return null;
    if (!sameShape(entry.size, size)) return null;
    entry.used = ++clock;
    return entry.blob;
  }
  function putRender(key, blob, settings, size) {
    const limit = settings.cacheBytes;
    if (limit <= 0 || blob.size > limit) return;
    const existing = renders.get(key);
    if (existing) totalBytes -= existing.blob.size;
    renders.set(key, { blob, used: ++clock, size });
    totalBytes += blob.size;
    evict(limit);
  }
  function clearCache() {
    const stats = cacheStats();
    entries.clear();
    renders.clear();
    totalBytes = 0;
    return stats;
  }
  const cacheStats = () => ({
    entries: entries.size + renders.size,
    bytes: totalBytes
  });
  const SETTLE_MS = 60;
  const identityOf = (element) => normalizeUrl(classify(element)?.url ?? "");
  const signatureOf = (element) => ["src", "srcset", "sizes"].map((name) => element.getAttribute(name) ?? "").join("\0");
  function watchPicture(element, handlers) {
    const ref = new WeakRef(element);
    const isImage = element.tagName === "IMG";
    const remembered = identityOf(element);
    let signature = signatureOf(element);
    let timer;
    let stopped = false;
    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      observer.disconnect();
      element.removeEventListener("load", check);
      element.removeEventListener("error", check);
    };
    function check() {
      if (stopped) return;
      window.clearTimeout(timer);
      const current = ref.deref();
      if (!current || !current.isConnected || identityOf(current) !== remembered) {
        stop();
        handlers.stale();
        return;
      }
      signature = signatureOf(current);
      handlers.pending(false);
    }
    const observer = new MutationObserver(() => {
      if (stopped) return;
      const current = ref.deref();
      if (!current) return;
      if (!isImage) {
        check();
        return;
      }
      const now = signatureOf(current);
      if (now === signature) return;
      handlers.pending(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(check, SETTLE_MS);
    });
    observer.observe(element, {
      attributes: true,
      attributeFilter: isImage ? ["src", "srcset", "sizes"] : ["style", "class"]
    });
    element.addEventListener("load", check);
    element.addEventListener("error", check);
    return stop;
  }
  const OVERLAY_CSS = `
.lt-layer {
  position: absolute;
  overflow: hidden;
  pointer-events: none;
}
.lt-bg {
  position: absolute;
  max-width: none;
}
.lt-line {
  position: absolute;
  display: flex;
  align-items: center;
  white-space: pre;
  line-height: 1;
  transform-origin: center center;
  margin: 0;
  padding: 0;
}
`;
  const overlays = /* @__PURE__ */ new WeakMap();
  const live$1 = /* @__PURE__ */ new Set();
  const pct = (value) => `${(value * 100).toFixed(4)}%`;
  function textShadow(radius, colour) {
    const r = radius.toFixed(2);
    const d = (radius * 0.71).toFixed(2);
    return [
      [`-${r}px`, "0"],
      [`${r}px`, "0"],
      ["0", `-${r}px`],
      ["0", `${r}px`],
      [`-${d}px`, `-${d}px`],
      [`${d}px`, `-${d}px`],
      [`-${d}px`, `${d}px`],
      [`${d}px`, `${d}px`]
    ].map(([x, y]) => `${x} ${y} 0 ${colour}`).join(",");
  }
  const hasOverlay = (img) => overlays.has(img);
  function clearOverlay(img) {
    const entry = overlays.get(img);
    if (!entry) return false;
    entry.stopWatching();
    for (const url of entry.objectUrls) URL.revokeObjectURL(url);
    entry.layer.remove();
    overlays.delete(img);
    live$1.delete(entry.ref);
    return true;
  }
  function showOrHide$1(entry) {
    entry.layer.style.visibility = entry.hiddenFor.size ? "hidden" : "";
  }
  function peekOverlay(img, peeking) {
    const entry = overlays.get(img);
    if (!entry) return false;
    if (peeking) entry.hiddenFor.add("peek");
    else entry.hiddenFor.delete("peek");
    showOrHide$1(entry);
    return true;
  }
  function peekAllOverlays(peeking) {
    for (const img of overlaid()) peekOverlay(img, peeking);
  }
  function sweepOverlays() {
    let removed = 0;
    for (const img of overlaid()) {
      if (!img.isConnected && clearOverlay(img)) removed += 1;
    }
    return removed;
  }
  function placeLayer(layer, img) {
    const rect2 = img.getBoundingClientRect();
    layer.style.top = `${rect2.top}px`;
    layer.style.left = `${rect2.left}px`;
    layer.style.width = `${rect2.width}px`;
    layer.style.height = `${rect2.height}px`;
  }
  function overlaid() {
    const out = [];
    for (const ref of live$1) {
      const element = ref.deref();
      if (!element || !overlays.has(element)) live$1.delete(ref);
      else out.push(element);
    }
    return out;
  }
  function clearAllOverlays() {
    let count = 0;
    for (const img of overlaid()) {
      if (clearOverlay(img)) count += 1;
    }
    return count;
  }
  function repositionOverlays() {
    for (const img of overlaid()) {
      const entry = overlays.get(img);
      if (!entry) continue;
      if (!img.isConnected) {
        clearOverlay(img);
        continue;
      }
      placeLayer(entry.layer, img);
    }
  }
  function renderBackground(layer, line2, geometry, aspect, objectUrls) {
    if (!line2.background) return;
    const padW = line2.background.hPad * geometry.h / aspect;
    const padH = line2.background.vPad * geometry.h;
    const url = URL.createObjectURL(new Blob([line2.background.bytes], { type: "image/webp" }));
    objectUrls.push(url);
    const patch = document.createElement("img");
    patch.className = "lt-bg";
    patch.src = url;
    patch.style.cssText = [
      `width:${pct(geometry.w + padW)}`,
      `height:${pct(geometry.h + padH)}`,
      `left:${pct(geometry.cx - geometry.w / 2 - padW / 2)}`,
      `top:${pct(geometry.cy - geometry.h / 2 - padH / 2)}`,
      `transform:rotate(${geometry.angle}deg)`
    ].join(";");
    layer.appendChild(patch);
  }
  function renderTranslation(img, blocks, settings, natural, root, options = {}) {
    clearOverlay(img);
    const rect2 = img.getBoundingClientRect();
    const aspect = natural.width / natural.height;
    const fontFamily = settings.fontFamily || getComputedStyle(img).fontFamily || "system-ui, sans-serif";
    const layer = document.createElement("div");
    layer.className = "lt-layer";
    placeLayer(layer, img);
    if (options.opacity !== void 0 && options.opacity < 1) layer.style.opacity = String(options.opacity);
    root.append(layer);
    const objectUrls = [];
    const ref = new WeakRef(img);
    const entry = {
      layer,
      objectUrls,
      ref,
      hiddenFor: /* @__PURE__ */ new Set(),
      stopWatching: () => {
      }
    };
    entry.stopWatching = watchPicture(img, {
      stale: () => {
        const current = ref.deref();
        if (current && clearOverlay(current)) options.onGone?.();
      },
      pending: (on) => {
        if (on) entry.hiddenFor.add("pending");
        else entry.hiddenFor.delete("pending");
        showOrHide$1(entry);
      }
    });
    overlays.set(img, entry);
    live$1.add(ref);
    let rendered = 0;
    for (const block2 of blocks) {
      const rtl = isRtl(block2);
      const vertical = shouldStayVertical(block2, settings.verticalText);
      const justify = justification(block2.alignment, rtl);
      block2.lines.forEach((line2, index) => {
        const geometry = line2.geometry;
        if (!geometry || geometry.w <= 0 || geometry.h <= 0) return;
        const patch = Boolean(settings.drawBackground && line2.background);
        if (patch) renderBackground(layer, line2, geometry, aspect, objectUrls);
        const str = buildLineText(block2.translation, line2, block2.lines[index + 1]);
        if (!str.trim()) return;
        const boxW = geometry.w * rect2.width;
        const boxH = geometry.h * rect2.height;
        const size = fitFontSize(
          str,
          vertical ? boxH : boxW,
          vertical ? boxW : boxH,
          fontFamily,
          void 0,
          settings.fontWeight
        );
        const bgColor = settings.fillColor || argbToCss(line2.bgColor);
        const outlineColor = settings.outlineColor || argbToCss(line2.bgColor);
        const outline = size * OUTLINE_RATIO * settings.outlineScale;
        const padX = patch ? 0 : 2;
        const padY = patch ? 0 : 1;
        const element = document.createElement("div");
        element.className = "lt-line";
        element.textContent = str;
        element.style.cssText = [
          `width:calc(${pct(geometry.w)} + ${padX * 2}px)`,
          `height:calc(${pct(geometry.h)} + ${padY * 2}px)`,
          `left:calc(${pct(geometry.cx - geometry.w / 2)} - ${padX}px)`,
          `top:calc(${pct(geometry.cy - geometry.h / 2)} - ${padY}px)`,
          `color:${settings.textColor || argbToCss(line2.textColor)}`,
          settings.fontWeight === 400 ? "" : `font-weight:${settings.fontWeight}`,
          `background-color:${patch ? "transparent" : bgColor}`,
          `font-size:${size}px`,
          `font-family:${fontFamily}`,
          `justify-content:${justify}`,
          `direction:${rtl ? "rtl" : "ltr"}`,
          `writing-mode:${vertical ? "vertical-rl" : "horizontal-tb"}`,
          `transform:rotate(${geometry.angle}deg)`,
          // The outline keeps the text legible over whatever residue the
          // inpainting left behind.
          // Eight directions rather than Chromium's four: the diagonals alone
          // separate into distinct copies once the offset grows past a pixel or
          // two, and this renderer has no stroke to fall back on.
          patch ? `text-shadow:${textShadow(outline, outlineColor)}` : ""
        ].filter(Boolean).join(";");
        layer.appendChild(element);
        rendered += 1;
      });
    }
    return rendered;
  }
  function reflowMode(value) {
    if (value === true || value === "on") return "on";
    if (value === false || value === "off") return "off";
    return "auto";
  }
  const COLUMN_MIN_LINES = 3;
  const COLUMN_MAX_LINE_ASPECT = 12;
  const COLUMN_MAX_ASPECT = 2.5;
  const COLUMN_MAX_ASPECT_TALL = 3.2;
  const COLUMN_TALL_LINES = 4;
  const COLUMN_MAX_OFF_CENTRE = 0.15;
  const median = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[sorted.length >> 1] ?? 0;
  };
  function isBubbleColumn(lines, paragraph, minLines = COLUMN_MIN_LINES) {
    if (lines.length < Math.max(2, minLines)) return false;
    const paraW = paragraph.right - paragraph.left;
    const paraH = paragraph.bottom - paragraph.top;
    const maxAspect = lines.length >= COLUMN_TALL_LINES ? COLUMN_MAX_ASPECT_TALL : COLUMN_MAX_ASPECT;
    if (!(paraW > 0) || !(paraH > 0) || paraW > maxAspect * paraH) return false;
    const sorted = [...lines].sort((a, b) => a.top + a.bottom - (b.top + b.bottom));
    for (let i = 1; i < sorted.length; i += 1) {
      const above = sorted[i - 1];
      if (sorted[i].top < (above.top + above.bottom) / 2) return false;
    }
    const aspects = sorted.map((line2) => (line2.right - line2.left) / Math.max(1, line2.bottom - line2.top));
    if (median(aspects) > COLUMN_MAX_LINE_ASPECT) return false;
    const centres = sorted.map((line2) => (line2.left + line2.right) / 2);
    const axis = median(centres);
    return centres.every((centre) => Math.abs(centre - axis) <= COLUMN_MAX_OFF_CENTRE * paraW);
  }
  function crowdsAtFloor(fitted, floor) {
    return floor > 0 && fitted.some((size) => size < floor);
  }
  function collidesAtFloor(lines, fitted, floor) {
    if (lines.length < 2 || lines.length !== fitted.length || !crowdsAtFloor(fitted, floor)) return false;
    const order = lines.map((line2, index) => ({ cy: (line2.top + line2.bottom) / 2, size: Math.max(fitted[index] ?? 0, floor) })).sort((a, b) => a.cy - b.cy);
    for (let i = 1; i < order.length; i += 1) {
      const above = order[i - 1];
      const below = order[i];
      if (below.cy - above.cy < (above.size + below.size) / 2) return true;
    }
    return false;
  }
  const BG_TOLERANCE = 32;
  const MIN_BG_SHARE = 0.4;
  const TAIL_SHARE = 0.3;
  const gridBox = (rect2, width, height) => ({
    x0: Math.max(0, Math.min(width, Math.floor(rect2.left))),
    y0: Math.max(0, Math.min(height, Math.floor(rect2.top))),
    x1: Math.max(0, Math.min(width, Math.ceil(rect2.right))),
    y1: Math.max(0, Math.min(height, Math.ceil(rect2.bottom)))
  });
  function bubbleMask(pixels, lines, blocked, open2, maxArea = Infinity) {
    const { data, width, height } = pixels;
    if (width < 1 || height < 1) return null;
    const boxes = lines.map((line2) => gridBox(line2, width, height)).filter((box) => box.x1 > box.x0 && box.y1 > box.y0);
    if (!boxes.length) return null;
    const bins = new Uint32Array(4096);
    const binOf = (i) => data[i] >> 4 << 8 | data[i + 1] >> 4 << 4 | data[i + 2] >> 4;
    let total2 = 0;
    for (const box of boxes) {
      for (let y = box.y0; y < box.y1; y += 1) {
        for (let x = box.x0; x < box.x1; x += 1) {
          const bin = binOf((y * width + x) * 4);
          bins[bin] = bins[bin] + 1;
          total2 += 1;
        }
      }
    }
    let top2 = 0;
    for (let bin = 1; bin < bins.length; bin += 1) {
      if (bins[bin] > bins[top2]) top2 = bin;
    }
    let red = 0;
    let green = 0;
    let blue = 0;
    let members = 0;
    for (const box of boxes) {
      for (let y = box.y0; y < box.y1; y += 1) {
        for (let x = box.x0; x < box.x1; x += 1) {
          const i = (y * width + x) * 4;
          if (binOf(i) !== top2) continue;
          red += data[i];
          green += data[i + 1];
          blue += data[i + 2];
          members += 1;
        }
      }
    }
    if (!members) return null;
    red /= members;
    green /= members;
    blue /= members;
    const state = new Uint8Array(width * height);
    for (let p2 = 0, i = 0; p2 < state.length; p2 += 1, i += 4) {
      const off2 = Math.max(
        Math.abs(data[i] - red),
        Math.abs(data[i + 1] - green),
        Math.abs(data[i + 2] - blue)
      );
      if (off2 <= BG_TOLERANCE) state[p2] = 1;
    }
    for (const rect2 of blocked) {
      const box = gridBox(rect2, width, height);
      for (let y = box.y0; y < box.y1; y += 1) state.fill(3, y * width + box.x0, y * width + box.x1);
    }
    const stack2 = new Int32Array(width * height);
    let depth = 0;
    let seeds = 0;
    for (const box of boxes) {
      for (let y = box.y0; y < box.y1; y += 1) {
        for (let p2 = y * width + box.x0; p2 < y * width + box.x1; p2 += 1) {
          if (state[p2] !== 1) continue;
          state[p2] = 2;
          stack2[depth] = p2;
          depth += 1;
          seeds += 1;
        }
      }
    }
    if (seeds < total2 * MIN_BG_SHARE) return null;
    while (depth > 0) {
      depth -= 1;
      const p2 = stack2[depth];
      const x = p2 % width;
      if (x > 0 && state[p2 - 1] === 1) {
        state[p2 - 1] = 2;
        stack2[depth] = p2 - 1;
        depth += 1;
      }
      if (x < width - 1 && state[p2 + 1] === 1) {
        state[p2 + 1] = 2;
        stack2[depth] = p2 + 1;
        depth += 1;
      }
      if (p2 >= width && state[p2 - width] === 1) {
        state[p2 - width] = 2;
        stack2[depth] = p2 - width;
        depth += 1;
      }
      if (p2 + width < state.length && state[p2 + width] === 1) {
        state[p2 + width] = 2;
        stack2[depth] = p2 + width;
        depth += 1;
      }
    }
    for (let y = 0; y < height; y += 1) {
      if (open2.left && state[y * width] === 2) return null;
      if (open2.right && state[y * width + width - 1] === 2) return null;
    }
    for (let x = 0; x < width; x += 1) {
      if (open2.top && state[x] === 2) return null;
      if (open2.bottom && state[(height - 1) * width + x] === 2) return null;
    }
    let linesTop = height;
    let linesBottom = 0;
    const thickness = [];
    for (const box of boxes) {
      for (let y = box.y0; y < box.y1; y += 1) state.fill(2, y * width + box.x0, y * width + box.x1);
      linesTop = Math.min(linesTop, box.y0);
      linesBottom = Math.max(linesBottom, box.y1);
      thickness.push(Math.min(box.x1 - box.x0, box.y1 - box.y0));
    }
    const stroke2 = median(thickness);
    for (let y = linesTop; y < linesBottom; y += 1) {
      let reached = -1;
      for (let x = 0; x < width; x += 1) {
        if (state[y * width + x] !== 2) continue;
        if (reached >= 0 && x - reached > 1 && x - reached - 1 <= stroke2) {
          let clear = true;
          for (let between = reached + 1; between < x; between += 1) {
            if (state[y * width + between] === 3) clear = false;
          }
          if (clear) state.fill(2, y * width + reached + 1, y * width + x);
        }
        reached = x;
      }
    }
    const left = new Int32Array(height).fill(-1);
    const right = new Int32Array(height).fill(-1);
    const anchor = [...boxes].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1))[boxes.length >> 1];
    const row2 = Math.min(height - 1, anchor.y0 + anchor.y1 >> 1);
    const column2 = Math.min(width - 1, anchor.x0 + anchor.x1 >> 1);
    let from = column2;
    let to = column2 + 1;
    while (from > 0 && state[row2 * width + from - 1] === 2) from -= 1;
    while (to < width && state[row2 * width + to] === 2) to += 1;
    left[row2] = from;
    right[row2] = to;
    const follow = (y, lo, hi) => {
      let best = 0;
      let x = lo;
      while (x > 0 && state[y * width + x] === 2 && state[y * width + x - 1] === 2) x -= 1;
      while (x < hi) {
        if (state[y * width + x] !== 2) {
          x += 1;
          continue;
        }
        let end = x;
        while (end < width && state[y * width + end] === 2) end += 1;
        const shared = Math.min(end, hi) - Math.max(x, lo);
        if (shared > best) {
          best = shared;
          left[y] = x;
          right[y] = end;
        }
        x = end;
      }
      return best > 0;
    };
    let first = row2;
    let last = row2 + 1;
    for (let y = row2 - 1; y >= 0; y -= 1) {
      if (!follow(y, left[y + 1], right[y + 1])) break;
      first = y;
    }
    for (let y = row2 + 1; y < height; y += 1) {
      if (!follow(y, left[y - 1], right[y - 1])) break;
      last = y + 1;
    }
    let widest = 0;
    for (let y = first; y < last; y += 1) widest = Math.max(widest, right[y] - left[y]);
    const narrow = (y) => right[y] - left[y] < widest * TAIL_SHARE;
    while (first < linesTop && narrow(first)) first += 1;
    while (last > linesBottom && narrow(last - 1)) last -= 1;
    let area = 0;
    for (let y = first; y < last; y += 1) area += right[y] - left[y];
    if (area > maxArea) return null;
    return { width, height, top: first, bottom: last, left, right };
  }
  function maskShape(mask, originX, originY, scaleX, scaleY) {
    return {
      top: originY + mask.top * scaleY,
      bottom: originY + mask.bottom * scaleY,
      span(y0, y1) {
        const from = Math.floor((y0 - originY) / scaleY);
        const to = Math.ceil((y1 - originY) / scaleY);
        if (from < mask.top || to > mask.bottom || to <= from) return null;
        let lo = -Infinity;
        let hi = Infinity;
        for (let y = from; y < to; y += 1) {
          lo = Math.max(lo, mask.left[y]);
          hi = Math.min(hi, mask.right[y]);
        }
        return hi > lo ? [originX + lo * scaleX, originX + hi * scaleX] : null;
      }
    };
  }
  function ellipseShape(cx2, cy, rx, ry) {
    return {
      top: cy - ry,
      bottom: cy + ry,
      span(y0, y1) {
        const reach = Math.max(Math.abs(y0 - cy), Math.abs(y1 - cy)) / ry;
        if (!(reach < 1) || !(rx > 0)) return null;
        const half = rx * Math.sqrt(1 - reach * reach);
        return [cx2 - half, cx2 + half];
      }
    };
  }
  const SHAPE_MARGIN = 0.25;
  function arrange(widths, gap, shape, size, spacing) {
    const pitch = size * spacing;
    const margin = size * SHAPE_MARGIN;
    const middle = (shape.top + shape.bottom) / 2;
    const height = shape.bottom - shape.top;
    for (let count = 1; count * pitch <= height && count <= widths.length; count += 1) {
      const slots = [];
      let next = 0;
      const blockTop = middle - count * pitch / 2;
      for (let i = 0; i < count && next < widths.length; i += 1) {
        const y = blockTop + i * pitch + (pitch - size) / 2;
        const span = shape.span(y - margin, y + size + margin);
        if (!span) break;
        const left = span[0] + margin;
        const right = span[1] - margin;
        const from = next;
        let used2 = 0;
        while (next < widths.length) {
          const wider = used2 + (next > from ? gap : 0) + widths[next];
          if (wider > right - left) break;
          used2 = wider;
          next += 1;
        }
        if (next === from) break;
        slots.push({ from, to: next, left, right, y });
      }
      if (next >= widths.length) return slots;
    }
    return null;
  }
  function layoutShaped(measure, tokens, joiner, shape, size, spacing) {
    const slots = arrange(tokens.map(measure), joiner ? measure(joiner) : 0, shape, size, spacing);
    if (!slots) return null;
    const lines = [];
    for (const slot of slots) {
      const text2 = tokens.slice(slot.from, slot.to).join(joiner);
      if (measure(text2) > slot.right - slot.left) return null;
      lines.push({ text: text2, left: slot.left, right: slot.right, y: slot.y });
    }
    return lines;
  }
  function fitShaped(setFont, measure, text2, shape, spacing, perCharacter = false, maxSize = MAX_FONT_SIZE) {
    const flat = text2.trim().replace(/\s+/g, " ");
    if (!flat) return null;
    const tokens = perCharacter ? [...flat] : flat.split(" ");
    const joiner = perCharacter ? "" : " ";
    const high = Math.max(MIN_FONT_SIZE, Math.floor(maxSize));
    setFont(high);
    const widths = tokens.map(measure);
    const gap = joiner ? measure(joiner) : 0;
    for (let size = high; size >= MIN_FONT_SIZE; size -= 1) {
      const ratio = size / high;
      if (!arrange(widths.map((width) => width * ratio), gap * ratio, shape, size, spacing)) continue;
      setFont(size);
      const lines = layoutShaped(measure, tokens, joiner, shape, size, spacing);
      if (lines) return { size, lines };
    }
    return null;
  }
  function boxCorners(geometry, width, height) {
    const cx2 = geometry.cx * width;
    const cy = geometry.cy * height;
    const halfW = geometry.w * width / 2;
    const halfH = geometry.h * height / 2;
    const radians = geometry.angle * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return [
      [-halfW, -halfH],
      [halfW, -halfH],
      [halfW, halfH],
      [-halfW, halfH]
    ].map(([dx, dy]) => ({
      x: cx2 + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos
    }));
  }
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  function convexHull(points) {
    if (points.length < 3) return [...points];
    const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
    const build = (input2) => {
      const chain = [];
      for (const point of input2) {
        while (chain.length >= 2) {
          const last = chain[chain.length - 1];
          const prev = chain[chain.length - 2];
          if (cross(prev, last, point) > 0) break;
          chain.pop();
        }
        chain.push(point);
      }
      chain.pop();
      return chain;
    };
    return [...build(sorted), ...build([...sorted].reverse())];
  }
  function fillHull(ctx, hull, colour, pad) {
    if (hull.length < 3) return;
    ctx.save();
    ctx.beginPath();
    const [first, ...rest2] = hull;
    ctx.moveTo(first.x, first.y);
    for (const point of rest2) ctx.lineTo(point.x, point.y);
    ctx.closePath();
    ctx.fillStyle = colour;
    if (pad > 0) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = pad * 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
    }
    ctx.fill();
    ctx.restore();
  }
  const DEG = Math.PI / 180;
  function strokeThenFill(ctx, text2, x, y, outline, outlineColor) {
    if (outline <= 0 || !outlineColor) return;
    ctx.save();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outline * 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.miterLimit = 2;
    ctx.strokeText(text2, x, y);
    ctx.restore();
  }
  function drawVertical({ ctx }, text2, boxW, boxH, size, fill, outline, outlineColor) {
    const em = size * 1.16;
    let total2 = 0;
    for (const [upright, run] of verticalRuns(text2)) {
      total2 += upright ? em * [...run].length : ctx.measureText(run).width;
    }
    let y = (boxH - total2) / 2;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    for (const [upright, run] of verticalRuns(text2)) {
      if (upright) {
        for (const char of run) {
          const advance = ctx.measureText(char).width;
          if (ROTATED_PUNCT.has(char)) {
            ctx.save();
            ctx.translate(boxW / 2, y + em / 2);
            ctx.rotate(90 * DEG);
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            strokeThenFill(ctx, char, 0, 0, outline, outlineColor);
            ctx.fillStyle = fill;
            ctx.fillText(char, 0, 0);
            ctx.restore();
            y += em;
            continue;
          }
          const corner = CORNER_PUNCT.has(char);
          const x = (boxW - advance) / 2 + (corner ? advance * 0.45 : 0);
          const cy = y - (corner ? em * 0.4 : 0);
          strokeThenFill(ctx, char, x, cy, outline, outlineColor);
          ctx.fillStyle = fill;
          ctx.fillText(char, x, cy);
          y += em;
        }
      } else {
        const advance = ctx.measureText(run).width;
        ctx.save();
        ctx.translate(boxW / 2, y);
        ctx.rotate(90 * DEG);
        strokeThenFill(ctx, run, 0, -size / 2, outline, outlineColor);
        ctx.fillStyle = fill;
        ctx.fillText(run, 0, -size / 2);
        ctx.restore();
        y += advance;
      }
    }
  }
  function drawReflowedParagraph(draw2, block2, settings, room) {
    const geometry = block2.geometry;
    if (!geometry || geometry.w <= 0 || geometry.h <= 0) return;
    const { ctx, width, height, fontFamily, fontWeight } = draw2;
    const box = fitInside(
      {
        cx: (room.left + room.right) / 2,
        cy: (room.top + room.bottom) / 2,
        w: room.right - room.left,
        h: room.bottom - room.top,
        angle: geometry.angle
      },
      width,
      height
    );
    const boxW = box.w;
    const boxH = box.h;
    const style = block2.lines[0];
    if (!style) return;
    const text2 = block2.translation.trim();
    if (!text2) return;
    ctx.save();
    ctx.translate(box.cx, box.cy);
    ctx.rotate(geometry.angle * DEG);
    ctx.direction = isRtl(block2) ? "rtl" : "ltr";
    const spacing = settings.lineSpacing > 0 ? settings.lineSpacing : 1.25;
    const perCharacter = wrapsPerCharacter(block2);
    const measure = (candidate2) => ctx.measureText(candidate2).width;
    const widestOf = (candidates) => candidates.reduce((max, line2) => Math.max(max, measure(line2)), 0);
    const setFont = (px2) => {
      ctx.font = fontOf(px2, fontFamily, fontWeight);
    };
    const { size } = fitTextBlock(
      setFont,
      measure,
      (px2) => px2 * spacing,
      text2,
      boxW,
      boxH,
      perCharacter,
      draw2.maxFontPx
    );
    const least = settings.keepMinSize ? Math.max(MIN_FONT_SIZE, draw2.minFontPx) : MIN_FONT_SIZE;
    let fontSize = Math.max(size, draw2.minFontPx);
    setFont(fontSize);
    let lines = wrapText(measure, text2, boxW, perCharacter);
    const widest = widestOf(lines);
    if (widest > boxW && fontSize > least) {
      fontSize = Math.max(least, fontSize * boxW / widest);
      setFont(fontSize);
      lines = wrapText(measure, text2, boxW, perCharacter);
    }
    if (settings.fitToBox) {
      for (let pass = 0; pass < 3; pass += 1) {
        const needed = lines.length * fontSize * spacing;
        if (needed <= boxH || fontSize <= least) break;
        fontSize = Math.max(least, fontSize * boxH / needed);
        setFont(fontSize);
        lines = wrapText(measure, text2, boxW, perCharacter);
      }
    }
    const lineHeight = fontSize * spacing;
    const blockW = Math.max(boxW, widestOf(lines));
    const blockH = lines.length * lineHeight;
    if (blockW > boxW || blockH > boxH) {
      nudgeInside(
        draw2,
        { w: blockW, h: blockH },
        { cx: box.cx, cy: box.cy, angle: geometry.angle, rtl: isRtl(block2) }
      );
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const fill = settings.textColor || argbToCss(style.textColor);
    const outline = Math.max(
      0,
      Math.round(fontSize * OUTLINE_RATIO * 2 * settings.outlineScale)
    );
    const outlineColor = settings.outlineColor || argbToCss(style.bgColor);
    const justify = justification(block2.alignment, isRtl(block2), settings.textAlign);
    let y = -blockH / 2;
    for (const line2 of lines) {
      const advance = ctx.measureText(line2).width;
      const x = justify === "flex-start" ? -blockW / 2 : justify === "flex-end" ? blockW / 2 - advance : -advance / 2;
      strokeThenFill(ctx, line2, x, y, outline, outlineColor);
      ctx.fillStyle = fill;
      ctx.fillText(line2, x, y);
      y += lineHeight;
    }
    ctx.restore();
  }
  const WINDOW_PAD = 1.5;
  const MASK_PIXELS = 12e4;
  const MAX_COVER = 0.5;
  const UPRIGHT = 1;
  const MAX_UPSCALE = 1.6;
  function findBubble(source, canvasScale, width, height, own, lines, others) {
    const pad = Math.max(own.right - own.left, own.bottom - own.top) * WINDOW_PAD;
    if (!(pad > 0)) return null;
    const room = roomFor(own, others, 1e6, width, height);
    const open2 = {
      left: own.left - pad > room.left,
      top: own.top - pad > room.top,
      right: own.right + pad < room.right,
      bottom: own.bottom + pad < room.bottom
    };
    const sx = Math.floor(Math.max(room.left, own.left - pad) / canvasScale);
    const sy = Math.floor(Math.max(room.top, own.top - pad) / canvasScale);
    const sw = Math.ceil(Math.min(room.right, own.right + pad) / canvasScale) - sx;
    const sh = Math.ceil(Math.min(room.bottom, own.bottom + pad) / canvasScale) - sy;
    if (sw < 2 || sh < 2) return null;
    const shrink = Math.min(1, Math.sqrt(MASK_PIXELS / (sw * sh)));
    const gw = Math.max(1, Math.round(sw * shrink));
    const gh = Math.max(1, Math.round(sh * shrink));
    const scaleX = sw / gw * canvasScale;
    const scaleY = sh / gh * canvasScale;
    const x = sx * canvasScale;
    const y = sy * canvasScale;
    let pixels;
    try {
      const scratch = document.createElement("canvas");
      scratch.width = gw;
      scratch.height = gh;
      const ctx = scratch.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, gw, gh);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, sx, sy, sw, sh, 0, 0, gw, gh);
      pixels = ctx.getImageData(0, 0, gw, gh);
    } catch {
      return null;
    }
    const toGrid = (rect2, grow = 0) => ({
      left: (rect2.left - grow - x) / scaleX,
      right: (rect2.right + grow - x) / scaleX,
      top: (rect2.top - grow - y) / scaleY,
      bottom: (rect2.bottom + grow - y) / scaleY
    });
    const mask = bubbleMask(
      pixels,
      lines.map((line2) => toGrid(line2)),
      // The same daylight roomFor keeps between two paragraphs.
      others.map((other) => toGrid(other, 2)),
      open2,
      MAX_COVER * width * height / (scaleX * scaleY)
    );
    return mask ? { mask, x, y, scaleX, scaleY } : null;
  }
  function drawShapedParagraph(draw2, block2, settings, shape, frame2) {
    const style = block2.lines[0];
    const text2 = block2.translation.trim();
    if (!style || !text2) return false;
    const { ctx, fontFamily, fontWeight } = draw2;
    const spacing = settings.lineSpacing > 0 ? settings.lineSpacing : 1.25;
    const measure = (candidate2) => ctx.measureText(candidate2).width;
    const setFont = (px2) => {
      ctx.font = fontOf(px2, fontFamily, fontWeight);
    };
    const heights = block2.lines.flatMap(
      (line2) => line2.geometry ? [Math.min(line2.geometry.w * draw2.width, line2.geometry.h * draw2.height)] : []
    ).sort((a, b) => a - b);
    const sourceSize2 = heights[heights.length >> 1] ?? 0;
    const ceiling = sourceSize2 > 0 ? Math.min(draw2.maxFontPx, Math.max(sourceSize2 * MAX_UPSCALE, draw2.minFontPx)) : draw2.maxFontPx;
    ctx.save();
    ctx.translate(frame2.x, frame2.y);
    ctx.rotate(frame2.angle * DEG);
    ctx.direction = isRtl(block2) ? "rtl" : "ltr";
    const fit = fitShaped(setFont, measure, text2, shape, spacing, wrapsPerCharacter(block2), ceiling);
    if (!fit || fit.size < draw2.minFontPx && (!settings.fitToBox || settings.keepMinSize)) {
      ctx.restore();
      return false;
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const fill = settings.textColor || argbToCss(style.textColor);
    const outline = Math.max(0, Math.round(fit.size * OUTLINE_RATIO * 2 * settings.outlineScale));
    const outlineColor = settings.outlineColor || argbToCss(style.bgColor);
    for (const line2 of fit.lines) {
      const advance = measure(line2.text);
      const x = settings.textAlign === "left" ? line2.left : settings.textAlign === "right" ? line2.right - advance : (line2.left + line2.right - advance) / 2;
      strokeThenFill(ctx, line2.text, x, line2.y, outline, outlineColor);
      ctx.fillStyle = fill;
      ctx.fillText(line2.text, x, line2.y);
    }
    ctx.restore();
    return true;
  }
  function eraseTextArea(draw2, block2, settings) {
    const { ctx, width, height } = draw2;
    const points = [];
    let thinnest = Infinity;
    for (const line2 of block2.lines) {
      if (!line2.geometry) continue;
      points.push(...boxCorners(line2.geometry, width, height));
      thinnest = Math.min(thinnest, line2.geometry.w * width, line2.geometry.h * height);
    }
    if (points.length < 3) return;
    const style = block2.lines.find((line2) => line2.geometry) ?? block2.lines[0];
    if (!style) return;
    const pad = Number.isFinite(thinnest) ? thinnest * settings.hullPadding : 0;
    fillHull(ctx, convexHull(points), settings.fillColor || argbToCss(style.bgColor), pad);
  }
  function nudgeInside(draw2, box, line2) {
    const radians = line2.angle * DEG;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const halfW = (box.w * cos + box.h * sin) / 2;
    const halfH = (box.w * sin + box.h * cos) / 2;
    const shift = (centre, half, limit, fromEnd) => {
      if (half * 2 >= limit) return fromEnd ? limit - half - centre : half - centre;
      if (centre - half < 0) return half - centre;
      if (centre + half > limit) return limit - half - centre;
      return 0;
    };
    const dx = shift(line2.cx, halfW, draw2.width, line2.rtl);
    const dy = shift(line2.cy, halfH, draw2.height, false);
    if (dx === 0 && dy === 0) return;
    const c = Math.cos(radians);
    const sn = Math.sin(radians);
    draw2.ctx.translate(dx * c + dy * sn, dy * c - dx * sn);
  }
  const DECODED_PIXELS = 8e6;
  const DECODED_IDLE_MS = 3e4;
  const decoded = /* @__PURE__ */ new Map();
  let decodedPixels = 0;
  let decodedTimer;
  async function decodePatch(bytes2) {
    clearTimeout(decodedTimer);
    decodedTimer = setTimeout(() => {
      decoded.clear();
      decodedPixels = 0;
    }, DECODED_IDLE_MS);
    const known = decoded.get(bytes2);
    if (known) return known;
    const bitmap = await createImageBitmap(new Blob([bytes2], { type: "image/webp" }));
    const pixels = bitmap.width * bitmap.height;
    if (!decoded.has(bytes2) && decodedPixels + pixels <= DECODED_PIXELS) {
      decoded.set(bytes2, bitmap);
      decodedPixels += pixels;
    }
    return bitmap;
  }
  async function drawLine(draw2, block2, line2, nextLine, settings, backgroundOnly = false, skipBackground = false) {
    const geometry = line2.geometry;
    if (!geometry || geometry.w <= 0 || geometry.h <= 0) return;
    const { ctx, width, height, fontFamily, fontWeight } = draw2;
    const flat = settings.fillColor || argbToCss(line2.bgColor);
    const boxW = geometry.w * width;
    const boxH = geometry.h * height;
    const cx2 = geometry.cx * width;
    const cy = geometry.cy * height;
    const patch = settings.drawBackground && !skipBackground ? line2.background : null;
    ctx.save();
    ctx.translate(cx2, cy);
    ctx.rotate(geometry.angle * DEG);
    if (patch) {
      const padW = patch.hPad * boxH * settings.patchPadding;
      const padH = patch.vPad * boxH * settings.patchPadding;
      try {
        const bitmap = await decodePatch(patch.bytes);
        ctx.drawImage(bitmap, -(boxW + padW) / 2, -(boxH + padH) / 2, boxW + padW, boxH + padH);
      } catch {
        ctx.fillStyle = flat;
        ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
      }
    } else if (settings.drawBackground && !skipBackground) {
      ctx.fillStyle = flat;
      ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
    }
    const text2 = backgroundOnly ? "" : buildLineText(block2.translation, line2, nextLine);
    if (text2.trim()) {
      const vertical = shouldStayVertical(block2, settings.verticalText);
      const fitted = fitFontSize(
        text2,
        vertical ? boxH : boxW,
        vertical ? boxW : boxH,
        fontFamily,
        draw2.maxFontPx,
        fontWeight
      );
      const size = Math.max(fitted, draw2.minFontPx);
      ctx.font = fontOf(size, fontFamily, fontWeight);
      ctx.direction = isRtl(block2) ? "rtl" : "ltr";
      const fill = settings.textColor || argbToCss(line2.textColor);
      const erased = settings.drawBackground;
      const outline = erased && settings.outlineScale > 0 ? Math.max(1, Math.round(size * OUTLINE_RATIO * settings.outlineScale)) : 0;
      const outlineColor = erased ? settings.outlineColor || argbToCss(line2.bgColor) : null;
      const enlarged = size > fitted;
      const advance = ctx.measureText(text2).width;
      const drawW = enlarged ? Math.min(Math.max(boxW, advance + size * 0.4), width) : boxW;
      const drawH = enlarged ? Math.min(Math.max(boxH, size * 1.35), height) : boxH;
      nudgeInside(draw2, { w: drawW, h: drawH }, { cx: cx2, cy, angle: geometry.angle, rtl: isRtl(block2) });
      if (enlarged && settings.drawBackground && !skipBackground) {
        ctx.fillStyle = flat;
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }
      ctx.translate(-drawW / 2, -drawH / 2);
      if (vertical) {
        drawVertical(draw2, text2, drawW, drawH, size, fill, outline, outlineColor);
      } else {
        const justify = justification(block2.alignment, isRtl(block2), settings.textAlign);
        const advance2 = ctx.measureText(text2).width;
        const x = justify === "flex-start" ? 0 : justify === "flex-end" ? drawW - advance2 : (drawW - advance2) / 2;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        strokeThenFill(ctx, text2, x, drawH / 2, outline, outlineColor);
        ctx.fillStyle = fill;
        ctx.fillText(text2, x, drawH / 2);
      }
    }
    ctx.restore();
  }
  async function renderToBlob(...args) {
    const canvas = await renderToCanvas(...args);
    const blob = await new Promise((resolve2) => canvas.toBlob(resolve2, "image/png"));
    if (!blob) throw new Error("Could not encode the translated image");
    return blob;
  }
  async function renderToCanvas(source, naturalWidth, naturalHeight, blocks, settings, displayedWidth = naturalWidth, edits) {
    const scale = Math.min(
      Math.max(1, Math.round(settings.supersample)),
      Math.max(1, Math.floor(settings.maxCanvasSide / Math.max(naturalWidth, naturalHeight)))
    );
    const width = naturalWidth * scale;
    const height = naturalHeight * scale;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2d canvas context");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, width, height);
    const fontFamily = settings.fontFamily || "system-ui, -apple-system, sans-serif";
    const canvasPerCssPx = width / Math.max(1, displayedWidth);
    const floorCssPx = settings.mangaMode ? Math.max(settings.minReadablePx, settings.mangaMinPx) : settings.minReadablePx;
    const draw2 = {
      ctx,
      width,
      height,
      fontFamily,
      fontWeight: settings.fontWeight,
      minFontPx: floorCssPx > 0 ? floorCssPx * canvasPerCssPx : 0,
      maxFontPx: MAX_FONT_SIZE * scale
    };
    const boxes = blocks.map(
      (block2) => block2.geometry ? rectOf(block2.geometry, width, height) : null
    );
    const growth = settings.mangaMode ? Math.max(1, settings.mangaBoxGrowth) : 1;
    const mode = reflowMode(settings.reflowHorizontal);
    const base = settings;
    for (const [index, answered2] of blocks.entries()) {
      const edit = edits?.[index];
      if (edit?.original) continue;
      const block2 = edit?.text !== void 0 ? { ...answered2, translation: edit.text } : answered2;
      const settings2 = edit?.color || edit?.outline ? { ...base, textColor: edit.color || base.textColor, outlineColor: edit.outline || base.outlineColor } : base;
      const reset = resets(edit) && Boolean(block2.geometry);
      const vertical = block2.writingDirection === 2;
      const stayVertical = !settings2.mangaMode && shouldStayVertical(block2, settings2.verticalText);
      const hull = settings2.drawBackground && (settings2.eraseMode === "hull" || settings2.mangaMode);
      if (hull) eraseTextArea(draw2, block2, settings2);
      if (edit?.hidden) {
        if (!hull) {
          for (const line2 of block2.lines) await drawLine(draw2, block2, line2, void 0, settings2, true);
        }
        continue;
      }
      let reflow = reset || Boolean(block2.geometry) && !stayVertical && (vertical || mode === "on");
      let bubble = settings2.mangaMode;
      const own = boxes[index];
      const lineRects = block2.lines.flatMap(
        (line2) => line2.geometry ? [rectOf(line2.geometry, width, height)] : []
      );
      if (!reflow && !vertical && mode === "auto" && own && lineRects.length >= 2 && draw2.minFontPx > 0) {
        const fitted = [];
        const rects = [];
        for (const [i, line2] of block2.lines.entries()) {
          if (!line2.geometry) continue;
          const text2 = buildLineText(block2.translation, line2, block2.lines[i + 1]);
          rects.push(rectOf(line2.geometry, width, height));
          fitted.push(
            text2.trim() ? fitFontSize(
              text2,
              line2.geometry.w * width,
              line2.geometry.h * height,
              fontFamily,
              draw2.maxFontPx,
              settings2.fontWeight
            ) : draw2.minFontPx
          );
        }
        if (isBubbleColumn(lineRects, own, settings2.mangaMode ? 2 : void 0)) {
          reflow = bubble = crowdsAtFloor(fitted, draw2.minFontPx);
        } else if (collidesAtFloor(rects, fitted, draw2.minFontPx)) {
          reflow = true;
        }
      }
      for (let i = 0; i < block2.lines.length; i += 1) {
        const line2 = block2.lines[i];
        if (!line2) continue;
        if (reflow) {
          if (!hull) await drawLine(draw2, block2, line2, block2.lines[i + 1], settings2, true);
        } else await drawLine(draw2, block2, line2, block2.lines[i + 1], settings2, false, hull);
      }
      const shifted = reset && own && (edit?.scale !== void 0 || edit?.dx || edit?.dy);
      if (shifted && own) {
        const cx2 = (own.left + own.right) / 2;
        const cy = (own.top + own.bottom) / 2;
        const scaleBy = edit?.scale ?? 1;
        ctx.save();
        ctx.translate(cx2 + (edit?.dx ?? 0) * width, cy + (edit?.dy ?? 0) * height);
        ctx.scale(scaleBy, scaleBy);
        ctx.translate(-cx2, -cy);
      }
      if (reflow && own && block2.geometry) {
        const others = boxes.filter((rect2, at2) => rect2 !== null && at2 !== index);
        let shaped = false;
        if (settings2.bubbleShape) {
          const angle = block2.geometry.angle;
          const found = Math.abs(angle) <= UPRIGHT ? findBubble(source, scale, width, height, own, lineRects, others) : null;
          if (found) {
            const shape = maskShape(found.mask, found.x, found.y, found.scaleX, found.scaleY);
            shaped = drawShapedParagraph(draw2, block2, settings2, shape, { x: 0, y: 0, angle: 0 });
          } else if (bubble) {
            const room = roomFor(own, others, Math.max(growth, Math.SQRT2), width, height);
            const box = fitInside(
              {
                cx: (room.left + room.right) / 2,
                cy: (room.top + room.bottom) / 2,
                w: room.right - room.left,
                h: room.bottom - room.top,
                angle
              },
              width,
              height
            );
            shaped = drawShapedParagraph(
              draw2,
              block2,
              settings2,
              ellipseShape(0, 0, box.w / 2, box.h / 2),
              { x: box.cx, y: box.cy, angle }
            );
          }
        }
        if (!shaped) {
          drawReflowedParagraph(draw2, block2, settings2, roomFor(own, others, growth, width, height));
        }
      }
      if (shifted) ctx.restore();
    }
    return canvas;
  }
  const registry = /* @__PURE__ */ new Map();
  const covers = /* @__PURE__ */ new WeakMap();
  const isCovered = (img) => covers.has(img);
  const COVER_MARK = "data-lens-translate";
  const isCover = (node) => node.hasAttribute(COVER_MARK);
  const px = (value) => Number.parseFloat(value) || 0;
  const borderOf = (style) => ({
    top: px(style.borderTopWidth),
    right: px(style.borderRightWidth),
    bottom: px(style.borderBottomWidth),
    left: px(style.borderLeftWidth)
  });
  const paddingOf = (style) => ({
    top: px(style.paddingTop),
    right: px(style.paddingRight),
    bottom: px(style.paddingBottom),
    left: px(style.paddingLeft)
  });
  function inset(style, box) {
    const border = borderOf(style);
    if (box === "border-box") return { top: 0, right: 0, bottom: 0, left: 0 };
    if (box === "padding-box") return border;
    const padding = paddingOf(style);
    return {
      top: border.top + padding.top,
      right: border.right + padding.right,
      bottom: border.bottom + padding.bottom,
      left: border.left + padding.left
    };
  }
  function place(cover, img) {
    const target = cover.element;
    const style = getComputedStyle(img);
    if (!cover.background) {
      const border = borderOf(style);
      const padding = paddingOf(style);
      const left = border.left + padding.left;
      const top2 = border.top + padding.top;
      target.style.left = `${img.offsetLeft + left}px`;
      target.style.top = `${img.offsetTop + top2}px`;
      target.style.width = `${img.offsetWidth - left - border.right - padding.right}px`;
      target.style.height = `${img.offsetHeight - top2 - border.bottom - padding.bottom}px`;
      return true;
    }
    const { spec, natural } = cover.background;
    const width = img.offsetWidth;
    const height = img.offsetHeight;
    const origin = inset(style, spec.origin);
    const area = {
      width: width - origin.left - origin.right,
      height: height - origin.top - origin.bottom
    };
    const rect2 = paintRect(spec, area, natural);
    if (!rect2 || tilesVisibly(spec, rect2, area)) return false;
    const x = origin.left + rect2.x;
    const y = origin.top + rect2.y;
    const clip = inset(style, spec.clip);
    const cut = {
      top: Math.max(0, clip.top - y),
      right: Math.max(0, x + rect2.width - (width - clip.right)),
      bottom: Math.max(0, y + rect2.height - (height - clip.bottom)),
      left: Math.max(0, clip.left - x)
    };
    if (cut.left + cut.right >= rect2.width || cut.top + cut.bottom >= rect2.height) return false;
    target.style.left = `${img.offsetLeft + x}px`;
    target.style.top = `${img.offsetTop + y}px`;
    target.style.width = `${rect2.width}px`;
    target.style.height = `${rect2.height}px`;
    const radius = style.borderRadius.trim();
    const round = radius && !/^0(px)?$/.test(radius) ? ` round ${radius}` : "";
    const visible = `inset(${cut.top}px ${cut.right}px ${cut.bottom}px ${cut.left}px${round})`;
    target.style.setProperty("clip-path", visible, "important");
    return true;
  }
  function showOrHide(cover) {
    if (cover.hiddenFor.size) cover.element.style.setProperty("visibility", "hidden", "important");
    else cover.element.style.removeProperty("visibility");
  }
  function coverImage(img, blobUrl, options = {}) {
    uncoverImage(img);
    const parent = img.parentElement;
    if (!parent) {
      URL.revokeObjectURL(blobUrl);
      return false;
    }
    const element = document.createElement("img");
    element.src = blobUrl;
    element.setAttribute(COVER_MARK, "");
    element.style.cssText = [
      "position: absolute",
      "margin: 0",
      "padding: 0",
      "border: 0",
      "max-width: none",
      "max-height: none",
      "min-width: 0",
      "min-height: 0",
      "pointer-events: none",
      // Above the image, below anything the page floats on top of it.
      "z-index: 1",
      ...options.opacity !== void 0 && options.opacity < 1 ? [`opacity: ${options.opacity}`] : [],
      // A background's window, corners included, is cut out by place().
      ...options.background ? ["border-radius: 0", "object-fit: fill"] : [
        // Inherit the shape so rounded media does not get square corners.
        `border-radius: ${getComputedStyle(img).borderRadius}`,
        // And how the picture sits in its box: `contain` letterboxes it,
        // and where in the box it lands is object-position's to say.
        `object-fit: ${getComputedStyle(img).objectFit || "fill"}`,
        `object-position: ${getComputedStyle(img).objectPosition || "50% 50%"}`
      ]
    ].map((rule) => `${rule} !important`).join(";");
    if (getComputedStyle(parent).position === "static") {
      parent.style.setProperty("position", "relative", "important");
    }
    const cover = {
      element,
      blobUrl,
      background: options.background,
      // Both are filled in below, once what they need exists.
      resize: void 0,
      stopWatching: () => {
      },
      hiddenFor: /* @__PURE__ */ new Set(),
      onGone: options.onGone
    };
    img.insertAdjacentElement("afterend", element);
    if (!place(cover, img)) {
      element.remove();
      URL.revokeObjectURL(blobUrl);
      return false;
    }
    const ref = new WeakRef(img);
    cover.resize = new ResizeObserver(() => {
      const current = ref.deref();
      if (!current) return;
      if (!current.isConnected || !place(cover, current)) drop(current);
    });
    cover.resize.observe(img);
    cover.stopWatching = watchPicture(img, {
      stale: () => {
        const current = ref.deref();
        if (current) drop(current);
      },
      pending: (on) => {
        if (on) cover.hiddenFor.add("pending");
        else cover.hiddenFor.delete("pending");
        showOrHide(cover);
      }
    });
    covers.set(img, cover);
    registry.set(element, { image: ref, blobUrl });
    return true;
  }
  function drop(img) {
    const onGone = covers.get(img)?.onGone;
    if (uncoverImage(img)) onGone?.();
  }
  function uncoverImage(img) {
    const cover = covers.get(img);
    if (!cover) return false;
    release(cover);
    covers.delete(img);
    return true;
  }
  function release(cover) {
    cover.stopWatching();
    cover.resize.disconnect();
    cover.element.remove();
    URL.revokeObjectURL(cover.blobUrl);
    registry.delete(cover.element);
  }
  function sweepCovers() {
    let removed = 0;
    for (const [element, entry] of [...registry]) {
      const img = entry.image.deref();
      if (img?.isConnected) continue;
      if (img) {
        drop(img);
      } else {
        element.remove();
        URL.revokeObjectURL(entry.blobUrl);
        registry.delete(element);
      }
      removed += 1;
    }
    return removed;
  }
  function uncoverAll() {
    let count = 0;
    for (const [element, entry] of [...registry]) {
      const img = entry.image.deref();
      if (img && uncoverImage(img)) count += 1;
      else {
        element.remove();
        URL.revokeObjectURL(entry.blobUrl);
        registry.delete(element);
        count += 1;
      }
    }
    for (const stray of Array.from(document.querySelectorAll("img[data-lens-translate]"))) {
      stray.remove();
      count += 1;
    }
    return count;
  }
  function peekCover(img, peeking) {
    const cover = covers.get(img);
    if (!cover) return false;
    if (peeking) cover.hiddenFor.add("peek");
    else cover.hiddenFor.delete("peek");
    showOrHide(cover);
    return true;
  }
  function peekAllCovers(peeking) {
    for (const entry of registry.values()) {
      const img = entry.image.deref();
      if (img) peekCover(img, peeking);
    }
  }
  const STATE_KEY = "lens-translate:state";
  const EMPTY = { lastAction: "", lastQuestion: "" };
  let cache = null;
  function getState() {
    if (cache) return cache;
    cache = { ...EMPTY };
    try {
      const raw = readStored(STATE_KEY);
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === "object") {
        const held2 = parsed;
        if (typeof held2["lastAction"] === "string") cache.lastAction = held2["lastAction"];
        if (typeof held2["lastQuestion"] === "string") cache.lastQuestion = held2["lastQuestion"];
      }
    } catch {
    }
    return cache;
  }
  function reloadState() {
    cache = null;
  }
  function setState(patch) {
    const next = { ...getState(), ...patch };
    if (next.lastAction === cache?.lastAction && next.lastQuestion === cache?.lastQuestion) return;
    cache = next;
    writeStored(STATE_KEY, next);
  }
  function browserTranslation(marks) {
    const marked = /(^|\s)translated-(ltr|rtl)(\s|$)/.test(marks.className);
    const now = lensLanguage(marks.lang);
    const before = lensLanguage(marks.initialLang);
    if (marked) return now ?? "";
    if (now && now !== before) return now;
    return null;
  }
  const ALIASES = {
    iw: "he",
    in: "id",
    jw: "jv",
    tl: "fil",
    nb: "no",
    nn: "no",
    zh: "zh-CN",
    "zh-hans": "zh-CN",
    "zh-cn": "zh-CN",
    "zh-sg": "zh-CN",
    "zh-hant": "zh-TW",
    "zh-tw": "zh-TW",
    "zh-hk": "zh-TW",
    "zh-mo": "zh-TW"
  };
  function lensLanguage(tag) {
    const clean = (tag ?? "").trim().toLowerCase().replace(/_/g, "-");
    if (!clean) return null;
    const parts = clean.split("-");
    const primary = parts[0] ?? "";
    const script2 = parts.find((part) => part === "hans" || part === "hant");
    const candidates = [clean, script2 ? `${primary}-${script2}` : "", primary].filter(Boolean);
    for (const candidate2 of candidates) {
      const alias = ALIASES[candidate2];
      if (alias) return alias;
      if (LANGUAGES.includes(candidate2)) return candidate2;
    }
    return null;
  }
  const SITES_KEY = "lens-translate:sites";
  const hostOf = (hostname = window.location.hostname) => hostname.toLowerCase().replace(/^www\./, "");
  let rules = null;
  function load() {
    if (rules) return rules;
    rules = {};
    try {
      const raw = readStored(SITES_KEY);
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === "object") {
        for (const [host2, mode] of Object.entries(parsed)) {
          if (mode === "off" || mode === "auto") rules[host2] = mode;
        }
      }
    } catch {
    }
    return rules;
  }
  function reloadSites() {
    rules = null;
  }
  function siteMode(host2 = hostOf()) {
    return load()[host2] ?? "default";
  }
  const siteRules = () => ({ ...load() });
  function setSiteMode(mode, host2 = hostOf()) {
    const next = { ...load() };
    if (mode === "default") delete next[host2];
    else next[host2] = mode;
    rules = next;
    writeStored(SITES_KEY, next);
  }
  const DEFAULT_STRINGS = {
    close: "Close",
    dismiss: "Dismiss",
    notifications: "Notifications",
    search: "Search",
    noResults: "Nothing found",
    colorShade: "Shade",
    colorHue: "Hue",
    colorPick: "Pick from the screen",
    preview: "Preview",
    viewer: "Image viewer",
    previous: "Previous image",
    next: "Next image",
    imageFailed: "The image did not load",
    expand: "Show labels",
    collapse: "Icons only",
    sections: "Sections"
  };
  let P = "uik";
  const config = {
    prefix: P,
    strings: {},
    icons: null,
    root: null,
    container: null,
    followFullscreen: true,
    hostZIndex: 2147483e3
  };
  const PREFIX_RE = /^[a-z][a-z0-9]*$/;
  function configureKit(options) {
    if (options.prefix !== void 0) {
      if (!PREFIX_RE.test(options.prefix)) throw new Error(`pinus-ui-kit: bad prefix "${options.prefix}"`);
      P = options.prefix;
    }
    Object.assign(config, options, {
      prefix: P,
      strings: { ...config.strings, ...options.strings ?? {} }
    });
  }
  function getKitConfig() {
    return config;
  }
  function text(label) {
    if (label == null) return "";
    return typeof label === "function" ? label() : label;
  }
  function kitString(key) {
    return text(config.strings[key] ?? DEFAULT_STRINGS[key]);
  }
  const PREFIX_PLACEHOLDER = "__P__";
  const kebab = (prop) => prop.startsWith("--") ? prop : prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  function block(selector, props, indent) {
    let out = `${indent}${selector} {
`;
    for (const [prop, value] of Object.entries(props)) out += `${indent}  ${kebab(prop)}: ${value};
`;
    return `${out}${indent}}
`;
  }
  function css(rules2) {
    let out = "";
    for (const [selector, properties] of Object.entries(rules2)) {
      if (selector.startsWith("@media") || selector.startsWith("@supports") || selector.startsWith("@keyframes") || selector.startsWith("@container")) {
        out += `${selector} {
`;
        for (const [sub2, subProps] of Object.entries(properties)) out += block(sub2, subProps, "  ");
        out += `}
`;
      } else {
        out += block(selector, properties, "");
      }
    }
    return out;
  }
  function renderCss(template, prefix) {
    return template.split(PREFIX_PLACEHOLDER).join(prefix);
  }
  const isMarkupProp = (key) => /HTML$/.test(key);
  function appendChildren(element, children) {
    for (const child of children) {
      if (child === null || child === void 0 || child === false || child === "") continue;
      element.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }
  function el$2(tag, props = {}, children = []) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === void 0) continue;
      if (isMarkupProp(key)) throw new Error(`pinus-ui-kit: el() does not take ${key}`);
      if (key === "style" && typeof value === "object" && value !== null) {
        Object.assign(element.style, value);
      } else if (key === "dataset" && typeof value === "object" && value !== null) {
        for (const [dataKey, dataValue] of Object.entries(value)) element.dataset[dataKey] = String(dataValue);
      } else if (key.startsWith("on") && typeof value === "function") {
        element.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        element[key] = value;
      }
    }
    appendChildren(element, children);
    return element;
  }
  const SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (value === void 0) continue;
      if (name === "style") throw new Error("pinus-ui-kit: svgEl() does not take a style attribute");
      node.setAttribute(name, String(value));
    }
    appendChildren(node, children);
    return node;
  }
  const isElement = (node) => !!node && node.nodeType === 1;
  function isTag(node, tag) {
    return isElement(node) && node.localName === tag;
  }
  const p = (d) => ["path", { d }];
  const KIT_ICONS = {
    x: [p("M18 6 6 18"), p("m6 6 12 12")],
    check: [p("M20 6 9 17l-5-5")],
    "chevron-down": [p("m6 9 6 6 6-6")],
    "chevron-up": [p("m18 15-6-6-6 6")],
    "chevron-left": [p("m15 18-6-6 6-6")],
    "chevron-right": [p("m9 18 6-6-6-6")],
    "chevrons-up-down": [p("m7 15 5 5 5-5"), p("m7 9 5-5 5 5")],
    search: [["circle", { cx: 11, cy: 11, r: 8 }], p("m21 21-4.3-4.3")],
    "loader-circle": [p("M21 12a9 9 0 1 1-6.219-8.56")],
    "circle-x": [["circle", { cx: 12, cy: 12, r: 10 }], p("m15 9-6 6"), p("m9 9 6 6")],
    "triangle-alert": [p("m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"), p("M12 9v4"), p("M12 17h.01")],
    info: [["circle", { cx: 12, cy: 12, r: 10 }], p("M12 16v-4"), p("M12 8h.01")],
    pipette: [p("m2 22 1-1h3l9-9"), p("M3 21v-3l9-9"), p("m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z")],
    copy: [["rect", { width: 14, height: 14, x: 8, y: 8, rx: 2, ry: 2 }], p("M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2")],
    plus: [p("M5 12h14"), p("M12 5v14")],
    minus: [p("M5 12h14")],
    eye: [p("M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"), ["circle", { cx: 12, cy: 12, r: 3 }]],
    menu: [p("M4 12h16"), p("M4 6h16"), p("M4 18h16")],
    "panel-left": [["rect", { width: 18, height: 18, x: 3, y: 3, rx: 2 }], p("M9 3v18")],
    image: [["rect", { width: 18, height: 18, x: 3, y: 3, rx: 2, ry: 2 }], ["circle", { cx: 9, cy: 9, r: 2 }], p("m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21")]
  };
  function builtinIcon(name, className) {
    const shapes = KIT_ICONS[name];
    if (!shapes) return null;
    const node = svgEl("svg", {
      class: className,
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    });
    for (const [tag, attrs] of shapes) node.appendChild(svgEl(tag, attrs));
    return node;
  }
  function addClasses(node, className) {
    for (const c of className.split(/\s+/)) if (c) node.classList.add(c);
  }
  function kitIcon(name, extra) {
    const className = [`${P}-ui-icon`, extra].filter(Boolean).join(" ");
    const own = getKitConfig().icons?.(name, className);
    if (own) {
      addClasses(own, className);
      return own;
    }
    return builtinIcon(name, className) ?? svgEl("svg", { class: className, viewBox: "0 0 24 24", "aria-hidden": "true" });
  }
  function defineStyles(id, order, cssText) {
    return { id, order, css: cssText };
  }
  const used = /* @__PURE__ */ new Map();
  const extras = /* @__PURE__ */ new Map();
  const targets = /* @__PURE__ */ new Set();
  function refresh() {
    targets.forEach((target) => target.update());
  }
  function useStyles(...defs) {
    let changed2 = false;
    for (const def of defs) {
      if (used.has(def.id)) continue;
      used.set(def.id, def);
      changed2 = true;
    }
    if (changed2) refresh();
  }
  function usedCss() {
    const kit = [...used.values()].sort((a, b) => a.order - b.order).map((def) => def.css);
    const own = [...extras.values()].sort((a, b) => a.order - b.order).map((def) => def.css);
    return renderCss([...kit, ...own].join("\n"), P);
  }
  function addStyleTarget(target) {
    targets.add(target);
    target.update();
    return () => targets.delete(target);
  }
  function cx(...classes) {
    return classes.filter(Boolean).join(" ");
  }
  let counter = 0;
  function uid(prefix = "ui") {
    return `${prefix}-${++counter}`;
  }
  function resolveContent(content) {
    const value = typeof content === "function" ? content() : content;
    return Array.isArray(value) ? value : [value];
  }
  function prefersReducedMotion() {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  const svgUrl = (inner, stroke2, width = 2) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${stroke2}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
)}")`;
  const CHEVRON = '<path d="m6 9 6 6 6-6"/>';
  const CHECK = '<path d="M20 6 9 17l-5-5"/>';
  const DASH = '<path d="M5 12h14"/>';
  const FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif";
  const dark = {
    "--__P__-background": "#09090b",
    "--__P__-foreground": "#fafafa",
    "--__P__-card": "#09090b",
    "--__P__-card-foreground": "#fafafa",
    "--__P__-popover": "#09090b",
    "--__P__-popover-foreground": "#fafafa",
    "--__P__-primary": "#fafafa",
    "--__P__-primary-foreground": "#18181b",
    "--__P__-secondary": "#27272a",
    "--__P__-secondary-foreground": "#fafafa",
    "--__P__-muted": "#27272a",
    "--__P__-muted-foreground": "#a1a1aa",
    "--__P__-accent": "#27272a",
    "--__P__-accent-foreground": "#fafafa",
    "--__P__-destructive": "#7f1d1d",
    "--__P__-destructive-foreground": "#fafafa",
    "--__P__-danger": "#f87171",
    "--__P__-success": "#22c55e",
    "--__P__-warning": "#f59e0b",
    "--__P__-border": "#27272a",
    "--__P__-input": "#27272a",
    "--__P__-ring": "#d4d4d8",
    "--__P__-overlay": "rgba(0, 0, 0, 0.8)",
    "--__P__-shadow": "0 10px 15px -3px rgba(0,0,0,0.4), 0 4px 6px -4px rgba(0,0,0,0.4)",
    "--__P__-chevron": svgUrl(CHEVRON, "#a1a1aa"),
    "--__P__-check": svgUrl(CHECK, "#18181b", 3),
    "--__P__-dash": svgUrl(DASH, "#18181b", 3),
    colorScheme: "dark"
  };
  const light = {
    "--__P__-background": "#ffffff",
    "--__P__-foreground": "#09090b",
    "--__P__-card": "#ffffff",
    "--__P__-card-foreground": "#09090b",
    "--__P__-popover": "#ffffff",
    "--__P__-popover-foreground": "#09090b",
    "--__P__-primary": "#18181b",
    "--__P__-primary-foreground": "#fafafa",
    "--__P__-secondary": "#f4f4f5",
    "--__P__-secondary-foreground": "#18181b",
    "--__P__-muted": "#f4f4f5",
    "--__P__-muted-foreground": "#71717a",
    "--__P__-accent": "#f4f4f5",
    "--__P__-accent-foreground": "#18181b",
    "--__P__-destructive": "#ef4444",
    "--__P__-destructive-foreground": "#fafafa",
    "--__P__-danger": "#dc2626",
    "--__P__-success": "#16a34a",
    "--__P__-warning": "#d97706",
    "--__P__-border": "#e4e4e7",
    "--__P__-input": "#e4e4e7",
    "--__P__-ring": "#18181b",
    "--__P__-overlay": "rgba(0, 0, 0, 0.5)",
    "--__P__-shadow": "0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)",
    "--__P__-chevron": svgUrl(CHEVRON, "#71717a"),
    "--__P__-check": svgUrl(CHECK, "#fafafa", 3),
    "--__P__-dash": svgUrl(DASH, "#fafafa", 3),
    colorScheme: "light"
  };
  const withPrefix = (vars, prefix) => {
    const out = {};
    for (const [k, v] of Object.entries(vars)) if (k.startsWith("--")) out[renderCss(k, prefix)] = v;
    return out;
  };
  function kitIconTokens(onPrimary, muted, prefix = P) {
    return withPrefix(
      {
        "--__P__-chevron": svgUrl(CHEVRON, muted),
        "--__P__-check": svgUrl(CHECK, onPrimary, 3),
        "--__P__-dash": svgUrl(DASH, onPrimary, 3)
      },
      prefix
    );
  }
  const tokenStyles = defineStyles("token", 10, css({
    ":host, .__P__-scope, .__P__-tokens": {
      ...dark,
      // px, never rem: inside a shadow root rem is the page's root size
      "--__P__-radius": "8px",
      "--__P__-font": FONT
    },
    ':host([data-theme="light"]), :is(.__P__-scope, .__P__-tokens):is([data-theme="light"], .__P__-theme-light)': light,
    ':is(.__P__-scope, .__P__-tokens):is([data-theme="dark"], .__P__-theme-dark)': dark
  }));
  const themeExtraStyles = defineStyles("theme-extra", 15, css({
    ':host([data-theme="dark"])': dark,
    "@media (prefers-color-scheme: light)": {
      ':host([data-theme="system"]), :is(.__P__-scope, .__P__-tokens)[data-theme="system"]': light
    }
  }));
  const scoped = (sel) => `:host ${sel}, .__P__-scope ${sel}`;
  const ALL = `${scoped("*")}, ${scoped("*::before")}, ${scoped("*::after")}`;
  const baseStyles = defineStyles("base", 20, css({
    ":host": { all: "initial" },
    ":host, .__P__-scope": {
      fontFamily: "var(--__P__-font)",
      fontSize: "14px",
      fontWeight: 400,
      lineHeight: 1.5,
      letterSpacing: "normal",
      textAlign: "left",
      textTransform: "none",
      color: "var(--__P__-foreground)",
      WebkitFontSmoothing: "antialiased",
      MozOsxFontSmoothing: "grayscale"
    },
    [ALL]: {
      boxSizing: "border-box",
      borderWidth: 0,
      borderStyle: "solid",
      borderColor: "var(--__P__-border)"
    },
    // Thin, token-coloured scrollbars everywhere in the kit instead of the system ones
    [scoped("*")]: { scrollbarWidth: "thin", scrollbarColor: "var(--__P__-border) transparent" },
    [scoped("*::-webkit-scrollbar")]: { width: "10px", height: "10px" },
    [scoped("*::-webkit-scrollbar-track")]: { background: "transparent" },
    [scoped("*::-webkit-scrollbar-button")]: { display: "none" },
    [scoped("*::-webkit-scrollbar-thumb")]: {
      background: "var(--__P__-border)",
      borderRadius: "9999px",
      border: "3px solid transparent",
      backgroundClip: "padding-box"
    },
    [scoped("*::-webkit-scrollbar-thumb:hover")]: { backgroundColor: "var(--__P__-muted-foreground)" },
    [scoped(":where(button, input, select, textarea)")]: {
      font: "inherit",
      color: "inherit",
      letterSpacing: "inherit",
      textTransform: "none",
      textShadow: "none",
      boxShadow: "none",
      margin: 0,
      padding: 0,
      background: "transparent",
      minWidth: 0,
      minHeight: 0,
      maxWidth: "none",
      float: "none"
    },
    [scoped(":where(button)")]: { cursor: "pointer", lineHeight: "inherit" },
    [scoped(":where(h1, h2, h3, h4, h5, h6, p, ul, ol, figure)")]: { margin: 0, padding: 0, font: "inherit" },
    [scoped(":where(a)")]: { color: "inherit", textDecoration: "inherit" },
    [scoped(":focus-visible")]: { outline: "2px solid var(--__P__-ring)", outlineOffset: "2px" },
    [scoped(":focus:not(:focus-visible)")]: { outline: "none" },
    [scoped("svg.__P__-ui-icon")]: {
      display: "inline-block",
      width: "16px",
      height: "16px",
      flexShrink: 0,
      fill: "none",
      stroke: "currentColor",
      pointerEvents: "none"
    },
    [scoped(".__P__-ui-spin")]: { animation: "__P__-ui-spin 1s linear infinite" },
    [scoped(".__P__-ui-sr-only")]: {
      position: "absolute",
      width: "1px",
      height: "1px",
      padding: 0,
      margin: "-1px",
      overflow: "hidden",
      clip: "rect(0, 0, 0, 0)",
      whiteSpace: "nowrap"
    },
    [scoped(".__P__-ui-muted")]: { color: "var(--__P__-muted-foreground)" },
    [scoped(".__P__-ui-stack")]: { display: "flex", flexDirection: "column", gap: "16px" },
    [scoped(".__P__-ui-row")]: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" },
    "@keyframes __P__-ui-spin": { to: { transform: "rotate(360deg)" } },
    "@keyframes __P__-ui-fade-in": { from: { opacity: 0 }, to: { opacity: 1 } },
    "@keyframes __P__-ui-pop-in": {
      from: { opacity: 0, transform: "scale(0.96)" },
      to: { opacity: 1, transform: "scale(1)" }
    },
    "@keyframes __P__-ui-slide-up": {
      from: { opacity: 0, transform: "translateY(16px)" },
      to: { opacity: 1, transform: "translateY(0)" }
    },
    "@media (prefers-reduced-motion: reduce)": {
      [ALL]: { animationDuration: "0.01ms !important", transitionDuration: "0.01ms !important" }
    }
  }));
  const viewportStyles = defineStyles(
    "viewport",
    0,
    `:host, :root { --__P__-vh: 1vh; }
@supports (height: 1dvh) {
  :host, :root { --__P__-vh: 1dvh; }
}
`
  );
  const CORE_STYLES = [viewportStyles, tokenStyles, themeExtraStyles, baseStyles];
  const mix = (color, pct2) => `color-mix(in srgb, var(${color}) ${pct2}%, transparent)`;
  const buttonStyles = defineStyles("button", 100, css({
    ".__P__-ui-btn": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "8px",
      height: "36px",
      padding: "0 16px",
      borderRadius: "calc(var(--__P__-radius) - 2px)",
      border: "1px solid transparent",
      fontSize: "14px",
      fontWeight: 500,
      lineHeight: 1,
      whiteSpace: "nowrap",
      textDecoration: "none",
      userSelect: "none",
      cursor: "pointer",
      transition: "background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s"
    },
    '.__P__-ui-btn:disabled, .__P__-ui-btn[aria-disabled="true"]': { opacity: 0.5, pointerEvents: "none" },
    ".__P__-ui-btn[data-loading]": { opacity: 0.7 },
    ".__P__-ui-btn--default": {
      background: "var(--__P__-primary)",
      color: "var(--__P__-primary-foreground)",
      boxShadow: "0 1px 2px rgba(0,0,0,0.1)"
    },
    ".__P__-ui-btn--default:hover": { background: mix("--__P__-primary", 90) },
    ".__P__-ui-btn--secondary": { background: "var(--__P__-secondary)", color: "var(--__P__-secondary-foreground)" },
    ".__P__-ui-btn--secondary:hover": { background: mix("--__P__-secondary", 80) },
    ".__P__-ui-btn--outline": {
      background: "var(--__P__-background)",
      color: "var(--__P__-foreground)",
      borderColor: "var(--__P__-input)",
      boxShadow: "0 1px 2px rgba(0,0,0,0.05)"
    },
    ".__P__-ui-btn--outline:hover, .__P__-ui-btn--ghost:hover": {
      background: "var(--__P__-accent)",
      color: "var(--__P__-accent-foreground)"
    },
    ".__P__-ui-btn--ghost": { background: "transparent", color: "var(--__P__-foreground)" },
    ".__P__-ui-btn--destructive": {
      background: "var(--__P__-destructive)",
      color: "var(--__P__-destructive-foreground)"
    },
    ".__P__-ui-btn--destructive:hover": { background: mix("--__P__-destructive", 90) },
    ".__P__-ui-btn--link": {
      background: "transparent",
      color: "var(--__P__-primary)",
      textUnderlineOffset: "4px",
      padding: "0 4px"
    },
    ".__P__-ui-btn--link:hover": { textDecoration: "underline" },
    ".__P__-ui-btn--size-sm": { height: "32px", padding: "0 12px", fontSize: "13px", gap: "6px" },
    ".__P__-ui-btn--size-lg": { height: "40px", padding: "0 32px" },
    ".__P__-ui-btn--size-icon": { width: "36px", padding: 0 },
    ".__P__-ui-btn__spinner + .__P__-ui-icon": { display: "none" }
  }));
  const controlBase = {
    display: "flex",
    width: "100%",
    height: "36px",
    padding: "4px 12px",
    border: "1px solid var(--__P__-input)",
    borderRadius: "calc(var(--__P__-radius) - 2px)",
    background: "transparent",
    color: "var(--__P__-foreground)",
    fontSize: "14px",
    lineHeight: "20px",
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
    outline: "none",
    transition: "border-color 0.15s, box-shadow 0.15s"
  };
  const controlStates = (sel) => ({
    [`${sel}::placeholder`]: { color: "var(--__P__-muted-foreground)", opacity: 1 },
    [`${sel}:focus-visible`]: {
      outline: "none",
      borderColor: "var(--__P__-ring)",
      boxShadow: "0 0 0 1px var(--__P__-ring)"
    },
    [`${sel}:disabled`]: { cursor: "not-allowed", opacity: 0.5 },
    [`${sel}[aria-invalid="true"]`]: { borderColor: "var(--__P__-danger)" },
    [`${sel}[aria-invalid="true"]:focus-visible`]: { boxShadow: "0 0 0 1px var(--__P__-danger)" }
  });
  const inputStyles = defineStyles("input", 110, css({
    ".__P__-ui-input": controlBase,
    ...controlStates(".__P__-ui-input"),
    '.__P__-ui-input[type="file"]': { padding: "6px 12px", fontSize: "13px" },
    ".__P__-ui-input::file-selector-button": {
      border: 0,
      background: "transparent",
      color: "var(--__P__-foreground)",
      fontWeight: 500,
      marginRight: "8px"
    }
  }));
  const textareaStyles = defineStyles("textarea", 120, css({
    ".__P__-ui-textarea": {
      ...controlBase,
      height: "auto",
      minHeight: "60px",
      padding: "8px 12px",
      resize: "vertical",
      fontFamily: "inherit"
    },
    ...controlStates(".__P__-ui-textarea")
  }));
  const selectStyles = defineStyles("select", 130, css({
    ".__P__-ui-select": {
      ...controlBase,
      appearance: "none",
      WebkitAppearance: "none",
      paddingRight: "32px",
      backgroundImage: "var(--__P__-chevron)",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "right 10px center",
      backgroundSize: "16px",
      cursor: "pointer",
      textOverflow: "ellipsis",
      // One line: a long choice ("-- Load a saved template --") wrapped onto three and spilled out of the box
      whiteSpace: "nowrap",
      overflow: "hidden",
      minWidth: 0
    },
    ...controlStates(".__P__-ui-select"),
    ".__P__-ui-select option": { background: "var(--__P__-popover)", color: "var(--__P__-popover-foreground)" },
    // Customizable select (Chrome 135+): the open list is styled like a popover menu; other engines keep theirs
    "@supports (appearance: base-select)": {
      ".__P__-ui-select, .__P__-ui-select::picker(select)": { appearance: "base-select" },
      ".__P__-ui-select": { display: "flex", alignItems: "center" },
      // The shown value is the select's own content here: kept to one line, cut with an ellipsis
      ".__P__-ui-select selectedcontent, .__P__-ui-select > button": { display: "block", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
      ".__P__-ui-select::picker-icon": { display: "none" },
      ".__P__-ui-select::picker(select)": {
        marginBlock: "4px",
        padding: "4px",
        border: "1px solid var(--__P__-border)",
        borderRadius: "var(--__P__-radius)",
        background: "var(--__P__-popover)",
        color: "var(--__P__-popover-foreground)",
        boxShadow: "var(--__P__-shadow)",
        maxHeight: "min(320px, calc(60 * var(--__P__-vh, 1vh)))",
        overflowY: "auto",
        scrollbarWidth: "thin"
      },
      ".__P__-ui-select option": {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        minHeight: "32px",
        padding: "6px 8px",
        borderRadius: "calc(var(--__P__-radius) - 2px)",
        background: "transparent",
        fontSize: "14px",
        cursor: "pointer"
      },
      ".__P__-ui-select option:is(:hover, :focus-visible)": { background: "var(--__P__-accent)", color: "var(--__P__-accent-foreground)", outline: "none" },
      ".__P__-ui-select option:checked": { fontWeight: 500 },
      ".__P__-ui-select option::checkmark": { order: 1, marginLeft: "auto", color: "var(--__P__-primary)" },
      ".__P__-ui-select option:disabled": { opacity: 0.5, cursor: "default" }
    }
  }));
  const checkboxStyles = defineStyles("checkbox", 140, css({
    ".__P__-ui-checkbox": {
      appearance: "none",
      WebkitAppearance: "none",
      flexShrink: 0,
      width: "16px",
      height: "16px",
      margin: 0,
      border: "1px solid var(--__P__-primary)",
      borderRadius: "4px",
      background: "transparent",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center",
      backgroundSize: "12px",
      boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
      cursor: "pointer",
      transition: "background-color 0.15s"
    },
    ".__P__-ui-checkbox:checked, .__P__-ui-checkbox:indeterminate": {
      background: "var(--__P__-primary)",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center",
      backgroundSize: "12px"
    },
    ".__P__-ui-checkbox:checked": { backgroundImage: "var(--__P__-check)" },
    ".__P__-ui-checkbox:indeterminate": { backgroundImage: "var(--__P__-dash)" },
    ".__P__-ui-checkbox:disabled": { cursor: "not-allowed", opacity: 0.5 }
  }));
  const switchStyles = defineStyles("switch", 150, css({
    ".__P__-ui-switch": {
      display: "inline-flex",
      alignItems: "center",
      flexShrink: 0,
      width: "36px",
      height: "20px",
      border: "2px solid transparent",
      borderRadius: "9999px",
      background: "var(--__P__-input)",
      boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
      cursor: "pointer",
      transition: "background-color 0.15s"
    },
    '.__P__-ui-switch[aria-checked="true"]': { background: "var(--__P__-primary)" },
    ".__P__-ui-switch:disabled": { cursor: "not-allowed", opacity: 0.5 },
    ".__P__-ui-switch__thumb": {
      display: "block",
      width: "16px",
      height: "16px",
      borderRadius: "9999px",
      background: "var(--__P__-background)",
      boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      pointerEvents: "none",
      transition: "transform 0.15s"
    },
    '.__P__-ui-switch[aria-checked="true"] .__P__-ui-switch__thumb': { transform: "translateX(16px)" }
  }));
  const track = {
    height: "6px",
    borderRadius: "9999px",
    background: "linear-gradient(to right, var(--__P__-primary) var(--__P__-ui-fill, 0%), var(--__P__-secondary) var(--__P__-ui-fill, 0%))"
  };
  const thumb = {
    width: "16px",
    height: "16px",
    border: "1px solid var(--__P__-primary)",
    borderRadius: "9999px",
    background: "var(--__P__-background)",
    boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
    cursor: "pointer"
  };
  const sliderStyles = defineStyles("slider", 160, css({
    ".__P__-ui-slider": { display: "flex", alignItems: "center", gap: "12px", width: "100%" },
    ".__P__-ui-slider__input": {
      appearance: "none",
      WebkitAppearance: "none",
      flex: 1,
      width: "100%",
      height: "16px",
      margin: 0,
      background: "transparent",
      cursor: "pointer"
    },
    ".__P__-ui-slider__input:disabled": { opacity: 0.5, cursor: "not-allowed" },
    ".__P__-ui-slider__input::-webkit-slider-runnable-track": track,
    ".__P__-ui-slider__input::-webkit-slider-thumb": { ...thumb, WebkitAppearance: "none", marginTop: "-5px" },
    ".__P__-ui-slider__input::-moz-range-track": track,
    ".__P__-ui-slider__input::-moz-range-thumb": thumb,
    ".__P__-ui-slider__value": {
      minWidth: "36px",
      textAlign: "right",
      fontSize: "13px",
      fontVariantNumeric: "tabular-nums",
      color: "var(--__P__-muted-foreground)"
    }
  }));
  const LAYERS = {
    popover: 120
  };
  const popoverStyles = defineStyles("popover", 240, css({
    ".__P__-ui-popover": {
      position: "fixed",
      zIndex: LAYERS.popover,
      width: "288px",
      maxWidth: "calc(100vw - 16px)",
      maxHeight: "calc(calc(100 * var(--__P__-vh, 1vh)) - 16px)",
      overflowY: "auto",
      padding: "16px",
      border: "1px solid var(--__P__-border)",
      borderRadius: "calc(var(--__P__-radius) - 2px)",
      background: "var(--__P__-popover)",
      color: "var(--__P__-popover-foreground)",
      boxShadow: "var(--__P__-shadow)",
      outline: "none",
      animation: "__P__-ui-pop-in 0.12s ease-out"
    }
  }));
  function isDocument(root) {
    return root.nodeType === 9;
  }
  function ownerDocument(root) {
    return isDocument(root) ? root : root.ownerDocument;
  }
  function makeSheet(root) {
    if (!Array.isArray(root.adoptedStyleSheets)) return null;
    const Ctor = ownerDocument(root).defaultView?.CSSStyleSheet;
    for (const C of [Ctor, typeof CSSStyleSheet === "undefined" ? void 0 : CSSStyleSheet]) {
      if (!C) continue;
      try {
        const sheet = new C();
        if (typeof sheet.replaceSync === "function") return sheet;
      } catch {
      }
    }
    return null;
  }
  function adopt(root, sheet, cssText) {
    try {
      sheet.replaceSync(cssText);
      const r = root;
      if (!r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [sheet, ...r.adoptedStyleSheets];
      return true;
    } catch {
      return false;
    }
  }
  function styleParent(root) {
    return isDocument(root) ? root.head ?? root.documentElement : root;
  }
  function sheetWriter(root, id, mode = "adopted", onStyleElement) {
    let sheet = null;
    let style = null;
    let via = "none";
    let styleBlocked = false;
    const writeStyle = (cssText) => {
      const doc = ownerDocument(root);
      if (!style) {
        style = doc.createElement("style");
        style.id = id;
      }
      if (style.textContent !== cssText) style.textContent = cssText;
      if (!style.isConnected) styleParent(root).prepend(style);
      return true;
    };
    const writeAdopted = (cssText) => {
      if (!sheet) sheet = makeSheet(root);
      return !!sheet && adopt(root, sheet, cssText);
    };
    return {
      get via() {
        return via;
      },
      write(cssText) {
        if (mode === "style-first" && !styleBlocked) {
          writeStyle(cssText);
          const s = style?.sheet;
          if (cssText.trim() && (!s || s.cssRules.length === 0) && writeAdopted(cssText)) {
            styleBlocked = true;
            style?.remove();
            via = "adopted";
            return;
          }
          via = "style";
          return;
        }
        if (writeAdopted(cssText)) {
          via = "adopted";
          return;
        }
        writeStyle(cssText);
        via = "style";
      }
    };
  }
  const clamp$1 = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
  function parseHex(hex) {
    const m = /^#?([0-9a-f]{3,8})$/i.exec(hex.trim());
    if (!m || !m[1]) return null;
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  function parseColor(token) {
    const lower = token.trim().toLowerCase();
    if (lower === "white") return { r: 255, g: 255, b: 255, a: 1 };
    if (lower === "black") return { r: 0, g: 0, b: 0, a: 1 };
    if (lower.startsWith("#")) return parseHex(lower);
    const m = /^rgba?\(\s*([\d.]+)(%?)\s*[,\s]\s*([\d.]+)(%?)\s*[,\s]\s*([\d.]+)(%?)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(lower);
    if (!m) return null;
    const ch = (v, pct2) => Math.round(pct2 ? parseFloat(v ?? "0") * 255 / 100 : parseFloat(v ?? "0"));
    const alpha = m[7];
    let a = alpha ? alpha.endsWith("%") ? parseFloat(alpha) / 100 : parseFloat(alpha) : 1;
    if (!Number.isFinite(a)) a = 1;
    return { r: ch(m[1], m[2]), g: ch(m[3], m[4]), b: ch(m[5], m[6]), a };
  }
  function luminance({ r, g, b }) {
    const lin = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  const hex2 = (n) => Math.round(clamp$1(n, 0, 255)).toString(16).padStart(2, "0");
  function normalizeHex(text2) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text2.trim());
    if (!m || !m[1]) return null;
    const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
    return `#${h.toLowerCase()}`;
  }
  function mixHex(a, b, t2) {
    const x = parseColor(a) ?? { r: 0, g: 0, b: 0 };
    const y = parseColor(b) ?? { r: 0, g: 0, b: 0 };
    return `#${hex2(x.r + (y.r - x.r) * t2)}${hex2(x.g + (y.g - x.g) * t2)}${hex2(x.b + (y.b - x.b) * t2)}`;
  }
  function readableOn(color) {
    const c = parseColor(color);
    if (!c) return "#ffffff";
    return luminance(c) > 0.4 ? "#111111" : "#ffffff";
  }
  function hexToHsv(hex) {
    const n = normalizeHex(hex) ?? "#000000";
    const r = parseInt(n.slice(1, 3), 16) / 255;
    const g = parseInt(n.slice(3, 5), 16) / 255;
    const b = parseInt(n.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = 0;
    if (d) h = max === r ? (g - b) / d % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
  }
  function hsvToHex({ h, s, v }) {
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round((v - v * s * clamp$1(Math.min(k, 4 - k))) * 255);
    };
    return `#${[f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
  }
  const PRESETS = [
    { id: "dark", label: "Dark", bg: "#111113", surface: "#1b1b1f", text: "#e6e6ea", accent: "#3ea6ff" },
    { id: "midnight", label: "Midnight (OLED black)", bg: "#000000", surface: "#0d0d0f", text: "#e4e4e7", accent: "#4cc2ff" },
    { id: "dim", label: "Dim blue", bg: "#15202b", surface: "#1c2a38", text: "#e1e8ed", accent: "#1d9bf0" },
    { id: "nord", label: "Nord", bg: "#2e3440", surface: "#3b4252", text: "#eceff4", accent: "#88c0d0" },
    { id: "dusk", label: "Dusk (violet)", bg: "#17141f", surface: "#221d2d", text: "#ece6f5", accent: "#c084fc" },
    { id: "forest", label: "Forest", bg: "#0f1712", surface: "#17221b", text: "#e3efe6", accent: "#4ade80" },
    { id: "rose", label: "Rose", bg: "#1a1215", surface: "#251a1e", text: "#f3e6ea", accent: "#fb7185" },
    { id: "coffee", label: "Coffee", bg: "#1c1714", surface: "#27201b", text: "#efe5da", accent: "#f0a35e" },
    { id: "sepia", label: "Sepia (light)", bg: "#efe6d6", surface: "#faf5eb", text: "#3d3326", accent: "#b5651d" },
    { id: "paper", label: "Soft light", bg: "#e9ecf0", surface: "#f6f7f9", text: "#1f2328", accent: "#0a7fd0" }
  ];
  const ACCENTS = {
    blue: "#3b82f6",
    cyan: "#06b6d4",
    green: "#22c55e",
    yellow: "#eab308",
    orange: "#f97316",
    red: "#ef4444",
    pink: "#ec4899",
    violet: "#8b5cf6"
  };
  function isDarkPalette(base) {
    const bg = parseHex(base.bg);
    return bg ? luminance(bg) < 0.3 : true;
  }
  function accentTokens(accent, muted, prefix = P) {
    const on = readableOn(accent);
    return {
      [`--${prefix}-primary`]: accent,
      [`--${prefix}-primary-foreground`]: on,
      [`--${prefix}-ring`]: accent,
      ...kitIconTokens(on, muted, prefix)
    };
  }
  function paletteTokens(p2, prefix = P) {
    const dark2 = isDarkPalette(p2);
    const soft = mixHex(p2.surface, p2.text, dark2 ? 0.1 : 0.07);
    const border = mixHex(p2.surface, p2.text, dark2 ? 0.16 : 0.13);
    const muted = mixHex(p2.text, p2.bg, 0.38);
    const v = (name) => `--${prefix}-${name}`;
    return {
      [v("background")]: p2.bg,
      [v("foreground")]: p2.text,
      [v("card")]: p2.surface,
      [v("card-foreground")]: p2.text,
      [v("popover")]: p2.surface,
      [v("popover-foreground")]: p2.text,
      [v("secondary")]: soft,
      [v("secondary-foreground")]: p2.text,
      [v("muted")]: soft,
      [v("muted-foreground")]: muted,
      [v("accent")]: soft,
      [v("accent-foreground")]: p2.text,
      [v("border")]: border,
      [v("input")]: border,
      ...accentTokens(p2.accent, muted, prefix)
    };
  }
  const channels = /* @__PURE__ */ new WeakMap();
  function applyTokens(node, tokens, channel = "default") {
    const map = channels.get(node) ?? /* @__PURE__ */ new Map();
    channels.set(node, map);
    for (const old of map.values()) for (const name of Object.keys(old)) node.style.removeProperty(name);
    if (tokens) map.set(channel, tokens);
    else map.delete(channel);
    const order = [...map.keys()].sort((a, b) => a === "palette" ? -1 : b === "palette" ? 1 : 0);
    for (const key of order) for (const [name, value] of Object.entries(map.get(key) ?? {})) node.style.setProperty(name, value);
  }
  function applyPalette(node, palette, prefix = P) {
    applyTokens(node, palette ? paletteTokens(palette, prefix) : null, "palette");
    node.style.colorScheme = palette ? isDarkPalette(palette) ? "dark" : "light" : "";
  }
  function applyAccent(node, accent, muted = "#a1a1aa", prefix = P) {
    applyTokens(node, accent ? accentTokens(accent, muted, prefix) : null, "accent");
  }
  function kitRootId() {
    return `${P}-root`;
  }
  let host$1 = null;
  const hostData = /* @__PURE__ */ new Map();
  const styledRoots = /* @__PURE__ */ new WeakSet();
  let watching = false;
  function hostCss() {
    const z = getKitConfig().hostZIndex;
    return [
      "all: initial",
      "display: block",
      "position: fixed",
      "top: 0",
      "left: 0",
      "width: 0",
      "height: 0",
      "overflow: visible",
      `z-index: ${z}`,
      // all: initial resets the font to the browser's serif default; inline !important beats :host rules
      `font: 400 14px/1.5 var(--${P}-font, system-ui, sans-serif)`,
      `color: var(--${P}-foreground, #fafafa)`
    ].map((rule) => `${rule} !important`).join("; ");
  }
  function createHost() {
    const node = document.createElement("div");
    node.id = kitRootId();
    node.style.cssText = hostCss();
    return node;
  }
  const REPLACED = /* @__PURE__ */ new Set(["VIDEO", "IMG", "CANVAS", "IFRAME", "EMBED", "OBJECT", "AUDIO"]);
  function fullscreenElement$1() {
    const doc = document;
    const fs = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    return fs && !REPLACED.has(fs.tagName) ? fs : null;
  }
  function hostParent() {
    const config2 = getKitConfig();
    if (config2.followFullscreen) {
      const fs = fullscreenElement$1();
      if (fs) return fs;
    }
    return config2.container?.() ?? document.documentElement;
  }
  let waitingForRoot = false;
  function placeHost$1() {
    if (!host$1) return;
    const parent = hostParent();
    if (!parent) {
      if (!waitingForRoot) {
        waitingForRoot = true;
        const retry = new MutationObserver(() => {
          if (!document.documentElement) return;
          retry.disconnect();
          waitingForRoot = false;
          placeHost$1();
        });
        retry.observe(document, { childList: true });
      }
      return;
    }
    if (host$1.parentNode !== parent) parent.appendChild(host$1);
  }
  function updateKeyboardInset() {
    const vv = window.visualViewport;
    const target = activeHost();
    if (!target || !vv) return;
    const zoomed = typeof vv.scale === "number" && Math.abs(vv.scale - 1) > 0.01;
    const inset2 = zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    target.style.setProperty(`--${P}-kb`, `${inset2}px`);
  }
  function activeHost() {
    const own = getKitConfig().root;
    return own ? own().host : host$1;
  }
  function watchPage() {
    if (watching) return;
    watching = true;
    document.addEventListener("fullscreenchange", placeHost$1);
    document.addEventListener("webkitfullscreenchange", placeHost$1);
    window.visualViewport?.addEventListener("resize", updateKeyboardInset);
    window.visualViewport?.addEventListener("scroll", updateKeyboardInset);
  }
  function mountKitStyles(root) {
    useStyles(...CORE_STYLES);
    if (styledRoots.has(root)) return root;
    styledRoots.add(root);
    const writer2 = sheetWriter(root, `${P}-kit-shadow-styles`);
    addStyleTarget({ update: () => writer2.write(usedCss()) });
    return root;
  }
  function getKitRoot() {
    const own = getKitConfig().root;
    if (own) {
      const root2 = mountKitStyles(own());
      watchPage();
      updateKeyboardInset();
      return root2;
    }
    const current = document.getElementById(kitRootId());
    if (current && current !== host$1 && current.shadowRoot) host$1 = current;
    else if (current && current !== host$1) current.remove();
    if (!host$1) host$1 = createHost();
    placeHost$1();
    watchPage();
    const root = host$1.shadowRoot ?? host$1.attachShadow({ mode: "open" });
    mountKitStyles(root);
    applyHostState();
    updateKeyboardInset();
    return root;
  }
  function applyHostState() {
    const node = activeHost();
    if (!node) return;
    delete node.dataset["theme"];
    delete node.dataset["accent"];
    hostData.forEach((value, key) => node.dataset[key] = value);
  }
  function portal(element) {
    getKitRoot().appendChild(element);
    return element;
  }
  const FOCUSABLE = [
    "a[href]",
    "button:not([disabled])",
    'input:not([disabled]):not([type="hidden"])',
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])'
  ].join(",");
  function getFocusable(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE)).filter(
      (node) => node.getClientRects().length > 0 && !node.closest("[inert]")
    );
  }
  const stack = [];
  let listening = false;
  function top() {
    return stack[stack.length - 1];
  }
  function onKeyDown(event) {
    const layer = top();
    if (!layer || event.key !== "Escape" || layer.escape === false || event.defaultPrevented) return;
    event.stopPropagation();
    event.preventDefault();
    layer.onDismiss("escape");
  }
  function onOutside(event) {
    const layer = top();
    if (!layer || layer.outside === false) return;
    if ((layer.outsideEvent ?? "pointerdown") !== event.type) return;
    const path = event.composedPath();
    const inside = [layer.element, ...layer.ignore ?? []].some((node) => node && path.includes(node));
    const exempt = path.some((node) => isElement(node) && node.hasAttribute(`data-${P}-dismiss-ignore`));
    if (!inside && !exempt) layer.onDismiss("outside");
  }
  function dismissable(element, options) {
    const layer = { element, ...options };
    stack.push(layer);
    if (!listening) {
      document.addEventListener("keydown", onKeyDown, true);
      document.addEventListener("pointerdown", onOutside, true);
      document.addEventListener("click", onOutside, true);
      listening = true;
    }
    return () => {
      const index = stack.indexOf(layer);
      if (index >= 0) stack.splice(index, 1);
      if (!stack.length && listening) {
        document.removeEventListener("keydown", onKeyDown, true);
        document.removeEventListener("pointerdown", onOutside, true);
        document.removeEventListener("click", onOutside, true);
        listening = false;
      }
    };
  }
  const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" };
  function computePosition(anchor, floating, { side = "bottom", align = "center", offset = 6, padding = 8 } = {}) {
    const a = isElement(anchor) ? anchor.getBoundingClientRect() : anchor;
    const w = floating.offsetWidth;
    const h = floating.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const room = {
      top: a.top - padding,
      bottom: vh - a.bottom - padding,
      left: a.left - padding,
      right: vw - a.right - padding
    };
    const need = side === "top" || side === "bottom" ? h + offset : w + offset;
    const finalSide = room[side] < need && room[OPPOSITE[side]] > room[side] ? OPPOSITE[side] : side;
    const alignAxis = (start2, size, length2) => align === "start" ? start2 : align === "end" ? start2 + size - length2 : start2 + (size - length2) / 2;
    let x;
    let y;
    if (finalSide === "top" || finalSide === "bottom") {
      y = finalSide === "top" ? a.top - offset - h : a.bottom + offset;
      x = alignAxis(a.left, a.width, w);
    } else {
      x = finalSide === "left" ? a.left - offset - w : a.right + offset;
      y = alignAxis(a.top, a.height, h);
    }
    const clamp2 = (value, size, max) => Math.max(padding, Math.min(value, max - size - padding));
    return { x: clamp2(x, w, vw), y: clamp2(y, h, vh), side: finalSide };
  }
  function autoPosition(anchor, floating, options = {}) {
    let frame2 = 0;
    const update = () => {
      frame2 = 0;
      const { x, y, side } = computePosition(anchor, floating, options);
      Object.assign(floating.style, { position: "fixed", left: `${x}px`, top: `${y}px` });
      floating.dataset["side"] = side;
    };
    const schedule = () => {
      if (!frame2) frame2 = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      if (frame2) cancelAnimationFrame(frame2);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }
  const hooks = /* @__PURE__ */ new WeakMap();
  function setValueHook(node, hook) {
    hooks.set(node, hook);
  }
  const ROOTS = ":host, .__P__-scope, .__P__-tokens";
  const at = (level) => `:host([data-motion="${level}"]), .__P__-scope[data-motion="${level}"]`;
  const SPRING_LINEAR = "linear(0, 0.04, 0.139, 0.271, 0.417, 0.561, 0.693, 0.807, 0.9, 0.971, 1.023, 1.056, 1.076, 1.083, 1.082, 1.075, 1.065, 1.053, 1.041, 1.029, 1.019, 1.011, 1.004, 0.999, 1)";
  const SPRING_BEZIER = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
  const M = {
    spring: `var(--__P__-ease-spring, ${SPRING_BEZIER})`,
    out: `var(--__P__-ease-out, ${EASE_OUT})`,
    in: "var(--__P__-ease-in, cubic-bezier(0.4, 0, 1, 1))",
    fast: "var(--__P__-dur-fast, 140ms)",
    dur: "var(--__P__-dur, 240ms)",
    slow: "var(--__P__-dur-slow, 420ms)",
    /** Amount of movement: multiply distances and scale deltas by it. */
    k: "var(--__P__-motion, 1)"
  };
  const off = {
    "--__P__-dur-fast": "0s",
    "--__P__-dur": "0s",
    "--__P__-dur-slow": "0s",
    "--__P__-motion": 0
  };
  const motionTokenStyles = defineStyles("motion-tokens", 19, css({
    [ROOTS]: {
      "--__P__-ease-spring": SPRING_BEZIER,
      "--__P__-ease-out": EASE_OUT,
      "--__P__-ease-in": "cubic-bezier(0.4, 0, 1, 1)",
      "--__P__-dur-fast": "140ms",
      "--__P__-dur": "240ms",
      "--__P__-dur-slow": "420ms",
      "--__P__-motion": 1
    },
    "@supports (transition-timing-function: linear(0, 1))": {
      [ROOTS]: { "--__P__-ease-spring": SPRING_LINEAR }
    },
    [at("subtle")]: { "--__P__-ease-spring": EASE_OUT, "--__P__-motion": 0.4 },
    [at("off")]: off,
    "@media (prefers-reduced-motion: reduce)": {
      [`${ROOTS}, ${at("full")}, ${at("subtle")}`]: off
    },
    // Pops in from the transform-origin, optionally shifted by --__P__-m-dx / --__P__-m-dy
    "@keyframes __P__-ui-m-pop-in": {
      from: {
        opacity: 0,
        transform: "translate(calc(var(--__P__-m-dx, 0px) * var(--__P__-motion, 1)), calc(var(--__P__-m-dy, 0px) * var(--__P__-motion, 1))) scale(calc(1 - 0.1 * var(--__P__-motion, 1)))"
      }
    },
    "@keyframes __P__-ui-m-pop-out": {
      to: { opacity: 0, transform: "scale(calc(1 - 0.05 * var(--__P__-motion, 1)))" }
    },
    "@keyframes __P__-ui-m-fade-in": { from: { opacity: 0 } },
    "@keyframes __P__-ui-m-fade-out": { to: { opacity: 0 } },
    // Draws a stroked path; give the path stroke-dasharray/-dashoffset 24 (Lucide's check is ~20 long)
    "@keyframes __P__-ui-m-draw": { to: { strokeDashoffset: 0 } }
  }));
  const live = ':not(:disabled):not([aria-disabled="true"])';
  const buttonMotionStyles = defineStyles("button-motion", 105, css({
    ".__P__-ui-btn": {
      transition: `background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s, box-shadow ${M.fast}, transform ${M.dur} ${M.spring}`,
      WebkitTapHighlightColor: "transparent"
    },
    "@media (hover: hover)": {
      [`.__P__-ui-btn${live}:not(.__P__-ui-btn--link):hover`]: { transform: `translateY(calc(-1px * ${M.k}))` }
    },
    [`.__P__-ui-btn${live}:active`]: {
      transform: `scale(calc(1 - 0.04 * ${M.k}))`,
      transitionDuration: `0.15s, 0.15s, 0.15s, 0.15s, ${M.fast}, 60ms`
    },
    ".__P__-ui-btn > .__P__-ui-btn__spinner.__P__-ui-spin": {
      animation: `__P__-ui-spin 0.8s linear infinite, __P__-ui-m-pop-in ${M.dur} ${M.spring}`
    },
    ".__P__-ui-btn > *": { transition: `opacity ${M.fast} ${M.out}, transform ${M.dur} ${M.spring}` },
    ".__P__-ui-btn[data-success]": { position: "relative" },
    '.__P__-ui-btn[data-success="in"]': {
      background: "var(--__P__-success)",
      borderColor: "transparent",
      color: "#ffffff",
      opacity: 1
    },
    '.__P__-ui-btn[data-success="in"] > :not(.__P__-ui-btn__check)': {
      opacity: 0,
      transform: `scale(calc(1 - 0.4 * ${M.k}))`
    },
    ".__P__-ui-btn > .__P__-ui-btn__check": {
      position: "absolute",
      inset: 0,
      margin: "auto",
      animation: `__P__-ui-m-pop-in ${M.slow} ${M.spring}`
    },
    ".__P__-ui-btn > .__P__-ui-btn__check path": {
      strokeDasharray: 24,
      strokeDashoffset: 24,
      animation: `__P__-ui-m-draw ${M.dur} ${M.out} calc(${M.fast} / 2) forwards`
    },
    '.__P__-ui-btn[data-success="out"] > .__P__-ui-btn__check': {
      animation: `__P__-ui-m-pop-out ${M.fast} ${M.in} forwards`
    }
  }));
  const LEVELS = ["full", "subtle", "off"];
  function getKitMotion() {
    return "full";
  }
  function motionLevel(node) {
    if (prefersReducedMotion()) return "off";
    let current = node ?? null;
    while (current) {
      const value = current.closest("[data-motion]")?.getAttribute("data-motion");
      if (value && LEVELS.includes(value)) return value;
      const root = current.getRootNode();
      current = root.nodeType === 11 && "host" in root ? root.host : null;
    }
    return getKitMotion();
  }
  const EXIT_MS = 160;
  const pending = /* @__PURE__ */ new WeakMap();
  function settle(node) {
    if (node.dataset["state"] === "closed") delete node.dataset["state"];
    node.inert = false;
  }
  function cancelLeave(node) {
    const timer = pending.get(node);
    if (timer === void 0) return false;
    clearTimeout(timer);
    pending.delete(node);
    settle(node);
    return true;
  }
  function leave(node, done, ms = EXIT_MS) {
    cancelLeave(node);
    if (!node.isConnected || motionLevel(node) === "off") {
      done();
      return;
    }
    node.dataset["state"] = "closed";
    node.inert = true;
    pending.set(
      node,
      window.setTimeout(() => {
        pending.delete(node);
        settle(node);
        done();
      }, ms)
    );
  }
  function button$2(options = {}) {
    useStyles(buttonStyles, motionTokenStyles, buttonMotionStyles);
    const { variant = "default", size = "default" } = options;
    const className = cx(`${P}-ui-btn`, `${P}-ui-btn--${variant}`, `${P}-ui-btn--size-${size}`, options.className);
    let btn;
    if ("href" in options && options.href !== void 0) {
      const link = el$2("a", { href: options.href, className });
      if (options.target) link.target = options.target;
      if (options.target === "_blank") link.rel = "noopener noreferrer";
      if (options.download) link.setAttribute("download", options.download === true ? "" : options.download);
      if (options.disabled) link.setAttribute("aria-disabled", "true");
      btn = link;
    } else {
      const o = options;
      btn = el$2("button", { type: o.type ?? "button", className, disabled: !!o.disabled });
    }
    if (options.id) btn.id = options.id;
    if (options.title) btn.title = options.title;
    if (options.ariaLabel) btn.setAttribute("aria-label", options.ariaLabel);
    if (options.onClick) btn.addEventListener("click", options.onClick);
    if (options.icon) btn.append(typeof options.icon === "string" ? kitIcon(options.icon) : options.icon);
    if (options.label) btn.append(el$2("span", { textContent: options.label }));
    if (options.iconRight) btn.append(kitIcon(options.iconRight));
    if (btn instanceof HTMLButtonElement && options.loading) setButtonLoading(btn, true);
    return btn;
  }
  function setButtonLoading(btn, loading) {
    const spinner = btn.querySelector(`:scope > .${P}-ui-btn__spinner`);
    if (!spinner) {
      btn.dataset["wasDisabled"] = String(btn.disabled);
      btn.prepend(kitIcon("loader-circle", `${P}-ui-spin ${P}-ui-btn__spinner`));
      btn.disabled = true;
    }
    btn.toggleAttribute("data-loading", loading);
    btn.setAttribute("aria-busy", String(loading));
  }
  function applyControlOptions(node, o) {
    if (o.id) node.id = o.id;
    if (o.name) node.name = o.name;
    if (o.value !== void 0) node.value = o.value;
    if (o.disabled) node.disabled = true;
    if (o.required) node.required = true;
    if (o.readOnly && !(node instanceof HTMLSelectElement)) node.readOnly = true;
    if (o.placeholder && !(node instanceof HTMLSelectElement)) node.placeholder = o.placeholder;
    if (o.invalid) node.setAttribute("aria-invalid", "true");
    if (o.ariaLabel) node.setAttribute("aria-label", o.ariaLabel);
    if (o.key) node.dataset["key"] = o.key;
    if (o.onInput) node.addEventListener("input", (e) => o.onInput(node.value, e));
    if (o.onChange) node.addEventListener("change", (e) => o.onChange(node.value, e));
  }
  function input(options = {}) {
    useStyles(inputStyles);
    const node = el$2("input", { type: options.type ?? "text", className: cx(`${P}-ui-input`, options.className) });
    if (options.min !== void 0) node.min = String(options.min);
    if (options.max !== void 0) node.max = String(options.max);
    if (options.step !== void 0) node.step = String(options.step);
    if (options.autocomplete) node.autocomplete = options.autocomplete;
    applyControlOptions(node, options);
    return node;
  }
  function textarea(options = {}) {
    useStyles(inputStyles, textareaStyles);
    const node = el$2("textarea", { className: cx(`${P}-ui-textarea`, options.className), rows: options.rows ?? 3 });
    if (options.resize) node.style.resize = options.resize;
    applyControlOptions(node, options);
    return node;
  }
  function select(options) {
    useStyles(inputStyles, selectStyles);
    const node = el$2(
      "select",
      { className: cx(`${P}-ui-select`, options.className) },
      options.options.map((opt) => {
        const o = typeof opt === "string" ? { value: opt } : opt;
        return el$2("option", { value: o.value, textContent: o.label ?? o.value, disabled: !!o.disabled });
      })
    );
    applyControlOptions(node, options);
    return node;
  }
  const comboboxStyles = defineStyles(
    "combobox",
    135,
    String.raw`
.__P__-ui-combobox { display: inline-flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; height: 36px;
  padding: 0 10px 0 12px; border: 1px solid var(--__P__-input); border-radius: var(--__P__-radius); background: transparent; color: var(--__P__-foreground);
  font-size: 14px; text-align: left; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
.__P__-ui-combobox:hover { border-color: color-mix(in srgb, var(--__P__-foreground) 25%, var(--__P__-input)); }
.__P__-ui-combobox:disabled { opacity: .5; cursor: not-allowed; }
.__P__-ui-combobox[aria-expanded="true"] { border-color: var(--__P__-ring); }
.__P__-ui-combobox__value { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.__P__-ui-combobox__value--placeholder { color: var(--__P__-muted-foreground); }
.__P__-ui-combobox__chevron { opacity: .6; }
.__P__-ui-popover.__P__-ui-combobox__popover { display: flex; flex-direction: column; gap: 4px; width: auto; max-width: min(360px, calc(100vw - 16px)); padding: 4px; }
.__P__-ui-input.__P__-ui-combobox__search { height: 32px; }
.__P__-ui-combobox__list { list-style: none; margin: 0; padding: 0; max-height: min(280px, calc(45 * var(--__P__-vh, 1vh))); overflow-y: auto; overscroll-behavior: contain; }
.__P__-ui-combobox__option { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: calc(var(--__P__-radius) - 2px); font-size: 13px; cursor: pointer; user-select: none; }
.__P__-ui-combobox__option[data-active] { background: var(--__P__-accent); color: var(--__P__-accent-foreground); }
.__P__-ui-combobox__option[aria-disabled="true"] { opacity: .5; cursor: not-allowed; }
.__P__-ui-combobox__label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.__P__-ui-combobox__hint { flex: none; font-size: 12px; color: var(--__P__-muted-foreground); }
.__P__-ui-combobox__check { width: 14px; height: 14px; flex: none; }
.__P__-ui-combobox__empty { padding: 16px 8px; text-align: center; font-size: 13px; color: var(--__P__-muted-foreground); }
.__P__-ui-combobox__empty[hidden] { display: none; }
`
  );
  function pillRules(container, active2) {
    return {
      [container]: { position: "relative", isolation: "isolate" },
      [`${container}[data-pill]::before`]: {
        content: '""',
        position: "absolute",
        top: 0,
        left: 0,
        zIndex: -1,
        width: "var(--__P__-pill-w, 0px)",
        height: "var(--__P__-pill-h, 0px)",
        // The translate property, not transform, so a look's scale squash pivots on the pill itself
        translate: "var(--__P__-pill-x, 0px) var(--__P__-pill-y, 0px)",
        borderRadius: "calc(var(--__P__-radius) - 2px)",
        background: "var(--__P__-background)",
        boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
        pointerEvents: "none"
      },
      [`${container}[data-pill="on"]::before`]: {
        transition: `translate ${M.slow} ${M.spring}, width ${M.slow} ${M.spring}, height ${M.slow} ${M.spring}`
      },
      [`${container}[data-pill] ${active2}`]: { background: "transparent", boxShadow: "none" }
    };
  }
  function originRules(name, gap) {
    return {
      [`${name}, ${name}[data-side="bottom"]`]: { transformOrigin: "top center", "--__P__-m-dx": "0px", "--__P__-m-dy": `${-gap}px` },
      [`${name}[data-side="top"]`]: { transformOrigin: "bottom center", "--__P__-m-dx": "0px", "--__P__-m-dy": `${gap}px` },
      [`${name}[data-side="left"]`]: { transformOrigin: "right center", "--__P__-m-dx": `${gap}px`, "--__P__-m-dy": "0px" },
      [`${name}[data-side="right"]`]: { transformOrigin: "left center", "--__P__-m-dx": `${-gap}px`, "--__P__-m-dy": "0px" }
    };
  }
  const popoverMotionStyles = defineStyles("popover-motion", 245, css({
    ...originRules(".__P__-ui-popover", 6),
    ".__P__-ui-popover": { animation: `__P__-ui-m-pop-in ${M.dur} ${M.spring}` },
    '.__P__-ui-popover[data-state="closed"]': { animation: `__P__-ui-m-pop-out ${M.fast} ${M.in} forwards` }
  }));
  function popover(options) {
    useStyles(popoverStyles, motionTokenStyles, popoverMotionStyles);
    const { trigger } = options;
    const element = el$2("div", { id: uid(`${P}-ui-popover`), className: cx(`${P}-ui-popover`, options.className) });
    element.setAttribute("role", "dialog");
    element.tabIndex = -1;
    if (options.ariaLabel) element.setAttribute("aria-label", options.ariaLabel);
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", element.id);
    let rendered = false;
    let cleanup = [];
    const close2 = (restoreFocus = true) => {
      if (!cleanup.length) return;
      cleanup.forEach((fn) => fn());
      cleanup = [];
      leave(element, () => element.remove());
      trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) trigger.focus({ preventScroll: true });
      options.onOpenChange?.(false);
    };
    const open2 = () => {
      if (cleanup.length) return;
      cancelLeave(element);
      if (!rendered) {
        element.append(...resolveContent(options.content).filter((c) => !!c));
        rendered = true;
      }
      portal(element);
      trigger.setAttribute("aria-expanded", "true");
      cleanup.push(
        autoPosition(trigger, element, { side: "bottom", align: "center", ...options }),
        dismissable(element, {
          ignore: [trigger],
          onDismiss: (reason) => close2(reason === "escape")
        })
      );
      requestAnimationFrame(() => (getFocusable(element)[0] ?? element).focus({ preventScroll: true }));
      options.onOpenChange?.(true);
    };
    const toggle = () => cleanup.length ? close2() : open2();
    trigger.addEventListener("click", toggle);
    return { open: open2, close: () => close2(), toggle, isOpen: () => cleanup.length > 0, element };
  }
  function foldText(value) {
    return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }
  function filterOptions(options, query) {
    const words = foldText(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [...options];
    const scored = [];
    options.forEach((option, index) => {
      const label = foldText(text(option.label));
      const hay = `${label} ${foldText(option.value)} ${foldText(text(option.hint))} ${foldText(option.keywords ?? "")}`;
      if (!words.every((w) => hay.includes(w))) return;
      const first = words[0] ?? "";
      scored.push({ option, rank: label.startsWith(first) ? 0 : label.includes(first) ? 1 : 2, index });
    });
    return scored.sort((a, b) => a.rank - b.rank || a.index - b.index).map((s) => s.option);
  }
  const setters$1 = /* @__PURE__ */ new WeakMap();
  function getComboboxValue(trigger) {
    return trigger.dataset["value"] ?? "";
  }
  function combobox(options) {
    useStyles(inputStyles, popoverStyles, comboboxStyles);
    const listId = uid(`${P}-ui-combobox`);
    const valueText = el$2("span", { className: `${P}-ui-combobox__value` });
    const trigger = el$2("button", { type: "button", className: cx(`${P}-ui-combobox`, options.className), disabled: !!options.disabled }, [
      valueText,
      kitIcon("chevrons-up-down", `${P}-ui-combobox__chevron`)
    ]);
    trigger.setAttribute("aria-label", text(options.ariaLabel));
    if (options.id) trigger.id = options.id;
    if (options.key) trigger.dataset["key"] = options.key;
    const search = el$2("input", { type: "text", className: `${P}-ui-input ${P}-ui-combobox__search`, autocomplete: "off", spellcheck: false });
    search.setAttribute("role", "combobox");
    search.setAttribute("aria-autocomplete", "list");
    search.setAttribute("aria-expanded", "true");
    search.setAttribute("aria-controls", listId);
    search.placeholder = text(options.searchPlaceholder ?? kitString("search"));
    search.setAttribute("aria-label", search.placeholder);
    const list = el$2("ul", { id: listId, className: `${P}-ui-combobox__list` });
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", text(options.ariaLabel));
    const empty = el$2("div", { className: `${P}-ui-combobox__empty`, textContent: text(options.emptyText ?? kitString("noResults")) });
    let current = null;
    let shown2 = [];
    let active2 = -1;
    const show = (value) => {
      const option = value === null ? void 0 : options.options.find((o) => o.value === value);
      current = option ? option.value : null;
      trigger.dataset["value"] = current ?? "";
      valueText.textContent = option ? text(option.label) : text(options.placeholder);
      valueText.classList.toggle(`${P}-ui-combobox__value--placeholder`, !option);
    };
    setters$1.set(trigger, show);
    setValueHook(trigger, { get: () => current ?? "", set: (v) => show(v || null) });
    const setActive = (index, scroll = true) => {
      const items = list.children;
      if (active2 >= 0) items[active2]?.removeAttribute("data-active");
      active2 = index;
      const item = items[index];
      if (!item) {
        search.removeAttribute("aria-activedescendant");
        return;
      }
      item.setAttribute("data-active", "");
      search.setAttribute("aria-activedescendant", item.id);
      if (scroll && typeof item.scrollIntoView === "function") item.scrollIntoView({ block: "nearest" });
    };
    const choose = (option) => {
      if (option.disabled) return;
      const changed2 = option.value !== current;
      show(option.value);
      pop.close();
      if (changed2) options.onChange?.(option.value);
    };
    const render = () => {
      shown2 = filterOptions(options.options, search.value);
      list.replaceChildren(
        ...shown2.map((option, i) => {
          const item = el$2("li", { id: `${listId}-${i}`, className: `${P}-ui-combobox__option` }, [
            el$2("span", { className: `${P}-ui-combobox__label`, textContent: text(option.label) }),
            option.hint ? el$2("span", { className: `${P}-ui-combobox__hint`, textContent: text(option.hint) }) : null,
            option.value === current ? kitIcon("check", `${P}-ui-combobox__check`) : null
          ]);
          item.setAttribute("role", "option");
          item.dataset["value"] = option.value;
          item.setAttribute("aria-selected", String(option.value === current));
          if (option.disabled) item.setAttribute("aria-disabled", "true");
          item.addEventListener("pointerdown", (e) => e.preventDefault());
          item.addEventListener("click", () => choose(option));
          item.addEventListener("pointermove", () => active2 !== i && setActive(i, false));
          return item;
        })
      );
      empty.hidden = shown2.length > 0;
      const selected = shown2.findIndex((o) => o.value === current);
      active2 = -1;
      setActive(search.value ? shown2.findIndex((o) => !o.disabled) : Math.max(0, selected));
    };
    search.addEventListener("input", render);
    search.addEventListener("keydown", (event) => {
      const enabled = (from, dir) => {
        for (let i = from; i >= 0 && i < shown2.length; i += dir) if (!shown2[i]?.disabled) return i;
        return -1;
      };
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const dir = event.key === "ArrowDown" ? 1 : -1;
        const next = enabled(active2 + dir, dir);
        if (next >= 0) setActive(next);
      } else if (event.key === "PageDown" || event.key === "PageUp") {
        event.preventDefault();
        const dir = event.key === "PageDown" ? 1 : -1;
        const next = enabled(Math.min(shown2.length - 1, Math.max(0, active2 + dir * 8)), dir);
        if (next >= 0) setActive(next);
      } else if (event.key === "Enter") {
        event.preventDefault();
        const option = shown2[active2];
        if (option) choose(option);
      } else if (event.key === "Tab") {
        pop.close();
      }
    });
    const pop = popover({
      trigger,
      ariaLabel: text(options.ariaLabel),
      className: `${P}-ui-combobox__popover`,
      side: "bottom",
      align: "start",
      content: () => [search, list, empty],
      onOpenChange: (open2) => {
        trigger.setAttribute("aria-expanded", String(open2));
        if (!open2) return;
        pop.element.style.minWidth = `${Math.max(220, trigger.offsetWidth)}px`;
        search.value = "";
        render();
      }
    });
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        pop.open();
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== " ") {
        event.preventDefault();
        pop.open();
        search.value = event.key;
        render();
      }
    });
    show(options.value ?? null);
    return trigger;
  }
  const layers = "linear-gradient(var(--__P__-primary), var(--__P__-primary)), var(--__P__-check)";
  const checkboxMotionStyles = defineStyles("checkbox-motion", 145, css({
    ".__P__-ui-checkbox": {
      transition: `background-color 0.15s, transform ${M.dur} ${M.spring}`,
      WebkitTapHighlightColor: "transparent"
    },
    ".__P__-ui-checkbox:active:not(:disabled)": {
      transform: `scale(calc(1 - 0.12 * ${M.k}))`,
      transitionDuration: "0.15s, 60ms"
    },
    ".__P__-ui-checkbox:checked": {
      animation: `__P__-ui-m-check-pop ${M.slow} ${M.out}, __P__-ui-m-check-draw ${M.dur} ${M.out}`
    },
    ".__P__-ui-checkbox:indeterminate": { animation: `__P__-ui-m-check-pop ${M.slow} ${M.out}` },
    "@keyframes __P__-ui-m-check-pop": {
      "0%": { transform: `scale(calc(1 - 0.15 * ${M.k}))` },
      "45%": { transform: `scale(calc(1 + 0.15 * ${M.k}))` },
      "100%": { transform: "scale(1)" }
    },
    "@keyframes __P__-ui-m-check-draw": {
      from: { backgroundImage: layers, backgroundSize: "16px 16px, 12px", backgroundPosition: "0 0, center" },
      to: { backgroundImage: layers, backgroundSize: "16px 16px, 12px", backgroundPosition: "16px 0, center" }
    }
  }));
  function checkbox(options = {}) {
    useStyles(checkboxStyles, motionTokenStyles, checkboxMotionStyles);
    const node = el$2("input", {
      type: "checkbox",
      className: cx(`${P}-ui-checkbox`, options.className),
      checked: !!options.checked,
      disabled: !!options.disabled
    });
    node.indeterminate = !!options.indeterminate;
    if (options.id) node.id = options.id;
    if (options.name) node.name = options.name;
    if (options.ariaLabel) node.setAttribute("aria-label", options.ariaLabel);
    if (options.onChange) node.addEventListener("change", (e) => options.onChange(node.checked, e));
    return node;
  }
  const stretch = `scaleX(calc(1 + 0.25 * ${M.k}))`;
  const switchMotionStyles = defineStyles("switch-motion", 155, css({
    ".__P__-ui-switch": { transition: `background-color ${M.dur} ${M.out}`, WebkitTapHighlightColor: "transparent" },
    ".__P__-ui-switch__thumb": {
      transformOrigin: "left center",
      transition: `transform ${M.slow} ${M.spring}`
    },
    '.__P__-ui-switch[aria-checked="true"] .__P__-ui-switch__thumb': { transformOrigin: "right center" },
    ".__P__-ui-switch:active:not(:disabled) .__P__-ui-switch__thumb": { transform: stretch, transitionDuration: M.dur },
    '.__P__-ui-switch[aria-checked="true"]:active:not(:disabled) .__P__-ui-switch__thumb': {
      transform: `translateX(16px) ${stretch}`
    }
  }));
  function switchControl(options = {}) {
    useStyles(switchStyles, motionTokenStyles, switchMotionStyles);
    const node = el$2(
      "button",
      { type: "button", className: cx(`${P}-ui-switch`, options.className), disabled: !!options.disabled },
      [el$2("span", { className: `${P}-ui-switch__thumb` })]
    );
    node.setAttribute("role", "switch");
    if (options.id) node.id = options.id;
    if (options.ariaLabel) node.setAttribute("aria-label", options.ariaLabel);
    setSwitch(node, !!options.checked);
    if (options.key) node.dataset["key"] = options.key;
    setValueHook(node, { get: () => String(isSwitchOn(node)), set: (v) => setSwitch(node, v === "true") });
    node.addEventListener("click", () => {
      setSwitch(node, !isSwitchOn(node));
      options.onChange?.(isSwitchOn(node));
    });
    return node;
  }
  function isSwitchOn(node) {
    return node.getAttribute("aria-checked") === "true";
  }
  function setSwitch(node, checked) {
    node.setAttribute("aria-checked", String(checked));
    node.dataset["state"] = checked ? "checked" : "unchecked";
  }
  const rest = { transition: `transform ${M.slow} ${M.spring}, box-shadow ${M.dur} ${M.out}` };
  const held = {
    transform: `scale(calc(1 + 0.3 * ${M.k}))`,
    boxShadow: "0 0 0 4px color-mix(in srgb, var(--__P__-primary) 20%, transparent), 0 1px 3px rgba(0,0,0,0.3)",
    transitionDuration: `${M.dur}, ${M.fast}`
  };
  const sliderMotionStyles = defineStyles("slider-motion", 165, css({
    ".__P__-ui-slider__input::-webkit-slider-thumb": rest,
    ".__P__-ui-slider__input::-moz-range-thumb": rest,
    ".__P__-ui-slider__input:active:not(:disabled)::-webkit-slider-thumb": held,
    ".__P__-ui-slider__input:active:not(:disabled)::-moz-range-thumb": held
  }));
  const syncers = /* @__PURE__ */ new WeakMap();
  const rangeOf = (node) => (
    // localName, not instanceof: the node may come from another realm (a userscript sandbox)
    isTag(node, "input") ? node : node.querySelector(`.${P}-ui-slider__input`)
  );
  function slider(options = {}) {
    useStyles(sliderStyles, motionTokenStyles, sliderMotionStyles);
    const { min = 0, max = 100, step = 1 } = options;
    const range = el$2("input", { type: "range", className: `${P}-ui-slider__input`, disabled: !!options.disabled });
    range.min = String(min);
    range.max = String(max);
    range.step = String(step);
    range.value = String(options.value ?? min);
    if (options.id) range.id = options.id;
    if (options.ariaLabel) range.setAttribute("aria-label", options.ariaLabel);
    const format2 = typeof options.showValue === "function" ? options.showValue : (v) => String(v);
    const output = options.showValue ? el$2("output", { className: `${P}-ui-slider__value` }) : null;
    const sync = () => {
      const value = Number(range.value);
      range.style.setProperty(`--${P}-ui-fill`, `${(value - min) / (max - min || 1) * 100}%`);
      if (output) output.textContent = format2(value);
    };
    syncers.set(range, sync);
    range.addEventListener("input", () => {
      sync();
      options.onInput?.(Number(range.value));
    });
    if (options.onChange) range.addEventListener("change", () => options.onChange(Number(range.value)));
    sync();
    return el$2("div", { className: cx(`${P}-ui-slider`, options.className) }, [range, output]);
  }
  function setSliderValue(node, value) {
    const range = rangeOf(node);
    if (!range) return;
    range.value = String(value);
    syncers.get(range)?.();
  }
  function offsetIn(item, container) {
    let x = 0;
    let y = 0;
    let node = item;
    while (node && node !== container) {
      x += node.offsetLeft;
      y += node.offsetTop;
      const parent = node.offsetParent;
      if (parent && parent !== container) {
        x += parent.clientLeft;
        y += parent.clientTop;
      }
      node = parent;
    }
    return [x, y];
  }
  function pillTracker(container, active2, watch = []) {
    let last = null;
    const update = () => {
      const item = active2();
      if (!item) {
        delete container.dataset["pill"];
        return;
      }
      if (!item.offsetWidth) return;
      const set = (name, px2) => container.style.setProperty(`--${P}-pill-${name}`, `${px2}px`);
      if (container.dataset["pill"] === "on" && item !== last) container.dataset["pillMove"] = container.dataset["pillMove"] === "a" ? "b" : "a";
      last = item;
      const [x, y] = offsetIn(item, container);
      set("x", x);
      set("y", y);
      set("w", item.offsetWidth);
      set("h", item.offsetHeight);
      if (container.dataset["pill"] !== "on") {
        container.dataset["pill"] = "still";
        void container.offsetWidth;
        container.dataset["pill"] = "on";
      }
    };
    let observer = null;
    if (typeof ResizeObserver === "function") {
      observer = new ResizeObserver(() => update());
      observer.observe(container);
      watch.forEach((node) => observer?.observe(node));
    }
    return Object.assign(update, { disconnect: () => observer?.disconnect() });
  }
  const seg = {
    box: (look) => `.__P__-ui-seg--${look}`,
    item: ".__P__-ui-seg__item",
    active: '[aria-checked="true"]'
  };
  const tab = {
    box: (look) => `.__P__-ui-tabs--${look} > .__P__-ui-tabs__list`,
    item: ".__P__-ui-tabs__trigger",
    active: '[aria-selected="true"]'
  };
  function looks(t2) {
    const on = (look) => `${t2.box(look)} ${t2.item}${t2.active}`;
    const pill = (look) => `${t2.box(look)}[data-pill]::before`;
    return String.raw`
${on("accent")} { background: var(--__P__-primary); color: var(--__P__-primary-foreground); box-shadow: none; }
${pill("accent")} { background: var(--__P__-primary); box-shadow: 0 2px 10px -3px color-mix(in srgb, var(--__P__-primary) 70%, transparent); }
${t2.box("accent")}[data-pill] ${t2.item}${t2.active} { color: var(--__P__-primary-foreground); }

${t2.box("soft")} { background: transparent; }
${on("soft")} { background: color-mix(in srgb, var(--__P__-primary) 16%, transparent); color: var(--__P__-primary); box-shadow: none; }
${pill("soft")} { background: color-mix(in srgb, var(--__P__-primary) 16%, transparent); box-shadow: none; }
${t2.box("soft")} ${t2.item}:hover:not(${t2.active}) { color: var(--__P__-foreground); background: color-mix(in srgb, var(--__P__-foreground) 6%, transparent); }

${t2.box("outline")} { background: transparent; box-shadow: inset 0 0 0 1px var(--__P__-border); }
${on("outline")} { background: var(--__P__-muted); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--__P__-foreground) 22%, transparent); }
${pill("outline")} { background: var(--__P__-muted); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--__P__-foreground) 22%, transparent); }

${t2.box("underline")} { height: auto; padding: 0; gap: 4px; border-radius: 0; background: transparent; box-shadow: inset 0 -1px 0 var(--__P__-border); }
${t2.box("underline")} ${t2.item} { min-height: 36px; padding: 0 10px; border-radius: 0; }
${on("underline")} { background: transparent; color: var(--__P__-foreground); box-shadow: inset 0 -2px 0 var(--__P__-primary); }
${pill("underline")} {
  height: 2px;
  translate: var(--__P__-pill-x, 0px) calc(var(--__P__-pill-y, 0px) + var(--__P__-pill-h, 2px) - 2px);
  border-radius: 2px;
  background: var(--__P__-primary);
  box-shadow: 0 0 8px color-mix(in srgb, var(--__P__-primary) 60%, transparent);
}
`;
  }
  const squash = (name) => String.raw`
@keyframes ${name} {
  0% { scale: 1 1; }
  35% { scale: var(--__P__-pill-sx) var(--__P__-pill-sy); }
  100% { scale: 1 1; }
}`;
  const switchLookStyles = defineStyles(
    "switch-looks",
    325,
    String.raw`
:is(.__P__-ui-seg, .__P__-ui-tabs__list, .__P__-ui-nav__list) {
  --__P__-pill-sx: calc(1 + 0.1 * ${M.k});
  --__P__-pill-sy: calc(1 - 0.12 * ${M.k});
}
:is(.__P__-ui-seg--vertical, .__P__-ui-nav__list) {
  --__P__-pill-sx: calc(1 - 0.05 * ${M.k});
  --__P__-pill-sy: calc(1 + 0.12 * ${M.k});
}
:is(.__P__-ui-seg, .__P__-ui-tabs__list, .__P__-ui-nav__list)[data-pill-move="a"]::before { animation: __P__-ui-pill-squash-a ${M.slow} ${M.out}; }
:is(.__P__-ui-seg, .__P__-ui-tabs__list, .__P__-ui-nav__list)[data-pill-move="b"]::before { animation: __P__-ui-pill-squash-b ${M.slow} ${M.out}; }
${squash("__P__-ui-pill-squash-a")}
${squash("__P__-ui-pill-squash-b")}

.__P__-ui-seg--vertical { flex-direction: column; align-items: stretch; height: auto; }
.__P__-ui-seg--vertical .__P__-ui-seg__item { justify-content: flex-start; min-height: 30px; height: auto; flex: 0 0 auto; }

/* The chosen item's icon pops once when it is picked */
:is(.__P__-ui-seg__item[aria-checked="true"], .__P__-ui-tabs__trigger[aria-selected="true"]) > .__P__-ui-icon { animation: __P__-ui-look-pop ${M.dur} ${M.spring}; }
@keyframes __P__-ui-look-pop { 40% { scale: calc(1 + 0.22 * ${M.k}); } }
.__P__-ui-tabs__trigger { gap: 6px; }
.__P__-ui-tabs__trigger > .__P__-ui-icon { width: 16px; height: 16px; flex-shrink: 0; }
${looks(seg)}
${looks(tab)}
`
  );
  const tilesStyles = defineStyles(
    "tiles",
    400,
    String.raw`
.__P__-ui-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--__P__-tile-min, 104px), 1fr)); gap: 6px; width: 100%; }
.__P__-ui-tile { display: flex; flex-direction: column; align-items: stretch; gap: 5px; padding: 6px; border-radius: calc(var(--__P__-radius) + 2px); cursor: pointer;
  border: 1px solid var(--__P__-border); background: var(--__P__-card); color: var(--__P__-foreground); font: 500 11px/1.25 var(--__P__-font); text-align: left;
  transition: border-color .15s, box-shadow .15s, transform .15s; }
.__P__-ui-tile:hover { border-color: color-mix(in srgb, var(--__P__-foreground) 30%, var(--__P__-border)); }
.__P__-ui-tile:active { transform: scale(.97); }
.__P__-ui-tile[aria-checked="true"] { border-color: var(--__P__-primary); box-shadow: 0 0 0 1px var(--__P__-primary); }
.__P__-ui-tile:disabled { opacity: .5; cursor: not-allowed; }
.__P__-ui-tile:focus-visible { outline: 2px solid var(--__P__-ring); outline-offset: 2px; }
.__P__-ui-tile__sample { display: grid; place-items: center; height: var(--__P__-tile-sample, 38px); border-radius: var(--__P__-radius); overflow: hidden; background: var(--__P__-muted); }
.__P__-ui-tile__sample > svg { max-width: 100%; max-height: 100%; }
.__P__-ui-tile__label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.__P__-ui-tile__hint { color: var(--__P__-muted-foreground); font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`
  );
  const swatchStyles = defineStyles(
    "swatches",
    420,
    String.raw`
.__P__-ui-sw { display: block; width: 100%; height: 100%; }
.__P__-ui-sw-dot { display: block; width: 18px; height: 18px; border-radius: 999px; box-shadow: 0 0 0 2px rgba(255,255,255,.18), 0 1px 3px rgba(0,0,0,.3); }
.__P__-ui-sw-dot--none { background: transparent; border: 1.5px dashed var(--__P__-muted-foreground); box-shadow: none; }
.__P__-ui-sw-text { font-size: 18px; line-height: 1; color: var(--__P__-muted-foreground); }
.__P__-ui-sw-corner { display: block; width: 26px; height: 26px; background: var(--__P__-primary); opacity: .85; }
.__P__-ui-sw-backdrop { display: grid; place-items: center; color: var(--__P__-t-text); }
.__P__-ui-sw-backdrop .__P__-ui-icon { width: 18px; height: 18px; opacity: .7; }
.__P__-ui-sw-font { font-size: 17px; line-height: 1; color: var(--__P__-foreground); }
`
  );
  const colorPickerStyles = defineStyles(
    "color-picker",
    440,
    String.raw`
.__P__-ui-cp-trigger { display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 10px 0 4px; border: 1px solid var(--__P__-border); border-radius: var(--__P__-radius);
  background: var(--__P__-card); color: var(--__P__-foreground); font: 500 12px/1 ui-monospace, SFMono-Regular, Consolas, monospace; cursor: pointer; transition: border-color .15s; }
.__P__-ui-cp-trigger:hover, .__P__-ui-cp-trigger[aria-expanded="true"] { border-color: var(--__P__-ring); }
.__P__-ui-cp-trigger:focus-visible { outline: 2px solid var(--__P__-ring); outline-offset: 2px; }
.__P__-ui-cp-chip { width: 24px; height: 24px; border-radius: calc(var(--__P__-radius) - 2px); box-shadow: inset 0 0 0 1px rgba(127,127,127,.35); }
.__P__-ui-popover.__P__-ui-cp { width: 248px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.__P__-ui-cp-sv { position: relative; height: 150px; border-radius: calc(var(--__P__-radius) - 2px); cursor: crosshair; touch-action: none;
  background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, var(--__P__-cp-hue, red)); }
.__P__-ui-cp-hue { position: relative; height: 12px; border-radius: 999px; cursor: pointer; touch-action: none; margin: 0 6px;
  background: linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00); }
.__P__-ui-cp-thumb { position: absolute; width: 16px; height: 16px; border-radius: 999px; transform: translate(-50%, -50%); top: 50%;
  border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.35), 0 2px 6px rgba(0,0,0,.35); outline: none; }
.__P__-ui-cp-thumb:focus-visible { box-shadow: 0 0 0 1px rgba(0,0,0,.35), 0 0 0 4px var(--__P__-ring); }
.__P__-ui-cp-row { display: flex; align-items: center; gap: 8px; }
.__P__-ui-cp-preview { flex: none; width: 32px; height: 32px; border-radius: var(--__P__-radius); box-shadow: inset 0 0 0 1px rgba(127,127,127,.35); }
.__P__-ui-input.__P__-ui-cp-hex { flex: 1 1 auto; min-width: 0; height: 32px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; text-transform: lowercase; }
.__P__-ui-cp-swatches { display: grid; grid-template-columns: repeat(9, 1fr); gap: 5px; border-top: 1px solid var(--__P__-border); padding-top: 10px; }
.__P__-ui-cp-swatch { aspect-ratio: 1; border: 0; border-radius: 999px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(127,127,127,.35); transition: transform .12s; }
.__P__-ui-cp-swatch:hover { transform: scale(1.15); }
.__P__-ui-cp-swatch:focus-visible { outline: 2px solid var(--__P__-ring); outline-offset: 2px; }
`
  );
  const schematicStyles = defineStyles(
    "schematic",
    450,
    String.raw`
.__P__-ui-schem { display: block; width: 100%; height: 100%; overflow: visible; }
.__P__-ui-schem__dim { fill: none; stroke: var(--__P__-muted-foreground); stroke-width: 1.2; }
.__P__-ui-schem__ink { fill: none; stroke: var(--__P__-foreground); stroke-width: 1.6; stroke-linecap: round; }
.__P__-ui-schem__solid { fill: var(--__P__-foreground); stroke: none; }
.__P__-ui-schem__soft { fill: color-mix(in srgb, var(--__P__-primary) 28%, transparent); stroke: none; }
.__P__-ui-schem__accent { fill: var(--__P__-primary); stroke: none; }
text.__P__-ui-schem__dim, text.__P__-ui-schem__ink, text.__P__-ui-schem__solid { stroke: none; fill: var(--__P__-foreground); font: 600 9px/1 var(--__P__-font); }
text.__P__-ui-schem__dim { fill: var(--__P__-muted-foreground); }
`
  );
  const tileValue = (tile) => tile.getAttribute("data-value") ?? "";
  function tilesOf(group) {
    return Array.from(group.querySelectorAll(`:scope > .${P}-ui-tile`));
  }
  function setTilesValue(group, value) {
    for (const tile of tilesOf(group)) {
      const on = tileValue(tile) === value;
      tile.setAttribute("aria-checked", String(on));
      tile.tabIndex = on ? 0 : -1;
    }
    group.dataset["value"] = value;
  }
  function getTilesValue(group) {
    return group.dataset["value"] ?? "";
  }
  function optionTiles(options) {
    useStyles(tilesStyles);
    const group = el$2("div", { className: cx(`${P}-ui-tiles`, options.className) });
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", text(options.ariaLabel));
    if (options.key) group.dataset["key"] = options.key;
    if (options.minWidth) group.style.setProperty(`--${P}-tile-min`, `${options.minWidth}px`);
    if (options.sampleHeight) group.style.setProperty(`--${P}-tile-sample`, `${options.sampleHeight}px`);
    const choose = (tile, focus) => {
      const value = tileValue(tile);
      if (value === getTilesValue(group)) return;
      setTilesValue(group, value);
      if (focus) tile.focus();
      options.onChange?.(value);
    };
    for (const o of options.options) {
      const label = text(o.label);
      const sample = o.preview?.(o.value);
      const tile = el$2("button", { type: "button", className: `${P}-ui-tile`, title: label, disabled: !!o.disabled }, [
        sample ? el$2("span", { className: `${P}-ui-tile__sample` }, [sample]) : null,
        el$2("span", { className: `${P}-ui-tile__label`, textContent: label }),
        o.hint ? el$2("span", { className: `${P}-ui-tile__hint`, textContent: text(o.hint) }) : null
      ]);
      tile.setAttribute("role", "radio");
      tile.setAttribute("data-value", o.value);
      tile.addEventListener("click", () => choose(tile, false));
      group.append(tile);
    }
    group.addEventListener("keydown", (event) => {
      const tiles2 = tilesOf(group).filter((t2) => !t2.disabled);
      const current = tiles2.indexOf(event.target);
      if (current < 0) return;
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      let next = -1;
      if (event.key in step) next = (current + (step[event.key] ?? 0) + tiles2.length) % tiles2.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tiles2.length - 1;
      const target = tiles2[next];
      if (!target) return;
      event.preventDefault();
      choose(target, true);
    });
    setTilesValue(group, options.value);
    setValueHook(group, { get: () => getTilesValue(group), set: (v) => setTilesValue(group, v) });
    const tiles = tilesOf(group);
    if (!tiles.some((t2) => t2.tabIndex === 0) && tiles[0]) tiles[0].tabIndex = 0;
    return group;
  }
  function splitSwatch(light2, dark2) {
    useStyles(swatchStyles);
    const node = el$2("span", { className: `${P}-ui-sw` });
    node.style.background = `linear-gradient(135deg, ${light2} 0 50%, ${dark2} 50%)`;
    return node;
  }
  function colorDot(color) {
    useStyles(swatchStyles);
    const node = el$2("span", { className: `${P}-ui-sw-dot` });
    if (color) node.style.background = color;
    else node.classList.add(`${P}-ui-sw-dot--none`);
    return node;
  }
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
  function dragArea(area, fn) {
    area.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      try {
        area.setPointerCapture(event.pointerId);
      } catch {
      }
      const at2 = (e) => {
        const r = area.getBoundingClientRect();
        fn(clamp((e.clientX - r.left) / (r.width || 1)), clamp((e.clientY - r.top) / (r.height || 1)));
      };
      at2(event);
      area.querySelector("[role=slider]")?.focus({ preventScroll: true });
      const up = () => {
        area.removeEventListener("pointermove", at2);
        area.removeEventListener("pointerup", up);
        area.removeEventListener("pointercancel", up);
      };
      area.addEventListener("pointermove", at2);
      area.addEventListener("pointerup", up);
      area.addEventListener("pointercancel", up);
    });
  }
  const setters = /* @__PURE__ */ new WeakMap();
  function setColorPickerValue(trigger, hex) {
    const n = normalizeHex(hex);
    if (n) setters.get(trigger)?.(n);
  }
  function colorPicker(options) {
    useStyles(colorPickerStyles);
    let hex = normalizeHex(options.value) ?? "#000000";
    let hsv = hexToHsv(hex);
    let opened = hex;
    const chip = el$2("span", { className: `${P}-ui-cp-chip` });
    const code2 = el$2("span", { className: `${P}-ui-cp-code` });
    const trigger = el$2("button", { type: "button", className: cx(`${P}-ui-cp-trigger`, options.className) }, [chip, code2]);
    trigger.setAttribute("aria-label", text(options.ariaLabel));
    if (options.key) trigger.dataset["key"] = options.key;
    const thumb2 = (label) => {
      const node = el$2("span", { className: `${P}-ui-cp-thumb`, tabIndex: 0 });
      node.setAttribute("role", "slider");
      node.setAttribute("aria-label", label);
      return node;
    };
    const svThumb = thumb2(kitString("colorShade"));
    const sv = el$2("div", { className: `${P}-ui-cp-sv` }, [svThumb]);
    const hueThumb = thumb2(kitString("colorHue"));
    hueThumb.setAttribute("aria-valuemin", "0");
    hueThumb.setAttribute("aria-valuemax", "360");
    const hue = el$2("div", { className: `${P}-ui-cp-hue` }, [hueThumb]);
    const preview = el$2("span", { className: `${P}-ui-cp-preview` });
    const field = input({ ariaLabel: "HEX", className: `${P}-ui-cp-hex` });
    field.spellcheck = false;
    field.maxLength = 7;
    const Dropper = window.EyeDropper;
    const dropper = Dropper ? button$2({ icon: "pipette", variant: "ghost", size: "icon", ariaLabel: kitString("colorPick"), title: kitString("colorPick") }) : null;
    const swatches = el$2("div", { className: `${P}-ui-cp-swatches` });
    for (const c of [...new Set((options.swatches ?? []).map((s) => normalizeHex(s)).filter((s) => !!s))]) {
      const b = el$2("button", { type: "button", className: `${P}-ui-cp-swatch`, title: c });
      b.style.background = c;
      b.setAttribute("aria-label", c);
      b.addEventListener("click", () => setHex(c));
      swatches.append(b);
    }
    function paint(fromField = false) {
      chip.style.background = hex;
      preview.style.background = hex;
      code2.textContent = hex;
      trigger.dataset["value"] = hex;
      sv.style.setProperty(`--${P}-cp-hue`, `hsl(${hsv.h} 100% 50%)`);
      svThumb.style.left = `${hsv.s * 100}%`;
      svThumb.style.top = `${(1 - hsv.v) * 100}%`;
      svThumb.style.background = hex;
      svThumb.setAttribute("aria-valuetext", hex);
      hueThumb.style.left = `${hsv.h / 360 * 100}%`;
      hueThumb.style.background = `hsl(${hsv.h} 100% 50%)`;
      hueThumb.setAttribute("aria-valuenow", String(Math.round(hsv.h)));
      if (!fromField) field.value = hex;
    }
    function commitHsv(next) {
      hsv = next;
      hex = hsvToHex(hsv);
      paint();
      options.onInput?.(hex);
    }
    function setHex(next, fromField = false) {
      hex = next;
      hsv = hexToHsv(next);
      paint(fromField);
      options.onInput?.(hex);
    }
    setters.set(trigger, (next) => {
      hex = next;
      hsv = hexToHsv(next);
      opened = next;
      paint();
    });
    setValueHook(trigger, { get: () => hex, set: (v) => setColorPickerValue(trigger, v) });
    dragArea(sv, (x, y) => commitHsv({ ...hsv, s: x, v: 1 - y }));
    dragArea(hue, (x) => commitHsv({ ...hsv, h: x * 360 }));
    svThumb.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 0.1 : 0.02;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const delta = d[e.key];
      if (!delta) return;
      e.preventDefault();
      commitHsv({ ...hsv, s: clamp(hsv.s + delta[0]), v: clamp(hsv.v + delta[1]) });
    });
    hueThumb.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 15 : 3;
      const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step };
      const delta = d[e.key];
      if (delta === void 0) return;
      e.preventDefault();
      commitHsv({ ...hsv, h: (hsv.h + delta + 360) % 360 });
    });
    field.addEventListener("input", () => {
      const n = normalizeHex(field.value);
      if (n) setHex(n, true);
    });
    field.addEventListener("blur", () => field.value = hex);
    field.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        pop.close();
      }
    });
    dropper?.addEventListener("click", () => {
      if (!Dropper) return;
      new Dropper().open().then((r) => {
        const n = normalizeHex(r.sRGBHex);
        if (n) setHex(n);
      }).catch(() => {
      });
    });
    const pop = popover({
      trigger,
      ariaLabel: text(options.ariaLabel),
      className: `${P}-ui-cp`,
      side: "bottom",
      align: "start",
      content: () => [sv, hue, el$2("div", { className: `${P}-ui-cp-row` }, [preview, field, dropper]), swatches.childElementCount ? swatches : null],
      onOpenChange: (open2) => {
        if (open2) {
          opened = hex;
          return;
        }
        if (hex !== opened) options.onChange?.(hex);
      }
    });
    paint();
    return trigger;
  }
  function shapeNode(shape, cls) {
    switch (shape.kind) {
      case "rect":
        return svgEl("rect", { x: shape.x, y: shape.y, width: shape.w, height: shape.h, rx: shape.r ?? 1.5, class: cls });
      case "line":
        return svgEl("line", { x1: shape.x1, y1: shape.y1, x2: shape.x2, y2: shape.y2, class: cls });
      case "ellipse":
        return svgEl("ellipse", { cx: shape.cx, cy: shape.cy, rx: shape.rx, ry: shape.ry, class: cls });
      case "polygon":
        return svgEl("polygon", { points: shape.points.map(([x, y]) => `${x},${y}`).join(" "), class: cls });
      case "text":
        return svgEl("text", { x: shape.x, y: shape.y, class: cls, "text-anchor": "middle", "dominant-baseline": "central" }, [shape.text]);
    }
  }
  function schematic$1(shapes, options = {}) {
    useStyles(schematicStyles);
    const w = options.width ?? 60;
    const h = options.height ?? 40;
    const node = svgEl("svg", { class: `${P}-ui-schem`, viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "xMidYMid meet" });
    if (options.label) {
      node.setAttribute("role", "img");
      node.setAttribute("aria-label", options.label);
    } else {
      node.setAttribute("aria-hidden", "true");
    }
    const toneClass2 = options.toneClass ?? ((tone) => `${P}-ui-schem__${tone}`);
    for (const shape of shapes) node.appendChild(shapeNode(shape, toneClass2(shape.tone)));
    return node;
  }
  const segmentedStyles = defineStyles("segmented", 320, css({
    ...pillRules(".__P__-ui-seg", '.__P__-ui-seg__item[aria-checked="true"]'),
    ".__P__-ui-seg": {
      position: "relative",
      isolation: "isolate",
      display: "inline-flex",
      alignItems: "center",
      gap: "2px",
      maxWidth: "100%",
      height: "36px",
      padding: "4px",
      borderRadius: "var(--__P__-radius)",
      background: "var(--__P__-muted)",
      color: "var(--__P__-muted-foreground)"
    },
    ".__P__-ui-seg--full": { display: "flex", width: "100%" },
    ".__P__-ui-seg--sm": { height: "32px", padding: "3px" },
    ".__P__-ui-seg__item": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "6px",
      flex: "1 0 auto",
      height: "100%",
      padding: "0 12px",
      borderRadius: "calc(var(--__P__-radius) - 2px)",
      fontSize: "14px",
      fontWeight: 500,
      whiteSpace: "nowrap",
      WebkitTapHighlightColor: "transparent",
      transition: `color 0.15s, background-color 0.15s, box-shadow 0.15s, transform ${M.dur} ${M.spring}`
    },
    ".__P__-ui-seg--sm .__P__-ui-seg__item": { padding: "0 10px", fontSize: "13px" },
    '.__P__-ui-seg__item:hover, .__P__-ui-seg__item[aria-checked="true"]': { color: "var(--__P__-foreground)" },
    // Before the pill is measured (or where it cannot be), the chosen item carries the look itself
    '.__P__-ui-seg__item[aria-checked="true"]': {
      background: "var(--__P__-background)",
      boxShadow: "0 1px 3px rgba(0,0,0,0.2)"
    },
    ".__P__-ui-seg__item:active:not(:disabled)": { transform: `scale(calc(1 - 0.05 * ${M.k}))` },
    ".__P__-ui-seg__item:disabled": { opacity: 0.5, pointerEvents: "none" }
  }));
  const selects = /* @__PURE__ */ new WeakMap();
  function segmented(options) {
    useStyles(motionTokenStyles, segmentedStyles, switchLookStyles);
    const root = el$2("div", {
      className: cx(
        `${P}-ui-seg`,
        options.size === "sm" && `${P}-ui-seg--sm`,
        `${P}-ui-seg--full`,
        options.variant && options.variant !== "pill" && `${P}-ui-seg--${options.variant}`,
        options.orientation === "vertical" && `${P}-ui-seg--vertical`,
        options.className
      )
    });
    root.setAttribute("role", "radiogroup");
    if (options.ariaLabel) root.setAttribute("aria-label", options.ariaLabel);
    if (options.orientation === "vertical") root.setAttribute("aria-orientation", "vertical");
    if (options.key) root.dataset["key"] = options.key;
    const items = options.options.map((raw) => {
      const option = typeof raw === "string" ? { value: raw, label: raw } : raw;
      const label = option.label === void 0 ? "" : text(option.label);
      const item = el$2("button", { type: "button", className: `${P}-ui-seg__item`, disabled: !!(option.disabled || options.disabled) }, [
        option.icon ? kitIcon(option.icon) : null,
        label ? el$2("span", { textContent: label }) : null
      ]);
      item.setAttribute("role", "radio");
      item.dataset["value"] = option.value;
      if (option.ariaLabel) item.setAttribute("aria-label", option.ariaLabel);
      item.addEventListener("click", () => select2(option.value, true));
      return item;
    });
    root.append(...items);
    const chosen = () => items.find((item) => item.dataset["value"] === root.dataset["value"]);
    const movePill = pillTracker(root, chosen, items);
    function select2(value, notify, focus = false) {
      const target = items.find((item) => item.dataset["value"] === value);
      if (!target) return;
      const changed2 = root.dataset["value"] !== value;
      root.dataset["value"] = value;
      for (const item of items) {
        item.setAttribute("aria-checked", String(item === target));
        item.tabIndex = item === target ? 0 : -1;
      }
      if (focus) target.focus();
      movePill();
      if (notify && changed2) options.onChange?.(value);
    }
    root.addEventListener("keydown", (event) => {
      const enabled = items.filter((item) => !item.disabled);
      const current = enabled.indexOf(event.target);
      if (current < 0) return;
      const last = enabled.length - 1;
      const next = {
        ArrowRight: current === last ? 0 : current + 1,
        ArrowDown: current === last ? 0 : current + 1,
        ArrowLeft: current === 0 ? last : current - 1,
        ArrowUp: current === 0 ? last : current - 1,
        Home: 0,
        End: last
      };
      const index = next[event.key];
      if (index === void 0) return;
      event.preventDefault();
      const target = enabled[index];
      if (target?.dataset["value"] !== void 0) select2(target.dataset["value"], true, true);
    });
    const initial = options.value ?? items.find((item) => !item.disabled)?.dataset["value"];
    if (initial !== void 0) select2(initial, false);
    if (!chosen() && items[0]) items[0].tabIndex = 0;
    selects.set(root, (value) => select2(value, false));
    setValueHook(root, { get: () => root.dataset["value"] ?? "", set: (value) => select2(value, false) });
    return root;
  }
  const PATHS = {
    translate: "m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6",
    search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM21 21l-4.3-4.3",
    sparkles: "M12 3l1.9 5.1a2 2 0 0 0 1.2 1.2L20 11l-4.9 1.7a2 2 0 0 0-1.2 1.2L12 19l-1.9-5.1a2 2 0 0 0-1.2-1.2L4 11l4.9-1.7a2 2 0 0 0 1.2-1.2zM19 3v4M21 5h-4",
    copy: "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2",
    settings: "M20 7h-9M14 17H5M17 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    more: "M12 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM19 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM5 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1z",
    area: "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2",
    objects: "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    text: "M4 7V4h16v3M9 20h6M12 4v16",
    qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM20 14v.01M14 20h.01M18 18h2v2M18 14v2",
    undo: "M3 7v6h6M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13",
    edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
    download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
    trash: "M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
    pulse: "M22 12h-4l-3 9L9 3l-3 9H2",
    layers: "m12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5",
    close: "M18 6 6 18M6 6l12 12",
    send: "m5 12 7-7 7 7M12 19V5",
    external: "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
    images: "M18 22H4a2 2 0 0 1-2-2V6M8 2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM22 13l-3-3-7 7",
    loader: "M21 12a9 9 0 1 1-6.2-8.6",
    up: "m18 15-6-6-6 6",
    down: "m6 9 6 6 6-6",
    grip: "M9 5.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM15 5.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM9 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM15 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM9 17.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1zM15 17.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1z"
  };
  const SVG = "http://www.w3.org/2000/svg";
  function isIconName(name) {
    return Object.prototype.hasOwnProperty.call(PATHS, name);
  }
  function iconNode(name, size = 18, className = "") {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", `lt-icon lt-icon-${name}${className ? ` ${className}` : ""}`);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", PATHS[name]);
    svg.appendChild(path);
    return svg;
  }
  function setUpKit(root, shadow2) {
    configureKit({
      prefix: "lt",
      root,
      icons: (name, className) => isIconName(name) ? iconNode(name, 16, className) : null,
      strings: {
        close: () => t("panel.close"),
        dismiss: () => t("toast.dismiss"),
        search: () => t("kit.search"),
        noResults: () => t("kit.noResults"),
        notifications: () => t("kit.notifications"),
        colorShade: () => t("kit.colorShade"),
        colorHue: () => t("kit.colorHue"),
        colorPick: () => t("kit.colorPick"),
        preview: () => t("kit.preview")
      },
      // `placeHost` in root.ts already moves our host into a fullscreen element.
      followFullscreen: false
    });
    mountKitStyles(shadow2);
  }
  const PALETTES = PRESETS.filter((preset) => preset.id !== "dark");
  function applyKitLook(host2, theme, accent) {
    const palette = PALETTES.find((preset) => preset.id === theme) ?? null;
    applyPalette(host2, palette);
    const side = palette ? isDarkPalette(palette) ? "dark" : "light" : theme === "light" || theme === "dark" ? theme : "system";
    host2.dataset["theme"] = side;
    const hex = typeof accent === "string" ? ACCENTS[accent] : void 0;
    applyAccent(host2, hex ?? null, side === "light" ? "#71717a" : "#a1a1aa");
    if (hex) host2.dataset["accent"] = String(accent);
    else delete host2.dataset["accent"];
  }
  function common(options) {
    return {
      variant: options.variant ?? "outline",
      size: options.size ?? "default",
      ...options.icon ? { icon: iconNode(options.icon, 16) } : {},
      ...options.name ? { ariaLabel: options.name, title: options.name } : {},
      ...options.className ? { className: options.className } : {}
    };
  }
  function uiButton(label, options = {}) {
    return button$2({ label, ...common(options) });
  }
  function uiLink(label, href, options = {}) {
    const link = button$2({ label, href, target: "_blank", ...common({ variant: "default", ...options }) });
    link.rel = "noopener noreferrer";
    return link;
  }
  function relabel(node, label) {
    const words = node.querySelector(":scope > span");
    if (words) words.textContent = label;
    else node.append(Object.assign(document.createElement("span"), { textContent: label }));
  }
  function positionFraction(component, free) {
    const value = Number.parseFloat(component ?? "");
    if (!Number.isFinite(value)) return 0.5;
    if ((component ?? "").trim().endsWith("%")) return value / 100;
    return free === 0 ? 0 : value / free;
  }
  function fittedRect(box, natural, fit, position) {
    if (!(natural.width > 0) || !(natural.height > 0) || fit === "fill" || fit === "") return { ...box };
    const contain = Math.min(box.width / natural.width, box.height / natural.height);
    const cover = Math.max(box.width / natural.width, box.height / natural.height);
    const scale = fit === "contain" ? contain : fit === "cover" ? cover : fit === "scale-down" ? Math.min(1, contain) : 1;
    const width = natural.width * scale;
    const height = natural.height * scale;
    const [px2, py] = position.trim().split(/\s+/);
    const freeX = box.width - width;
    const freeY = box.height - height;
    return {
      left: box.left + freeX * positionFraction(px2, freeX),
      top: box.top + freeY * positionFraction(py, freeY),
      width,
      height
    };
  }
  function insetRect(rect2, edges) {
    return {
      left: rect2.left + edges.left,
      top: rect2.top + edges.top,
      width: Math.max(0, rect2.width - edges.left - edges.right),
      height: Math.max(0, rect2.height - edges.top - edges.bottom)
    };
  }
  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const MIN_DRAG_PX = 12;
  function dragToBox(from, to, picture) {
    if (!(picture.width > 0) || !(picture.height > 0)) return null;
    const x0 = clamp01((Math.min(from.x, to.x) - picture.left) / picture.width);
    const x1 = clamp01((Math.max(from.x, to.x) - picture.left) / picture.width);
    const y0 = clamp01((Math.min(from.y, to.y) - picture.top) / picture.height);
    const y1 = clamp01((Math.max(from.y, to.y) - picture.top) / picture.height);
    const w = x1 - x0;
    const h = y1 - y0;
    if (w * picture.width < MIN_DRAG_PX || h * picture.height < MIN_DRAG_PX) return null;
    return { cx: x0 + w / 2, cy: y0 + h / 2, w, h };
  }
  function boxAfterRelease(from, to, picture, chosen) {
    const dragged = dragToBox(from, to, picture);
    return dragged ? { box: dragged, changed: true } : { box: chosen, changed: false };
  }
  function boxToRect(box, picture) {
    return {
      left: (box.cx - box.w / 2) * picture.width,
      top: (box.cy - box.h / 2) * picture.height,
      width: box.w * picture.width,
      height: box.h * picture.height
    };
  }
  function centreOf(geometry, picture) {
    return { x: geometry.cx * picture.width, y: geometry.cy * picture.height };
  }
  function keyboardInset(layoutHeight, visual) {
    if (!visual || Math.abs(visual.scale - 1) > 0.01) return 0;
    return Math.max(0, Math.round(layoutHeight - visual.height - visual.offsetTop));
  }
  const CHILDLESS = /* @__PURE__ */ new Set([
    "IMG",
    "VIDEO",
    "CANVAS",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "AUDIO",
    "INPUT",
    "TEXTAREA",
    "SELECT",
    "PICTURE",
    "SVG"
  ]);
  const canHoldUi = (tagName) => !CHILDLESS.has(tagName.toUpperCase());
  function pickables(paragraphs) {
    const out = [];
    for (const paragraph of paragraphs) {
      for (const line2 of paragraph.lines) {
        const words = line2.words.filter((word) => word.text);
        if (words.length && words.every((word) => word.geometry)) {
          words.forEach((word, index) => {
            const last = index === words.length - 1;
            const spaced = (word.text.codePointAt(word.text.length - 1) ?? 0) < 11904;
            out.push({
              text: word.text,
              separator: last && !word.separator && spaced ? " " : word.separator,
              geometry: word.geometry
            });
          });
        } else if (line2.geometry && line2.text) {
          out.push({ text: line2.text, separator: " ", geometry: line2.geometry });
        }
      }
    }
    return out;
  }
  function joinPicked(items, picked) {
    let text2 = "";
    let previous = -2;
    items.forEach((item, index) => {
      if (!picked.has(index)) return;
      if (text2 && previous !== index - 1 && !/\s$/.test(text2)) text2 += " ";
      text2 += item.text + item.separator;
      previous = index;
    });
    return text2.replace(/\s+/g, " ").trim();
  }
  const objectsStillValid = (source, list) => source.fresh && source.objects === list;
  function wrapWidth(widths, gap, max) {
    let widest = 0;
    let line2 = 0;
    for (const width of widths) {
      if (!(width > 0)) continue;
      const next = line2 === 0 ? width : line2 + gap + width;
      if (line2 > 0 && next > max) {
        widest = Math.max(widest, line2);
        line2 = width;
      } else line2 = next;
    }
    return Math.max(widest, line2);
  }
  function placeRow(corner, anchor, row2, view, margin, inset2) {
    const onLeft = corner === "tl" || corner === "bl";
    const onBottom = corner === "br" || corner === "bl";
    const x = onLeft ? anchor.left + inset2 : anchor.left + anchor.width - inset2 - row2.width;
    const y = onBottom ? anchor.top + anchor.height - inset2 - row2.height : anchor.top + inset2;
    const clamp2 = (value, start2, room, size, keepEnd) => {
      const low = start2 + margin;
      const high = start2 + room - margin - size;
      if (high < low) return keepEnd ? high : low;
      return Math.min(high, Math.max(low, value));
    };
    return {
      x: clamp2(x, view.left, view.width, row2.width, !onLeft),
      y: clamp2(y, view.top, view.height, row2.height, onBottom)
    };
  }
  function scrollTarget(start2, cancelled) {
    const popup = start2.closest(".lt-ui-combobox__popover");
    if (popup) {
      const list = popup.querySelector(".lt-ui-combobox__list");
      if (list && list.scrollHeight > list.clientHeight) return list;
    }
    if (!cancelled) return null;
    for (let node = start2; node; node = node.parentElement) {
      if (node.scrollHeight <= node.clientHeight) continue;
      const overflow = getComputedStyle(node).overflowY;
      if (overflow === "auto" || overflow === "scroll") return node;
    }
    return null;
  }
  function scrollWheel(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY) return;
    if (!event.cancelable && !event.defaultPrevented) return;
    const start2 = event.target;
    if (!start2?.closest) return;
    const target = scrollTarget(start2, event.defaultPrevented);
    if (!target) return;
    event.preventDefault();
    const unit = event.deltaMode === 2 ? target.clientHeight : event.deltaMode === 1 ? parseFloat(getComputedStyle(target).lineHeight) || 16 : 1;
    target.scrollTop += event.deltaY * unit;
  }
  const styles = "/* Lives inside a shadow root, so these selectors compete with nothing. The\n   :host is a fixed, click-through, full-viewport layer; everything here is\n   positioned in viewport coordinates.\n\n   The look is pinus-ui-kit's (shadcn/ui's, in turn): neutrals named by\n   role, one radius, hairline borders, a ring on focus. */\n\n/* Important shadow declarations win over page !important rules, even inline.\n   Keep the reset here: Chromium expands all into hundreds of properties\n   in the host's style attribute when individual properties override it. */\n:host([data-theme='dark']) {\n  color-scheme: dark !important;\n}\n\n:host([data-theme='light']) {\n  color-scheme: light !important;\n}\n\n:host {\n  all: initial !important;\n  font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, Ubuntu, sans-serif !important;\n  color: #09090b !important;\n  position: fixed !important;\n  top: 0 !important;\n  left: 0 !important;\n  width: 100% !important;\n  height: 100% !important;\n  z-index: 2147483647 !important; /* TOP in root.ts */\n  pointer-events: none !important;\n\n  /* Our names for the kit's colours. The palette is pinus-ui-kit's -\n     its themes, its presets, its accents - and ui/root.ts picks one by\n     writing data-theme and inline tokens on the host (applyLook). These only\n     rename, so the rest of this sheet reads as it always did. */\n  --background: var(--lt-background);\n  --foreground: var(--lt-foreground);\n  --muted: var(--lt-muted);\n  --muted-foreground: var(--lt-muted-foreground);\n  --accent: var(--lt-accent);\n  --border: var(--lt-border);\n  --input: var(--lt-input);\n  --ring: var(--lt-ring);\n  --primary: var(--lt-primary);\n  --primary-foreground: var(--lt-primary-foreground);\n  /* The kit's `destructive` is a dark fill for a button; ours is drawn as\n     text and as the failed main button, which wants the bright one. */\n  --destructive: var(--lt-danger);\n  --success: var(--lt-success);\n  --shadow: var(--lt-shadow);\n  /* 0.5rem, written in pixels: inside a shadow root `rem` is still the page's\n     root font size, and a site that sets that to 10px would shrink every\n     corner and control here with it. */\n  --radius: var(--lt-radius, 8px);\n  /* What the keyboard covers; ui/root.ts keeps it current where it can. */\n  --lt-kb: 0px;\n  /* A hundredth of the viewport, by the best unit this browser has. `svh` is\n     the height with the address bar showing, so a sheet sized by it does not\n     jump when the bar slides away; `dvh` follows the bar. */\n  --lt-svh: 1vh;\n  --lt-dvh: 1vh;\n  /* The backgrounds of our popups, and only those: the menu, the panels, the\n     messages and a tool's bar. ui/root.ts sets --lt-opacity on the host from\n     the \"Popup opacity\" setting. Text and icons are drawn in --foreground and\n     friends, which are never touched, so the words stay solid while what is\n     behind them shows through. Without color-mix the surfaces simply stay\n     opaque: a custom property that fails to compute does not fall back to an\n     earlier declaration, it makes the background transparent, so the mix is\n     only declared where it is known to parse - and only while the setting is\n     below 100, so a fully opaque popup is the plain colour it always was. */\n  --lt-opacity: 100%;\n  --surface: var(--background);\n  --surface-muted: var(--muted);\n\n  font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;\n  color: var(--foreground);\n}\n@supports (background: color-mix(in srgb, red 50%, transparent)) {\n  :host([data-translucent]) {\n    --surface: color-mix(in srgb, var(--background) var(--lt-opacity), transparent);\n    --surface-muted: color-mix(in srgb, var(--muted) var(--lt-opacity), transparent);\n  }\n  /* The kit's own popovers (a combobox list, the colour picker) too. Declared\n     below the host, not on it: a palette writes --lt-popover inline on the\n     host, which no rule there can outrank, and a descendant's own value wins\n     over an inherited one. --surface is resolved on the host and inherited. */\n  :host([data-translucent]) * {\n    --lt-popover: var(--surface);\n  }\n}\n/* A see-through popup over a photograph is a popup over noise, and the blur is\n   what turns the noise back into a tint. Only while it is see-through: a\n   backdrop filter costs a compositing pass under every surface that has one. */\n:host([data-translucent]) .lt-menu,\n:host([data-translucent]) .lt-panel,\n:host([data-translucent]) #lt-toast,\n:host([data-translucent]) .lt-bar {\n  -webkit-backdrop-filter: blur(14px) saturate(1.3);\n  backdrop-filter: blur(14px) saturate(1.3);\n}\n@supports (height: 1dvh) {\n  :host {\n    --lt-svh: 1svh;\n    --lt-dvh: 1dvh;\n  }\n}\n*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n\n.lt-icon {\n  display: block;\n  flex: none;\n  width: 18px;\n}\n.lt-icon-loader {\n  animation: lt-spin 0.9s linear infinite;\n}\n@keyframes lt-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}\n\n/* ------------------------------------------------------------- controls */\n\n/* Hung from a corner of the picture by its own matching corner, so the row\n   can be any size: main.ts measures it, sets its width and puts its top-left\n   where that corner lands - moved back onto the screen if it would leave it.\n   The controls are listed corner-first; a right-hand corner reverses them, so\n   the first - the main one - is the one in the corner whichever side that is.\n   A row wider than the screen wraps, and for a bottom corner the lines stack\n   upwards so the main control's line is still the one at the corner. */\n#lt-controls {\n  --lt-ctl: 32px;\n  --lt-idle: 1;\n  position: absolute;\n  z-index: 1;\n  display: flex;\n  flex-direction: row-reverse;\n  flex-wrap: wrap;\n  gap: 4px;\n  pointer-events: none;\n}\n#lt-controls[data-corner='br'] {\n  flex-wrap: wrap-reverse;\n}\n#lt-controls[data-corner='tl'] {\n  flex-direction: row;\n}\n#lt-controls[data-corner='bl'] {\n  flex-direction: row;\n  flex-wrap: wrap-reverse;\n}\n#lt-controls[data-size='s'] {\n  --lt-ctl: 28px;\n}\n#lt-controls[data-size='l'] {\n  --lt-ctl: 40px;\n}\n.lt-ctl {\n  flex: none;\n  width: var(--lt-ctl);\n  height: var(--lt-ctl);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  /* These sit on somebody's photograph, not on a surface of ours, so they do\n     not follow the theme: dark glass reads on any picture. */\n  background: rgba(9, 9, 11, 0.72);\n  color: #fafafa;\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  border-radius: var(--radius);\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);\n  -webkit-backdrop-filter: blur(6px);\n  backdrop-filter: blur(6px);\n  opacity: 0;\n  transform: scale(0.92);\n  pointer-events: none;\n  cursor: pointer;\n  transition: opacity 0.15s, transform 0.15s, background 0.15s;\n  -webkit-tap-highlight-color: transparent;\n}\n/* With its name beside the icon a control is as wide as the name. */\n.lt-ctl.lt-labelled {\n  width: auto;\n  padding: 0 10px 0 8px;\n  font-size: 13px;\n  font-weight: 500;\n  white-space: nowrap;\n}\n#lt-controls.lt-on .lt-main,\n/* A beat after the main button, so a passing cursor does not summon the row. */\n#lt-controls.lt-on.lt-extras .lt-ctl {\n  opacity: var(--lt-idle);\n  transform: none;\n  pointer-events: auto;\n}\n/* Dimmed until pointed at, when that was asked for; solid under the cursor. */\n#lt-controls.lt-on:hover .lt-main,\n#lt-controls.lt-on.lt-extras:hover .lt-ctl {\n  opacity: 1;\n}\n.lt-ctl:hover {\n  background: rgba(9, 9, 11, 0.92);\n}\n/* Held down, and on a touch screen a long press: the browser must not take\n   either for a scroll or a text selection. */\n.lt-main {\n  touch-action: none;\n  -webkit-user-select: none;\n  user-select: none;\n  -webkit-touch-callout: none;\n}\n/* Held down to look at the original: the button says so with a ring. */\n.lt-main.lt-peeking {\n  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.6);\n}\n.lt-main .lt-icon-loader,\n.lt-main.lt-busy .lt-icon:not(.lt-icon-loader) {\n  display: none;\n}\n.lt-main.lt-busy .lt-icon-loader {\n  display: block;\n}\n.lt-ctl.lt-active {\n  background: var(--success);\n  border-color: transparent;\n}\n.lt-main.lt-error {\n  background: var(--destructive);\n  border-color: transparent;\n}\n/* The scan button that came up because the picture has a code: news, like green. */\n.lt-ctl.lt-found {\n  background: #2563eb;\n  border-color: transparent;\n}\n\n/* -------------------------------------------------------- buttons, fields */\n\n.lt-tab:focus-visible,\n.lt-reset:focus-visible,\n.lt-dot:focus-visible {\n  outline: 2px solid var(--ring);\n  outline-offset: 2px;\n}\n\n/* A checkbox is a switch. The knob is a gradient, not a pseudo-element: an\n   input has no ::before in every engine, and a background it always has. */\n\n/* ----------------------------------------------------------------- menu */\n\n.lt-menu {\n  position: absolute;\n  z-index: 4;\n  width: 260px;\n  padding: 4px;\n  display: flex;\n  flex-direction: column;\n  color: var(--foreground);\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: var(--radius);\n  box-shadow: var(--shadow);\n  pointer-events: auto;\n}\n.lt-menu-item {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 100%;\n  min-height: 36px;\n  padding: 6px 10px;\n  font: inherit;\n  text-align: left;\n  color: inherit;\n  background: transparent;\n  border: 0;\n  border-radius: calc(var(--radius) - 4px);\n  cursor: pointer;\n  -webkit-tap-highlight-color: transparent;\n}\n.lt-menu-item .lt-icon {\n  color: var(--muted-foreground);\n}\n/* The item the keyboard is on is highlighted like the one the cursor is on,\n   not ringed: the first item is focused when the menu opens, and a ring there\n   reads as a selection nobody made. */\n.lt-menu-item:hover:not(:disabled),\n.lt-menu-item:focus-visible {\n  background: var(--accent);\n  outline: none;\n}\n.lt-menu-item:disabled {\n  color: var(--muted-foreground);\n  opacity: 0.6;\n  cursor: default;\n}\n.lt-menu-rule {\n  height: 1px;\n  margin: 4px -4px;\n  background: var(--border);\n}\n/* The item and the field under it are one thing to ask. */\n.lt-field-row {\n  display: flex;\n  gap: 6px;\n  padding: 2px 6px 6px 38px;\n}\n\n/* A sheet has to sit on something that takes the press meant to dismiss it. */\n.lt-scrim {\n  position: absolute;\n  inset: 0;\n  z-index: 4;\n  background: rgba(9, 9, 11, 0.5);\n  pointer-events: auto;\n}\n.lt-menu.lt-sheet {\n  left: 0;\n  right: 0;\n  bottom: var(--lt-kb);\n  width: auto;\n  max-width: 560px;\n  margin: 0 auto;\n  max-height: calc(var(--lt-svh) * 100 - var(--lt-kb) - 24px);\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  padding: 8px max(8px, env(safe-area-inset-right, 0px)) calc(8px + env(safe-area-inset-bottom, 0px))\n    max(8px, env(safe-area-inset-left, 0px));\n  border-width: 1px 0 0;\n  border-radius: 14px 14px 0 0;\n}\n/* The handle a sheet is expected to have; it says \"this slides\", nothing more. */\n.lt-menu.lt-sheet::before {\n  content: '';\n  flex: none;\n  align-self: center;\n  width: 40px;\n  height: 4px;\n  margin: 0 0 6px;\n  border-radius: 2px;\n  background: var(--input);\n}\n.lt-sheet .lt-menu-item {\n  min-height: 48px;\n  padding: 8px 12px;\n  gap: 14px;\n  font-size: 16px;\n}\n.lt-sheet .lt-menu-item .lt-icon {\n  width: 20px;\n  height: 20px;\n}\n.lt-sheet .lt-field-row {\n  padding: 2px 8px 8px 46px;\n}\n.lt-sheet .lt-menu-rule {\n  margin: 4px 0;\n}\n\n/* ---------------------------------------------------------------- toast */\n\n#lt-toast {\n  position: absolute;\n  z-index: 6;\n  left: 50%;\n  bottom: calc(16px + var(--lt-kb) + env(safe-area-inset-bottom, 0px));\n  transform: translateX(-50%);\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  max-width: min(520px, calc(100% - 24px));\n  padding: 10px 14px;\n  font-size: 13px;\n  color: var(--foreground);\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: var(--radius);\n  box-shadow: var(--shadow);\n  pointer-events: none;\n  opacity: 0;\n  visibility: hidden;\n  transition: opacity 0.2s, visibility 0.2s;\n}\n#lt-toast.lt-show {\n  opacity: 1;\n  visibility: visible;\n}\n/* A message with a link in it is something to press. */\n#lt-toast.lt-show.lt-has-link {\n  pointer-events: auto;\n  padding: 8px 8px 8px 14px;\n}\n#lt-toast > span {\n  flex: 1;\n  min-width: 0;\n}\n/* An address shown because it could not be opened: one line, cut short, and\n   selectable for a host where copying is out of reach too. */\n.lt-url {\n  display: block;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  color: var(--muted-foreground);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 11px;\n  user-select: text;\n  -webkit-user-select: text;\n}\n/* While a tool's bar has the bottom of the screen, messages go to the top. */\n/* What a scanned code says: a card to read and press, not a passing message. */\n#lt-toast.lt-show.lt-codes {\n  pointer-events: auto;\n  align-items: flex-start;\n  width: min(460px, calc(100% - 24px));\n  padding: 10px 8px 10px 14px;\n}\n.lt-codes-list {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  max-height: min(60vh, 420px);\n  overflow-y: auto;\n}\n.lt-code {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n.lt-code + .lt-code {\n  padding-top: 12px;\n  border-top: 1px solid var(--border);\n}\n.lt-code-host {\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n/* Shown whole, never cut short: what is hidden in an address is what matters. */\n.lt-code-text {\n  color: var(--muted-foreground);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  user-select: text;\n  -webkit-user-select: text;\n}\n.lt-code-long {\n  max-height: 8.5em;\n  overflow-y: auto;\n}\n.lt-code-warn {\n  color: var(--destructive);\n  font-size: 12px;\n}\n.lt-code-actions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  margin-top: 4px;\n}\n\n:host([data-tool]) #lt-toast {\n  bottom: auto;\n  top: calc(12px + env(safe-area-inset-top, 0px));\n}\n\n/* --------------------------------------------------------------- panels */\n\n.lt-panel-backdrop {\n  position: absolute;\n  inset: 0;\n  z-index: 5;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: rgba(9, 9, 11, 0.5);\n  pointer-events: auto;\n}\n.lt-panel {\n  width: min(560px, 92vw);\n  max-height: calc(var(--lt-dvh) * 86);\n  display: flex;\n  flex-direction: column;\n  color: var(--foreground);\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: calc(var(--radius) + 4px);\n  box-shadow: var(--shadow);\n  overflow: hidden;\n}\n.lt-panel-head,\n.lt-panel-foot {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 12px 18px;\n  flex: none;\n}\n.lt-panel-head {\n  border-bottom: 1px solid var(--border);\n  justify-content: space-between;\n  font-size: 15px;\n  font-weight: 600;\n  padding-right: 10px;\n}\n.lt-panel-foot {\n  border-top: 1px solid var(--border);\n}\n.lt-spacer {\n  flex: 1;\n}\n.lt-panel-body {\n  padding: 8px 18px 16px;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n}\n\n/* ------------------------------------------------------ settings window */\n\n/* A header, the tabs, the fields and a footer. The tabs are a strip along the\n   top by default - which is what a phone and a narrow window get - and become\n   a rail down the left side where there is room for one (see below). */\n.lt-settings-main {\n  flex: 1;\n  min-height: 0;\n  display: flex;\n  flex-direction: column;\n}\n.lt-settings .lt-panel-head {\n  gap: 12px;\n}\n.lt-settings .lt-panel-head strong {\n  flex: none;\n}\n.lt-search {\n  flex: 1;\n  max-width: 320px;\n  margin-left: auto;\n}\n.lt-search[hidden] {\n  display: none;\n}\n.lt-tabs {\n  flex: none;\n  display: flex;\n  gap: 4px;\n  padding: 8px 14px;\n  overflow-x: auto;\n  overscroll-behavior: contain;\n  border-bottom: 1px solid var(--border);\n  /* The strip scrolls under a finger; a bar across it would only be noise. */\n  scrollbar-width: none;\n}\n.lt-tabs::-webkit-scrollbar {\n  display: none;\n}\n.lt-tab {\n  flex: none;\n  display: flex;\n  align-items: center;\n  height: 32px;\n  padding: 0 12px;\n  font: inherit;\n  font-weight: 500;\n  white-space: nowrap;\n  color: var(--muted-foreground);\n  background: transparent;\n  border: 0;\n  border-radius: calc(var(--radius) - 2px);\n  cursor: pointer;\n  -webkit-tap-highlight-color: transparent;\n}\n.lt-tab:hover {\n  color: var(--foreground);\n  background: var(--accent);\n}\n.lt-tab[aria-selected='true'] {\n  color: var(--foreground);\n  background: var(--surface-muted);\n}\n.lt-settings .lt-panel-body {\n  flex: 1;\n  min-height: 0;\n  padding-top: 4px;\n}\n.lt-pane[hidden],\n.lt-row[hidden],\n.lt-extra[hidden],\n.lt-note[hidden],\n.lt-guard[hidden] {\n  display: none;\n}\n.lt-pane-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  min-height: 28px;\n  margin: 10px 0 2px;\n}\n.lt-pane-head h3 {\n  margin: 0;\n  font-size: 15px;\n  font-weight: 600;\n}\n/* One tab at a time needs no heading over it: the tab says where you are.\n   Search results come from several, and each group says which. */\n.lt-settings:not(.lt-searching) .lt-pane-head h3 {\n  visibility: hidden;\n}\n/* ...and with nothing to reset there is nothing in it at all. */\n.lt-settings:not(.lt-searching) .lt-pane-head:not(:has(.lt-ui-btn:not([hidden]))) {\n  min-height: 0;\n  height: 0;\n  margin: 0;\n  overflow: hidden;\n}\n.lt-grid {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  column-gap: 28px;\n}\n\n/* A field: its name, the control, and a line about what it does. Stacked, so\n   the control gets the full width of its column whatever the name's length. */\n.lt-row {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 6px;\n  padding: 9px 0;\n}\n.lt-row.lt-row-check {\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: center;\n}\n.lt-label {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 20px;\n  font-weight: 500;\n}\n/* The name is a <label for> its control: pressing it focuses or toggles. */\n.lt-label-text {\n  cursor: pointer;\n}\n.lt-hint {\n  grid-column: 1 / -1;\n  color: var(--muted-foreground);\n  font-size: 12px;\n}\n/* Back to the default; only there when the value is not the default. */\n.lt-reset {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 20px;\n  height: 20px;\n  padding: 0;\n  color: var(--muted-foreground);\n  background: transparent;\n  border: 0;\n  border-radius: 4px;\n  cursor: pointer;\n}\n.lt-reset:hover {\n  color: var(--foreground);\n  background: var(--accent);\n}\n.lt-reset .lt-icon {\n  width: 14px;\n}\n.lt-guard {\n  font-size: 13px;\n  font-weight: 500;\n}\n\n.lt-color,\n.lt-chord-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n.lt-chord {\n  flex: 1;\n  min-width: 0;\n  justify-content: flex-start;\n  font-variant-numeric: tabular-nums;\n}\n.lt-chord.lt-recording {\n  outline: 2px solid var(--ring);\n  outline-offset: 1px;\n  color: var(--muted-foreground);\n}\n\n/* The buttons over a picture, as a list to tick and to drag into order. */\n.lt-order,\n.lt-site-list {\n  margin: 0;\n  padding: 0;\n  list-style: none;\n}\n.lt-order {\n  border: 1px solid var(--border);\n  border-radius: calc(var(--radius) - 2px);\n  overflow: hidden;\n}\n.lt-order-item,\n.lt-site {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-height: 40px;\n  padding: 2px 6px 2px 4px;\n  background: var(--background);\n}\n.lt-order-item + .lt-order-item,\n.lt-site + .lt-site {\n  border-top: 1px solid var(--border);\n}\n.lt-order-item.lt-dragging {\n  background: var(--accent);\n}\n/* The handle is the only part that drags, so the rest of the row still\n   scrolls the sheet under a finger. */\n.lt-grip {\n  flex: none;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 36px;\n  color: var(--muted-foreground);\n  cursor: grab;\n  touch-action: none;\n}\n.lt-order-name {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.lt-order-name .lt-icon {\n  color: var(--muted-foreground);\n}\n.lt-order-moves {\n  display: flex;\n  flex: none;\n}\n.lt-site {\n  padding-left: 10px;\n}\n.lt-site-host {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  font-weight: 500;\n}\n.lt-site-rule {\n  color: var(--muted-foreground);\n  font-size: 12px;\n}\n\n.lt-version {\n  padding-top: 4px;\n  font-weight: 600;\n}\n.lt-link {\n  display: inline-flex;\n  align-items: center;\n  height: 32px;\n  color: var(--foreground);\n  text-underline-offset: 3px;\n}\n.lt-facts {\n  border-radius: calc(var(--radius) - 2px);\n  padding: 10px 12px;\n}\n\n/* Room for a rail: the tabs go down the left and short fields sit two to a\n   row. Only for a pointer that can aim - a wide tablet keeps the strip. */\n@media (min-width: 900px) and (pointer: fine) {\n  .lt-settings.lt-pro {\n    width: min(960px, 94vw);\n    height: min(720px, calc(var(--lt-dvh) * 88));\n    max-height: none;\n  }\n  .lt-pro .lt-settings-main {\n    flex-direction: row;\n  }\n  .lt-pro .lt-tabs {\n    flex-direction: column;\n    width: 196px;\n    padding: 12px 8px;\n    overflow-x: hidden;\n    overflow-y: auto;\n    border-bottom: 0;\n    border-right: 1px solid var(--border);\n  }\n  .lt-pro .lt-tab {\n    width: 100%;\n    height: 34px;\n  }\n  .lt-pro .lt-panel-body {\n    padding: 4px 24px 20px;\n  }\n  .lt-pro .lt-grid {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n  .lt-pro .lt-row-wide {\n    grid-column: 1 / -1;\n  }\n}\n\n.lt-size-examples {\n  padding: 10px;\n  border: 1px solid var(--border);\n  border-radius: var(--radius);\n  background: var(--muted);\n}\n.lt-size-examples table {\n  width: 100%;\n  table-layout: fixed;\n  font-size: 12px;\n  font-variant-numeric: tabular-nums;\n}\n.lt-size-examples caption {\n  text-align: start;\n  font-weight: 600;\n  padding-bottom: 8px;\n}\n.lt-size-examples th,\n.lt-size-examples td {\n  text-align: center;\n  font-weight: 500;\n  padding: 2px 0;\n  vertical-align: bottom;\n}\n.lt-size-examples th:first-child {\n  text-align: start;\n  width: 32%;\n  overflow-wrap: anywhere;\n}\n.lt-size-examples td {\n  color: var(--muted-foreground);\n  font-size: 15px;\n  border-radius: 4px;\n}\n.lt-size-examples .lt-pass {\n  background: color-mix(in srgb, var(--success) 14%, transparent);\n  color: var(--success);\n  font-weight: 700;\n}\n.lt-size-art {\n  display: block;\n  margin: 0 auto 4px;\n  width: min(90%, 54px);\n  height: 34px;\n  border-radius: 4px;\n  background: radial-gradient(circle at 70% 26%, #ffe6a3 9%, transparent 11%),\n    linear-gradient(145deg, transparent 53%, #24776e 54%),\n    linear-gradient(38deg, #51a694 44%, #a4d6ef 45%);\n}\n.lt-size-examples th:nth-child(2) .lt-size-art {\n  width: 20px;\n  height: 20px;\n  border-radius: 50%;\n  background: radial-gradient(circle, var(--muted) 32%, transparent 35%),\n    conic-gradient(#4b86df 25%, #219666 25% 50%, #eab43a 50% 75%, #db6558 75%);\n}\n.lt-size-examples th:nth-child(3) .lt-size-art {\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  background: radial-gradient(circle at 50% 34%, #fff 20%, transparent 22%),\n    radial-gradient(circle at 50% 96%, #fff 32%, #8876c3 34%);\n}\n.lt-size-examples th:nth-child(4) .lt-size-art {\n  max-width: 32px;\n  height: 22px;\n}\n.lt-size-examples th:last-child .lt-size-art {\n  max-width: 26px;\n  background: repeating-linear-gradient(#677898 0 2px, transparent 2px 6px) center / 70% 70% no-repeat, #fafafa;\n  border: 1px solid #c7cfda;\n}\n\n/* Outline slider with its live sample. */\n.lt-slider {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n}\n.lt-preview {\n  grid-column: 1 / -1;\n  width: 100%;\n  height: auto;\n  border-radius: calc(var(--radius) - 2px);\n  border: 1px solid var(--border);\n  margin-top: 6px;\n}\n\n/* The sample translation on the Appearance tab (ui/preview.ts). Stuck to the\n   top of the scrolling body so it is in view from whichever field is being\n   changed, and opaque whatever the popup opacity is: fields scroll under it. */\n.lt-live {\n  position: sticky;\n  top: 0;\n  z-index: 1;\n  margin: 2px 0 6px;\n  background: var(--background);\n  border: 1px solid var(--border);\n  border-radius: var(--radius);\n  /* The body's own padding is above it, and fields would show in that strip. */\n  box-shadow: 0 -6px 0 var(--background);\n}\n.lt-live[hidden] {\n  display: none;\n}\n.lt-live-head {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 32px;\n  padding: 0 10px;\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--muted-foreground);\n  cursor: pointer;\n  list-style: none;\n  user-select: none;\n  -webkit-tap-highlight-color: transparent;\n}\n.lt-live-head::-webkit-details-marker {\n  display: none;\n}\n.lt-live-head:hover {\n  color: var(--foreground);\n}\n.lt-live-chevron {\n  display: flex;\n  transition: transform 0.15s ease;\n}\n.lt-live:not([open]) .lt-live-chevron {\n  transform: rotate(-90deg);\n}\n.lt-live-body {\n  display: flex;\n  align-items: center;\n  gap: 14px;\n  padding: 0 10px 10px;\n}\n/* Sized here and not by its bitmap, which changes with the render sharpness.\n   The height gives way as the window does - a phone with its keyboard up has\n   a body a few fields tall, and the sample may not be most of it. 210px is\n   roughly what the header, the tabs and the footer take. */\n.lt-live-canvas {\n  flex: none;\n  display: block;\n  height: clamp(56px, calc((var(--lt-svh) * 100 - var(--lt-kb) - 210px) * 0.3), 176px);\n  width: auto;\n  max-width: 100%;\n  aspect-ratio: 20 / 11;\n  border-radius: calc(var(--radius) - 2px);\n  border: 1px solid var(--border);\n}\n.lt-live-note {\n  min-width: 0;\n  color: var(--muted-foreground);\n  font-size: 12px;\n}\n\n/* A choice that is about where something goes, with a picture of the chosen\n   value (ui/schematics.ts). Tones are classes so the theme colours them. */\n.lt-sch-dim {\n  stroke: var(--muted-foreground);\n  stroke-width: 1.25;\n}\n.lt-sch-ink {\n  stroke: currentColor;\n}\n.lt-sch-solid {\n  fill: currentColor;\n}\n.lt-sch-soft {\n  fill: var(--input);\n  stroke: var(--input);\n}\n\n/* The General tab: what is true now, in a card; the interface as two cards. */\n.lt-card {\n  margin: 6px 0 8px;\n  padding: 2px 16px;\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: var(--radius);\n}\n.lt-card > * + * {\n  border-top: 1px solid var(--border);\n}\n.lt-card > .lt-row {\n  padding: 12px 0;\n}\n.lt-status > .lt-row:first-child .lt-label {\n  font-size: 15px;\n  font-weight: 600;\n}\n.lt-searching .lt-card {\n  padding: 0;\n  border: 0;\n}\n/* Wide enough for \"Undo everything on the page\" in Russian on one line, and\n   a label that still does not fit wraps rather than being cut: an ellipsis\n   on an action hides what it does. */\n.lt-quick {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));\n  gap: 8px;\n  padding-top: 6px;\n}\n.lt-quick-btn {\n  justify-content: flex-start;\n  gap: 10px;\n  min-width: 0;\n  height: auto;\n  min-height: 36px;\n  padding-block: 8px;\n  white-space: normal;\n  text-align: start;\n}\n.lt-quick-btn > span:not(.lt-quick-meta) {\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.lt-site-modes {\n  max-width: 420px;\n}\n.lt-quick-meta {\n  margin-inline-start: auto;\n  padding-inline-start: 8px;\n  color: var(--muted-foreground);\n  font-size: 12px;\n  font-weight: 400;\n}\n\n/* Section headings. */\n.lt-group {\n  margin: 18px 0 4px;\n  padding-bottom: 6px;\n  border-bottom: 1px solid var(--border);\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--muted-foreground);\n}\n.lt-group:first-child {\n  margin-top: 6px;\n}\n\n/* Menu commands, for a host that has no menu of its own. */\n.lt-actions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n  padding: 6px 0 0;\n}\n.lt-note {\n  color: var(--muted-foreground);\n  font-size: 12px;\n  padding-top: 10px;\n}\n\n/* The diagnostics report: fixed width, so columns line up as written. */\n.lt-report {\n  margin: 0;\n  padding: 14px 18px;\n  overflow: auto;\n  white-space: pre-wrap;\n  word-break: break-word;\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--foreground);\n  background: var(--surface-muted);\n  user-select: text;\n  -webkit-user-select: text;\n}\n\n/* ---------------------------------------------------------------- tools */\n\n/* The layer over a picture while an area, an object or words are being\n   chosen. It scrolls by default: a webtoon page is taller than the screen,\n   and a layer that swallowed every pan would strand the reader halfway down\n   it with only the close button for a way out. Only a gesture that has to be\n   a drag locks the page - see the region layer and the words. */\n.lt-tool {\n  position: absolute;\n  z-index: 2;\n  overflow: hidden;\n  background: rgba(9, 9, 11, 0.2);\n  outline: 2px solid rgba(255, 255, 255, 0.85);\n  outline-offset: -2px;\n  pointer-events: auto;\n  touch-action: pan-x pan-y;\n  -webkit-user-select: none;\n  user-select: none;\n  -webkit-touch-callout: none;\n}\n/* Dragging out a rectangle is the whole of this tool; without `none` the\n   finger scrolls the page instead. */\n.lt-tool-region {\n  cursor: crosshair;\n  touch-action: none;\n}\n/* The chosen area is the one part left undimmed; the shadow is the dimming,\n   clipped by the layer so it stops at the picture's edge. */\n.lt-sel {\n  position: absolute;\n  border: 2px solid #fff;\n  border-radius: 4px;\n  box-shadow: 0 0 0 9999px rgba(9, 9, 11, 0.45);\n  pointer-events: none;\n}\n.lt-sel[hidden] {\n  display: none;\n}\n\n/* A dot is 16px to look at and 44px to hit. */\n.lt-dot {\n  position: absolute;\n  width: 44px;\n  height: 44px;\n  margin: -22px 0 0 -22px;\n  padding: 0;\n  background: transparent;\n  border: 0;\n  border-radius: 50%;\n  cursor: pointer;\n  -webkit-tap-highlight-color: transparent;\n}\n.lt-dot::after {\n  content: '';\n  position: absolute;\n  inset: 14px;\n  border-radius: 50%;\n  background: #fff;\n  box-shadow: 0 0 0 3px rgba(9, 9, 11, 0.55), 0 1px 5px rgba(0, 0, 0, 0.6);\n  transition: transform 0.12s;\n}\n.lt-dot:hover::after,\n.lt-dot:focus-visible::after,\n.lt-dot:active::after {\n  transform: scale(1.3);\n}\n.lt-objbox {\n  position: absolute;\n  border: 2px solid #fff;\n  border-radius: 6px;\n  box-shadow: 0 0 0 1px rgba(9, 9, 11, 0.5);\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.12s;\n}\n.lt-dot:hover + .lt-objbox,\n.lt-dot:focus-visible + .lt-objbox,\n.lt-dot:active + .lt-objbox {\n  opacity: 1;\n}\n\n/* A stroke that starts on a word is a drag across words and must not pan; one\n   that starts between them scrolls. touch-action is read from where the touch\n   lands, intersected up the tree, and settled before any pointer event - so it\n   has to be on the word itself; setting it from a handler is too late. */\n.lt-word {\n  position: absolute;\n  border-radius: 3px;\n  background: rgba(255, 255, 255, 0.28);\n  box-shadow: 0 0 0 1px rgba(9, 9, 11, 0.45);\n  cursor: pointer;\n  touch-action: none;\n}\n.lt-word.lt-on {\n  background: rgba(56, 189, 248, 0.5);\n  box-shadow: 0 0 0 2px #fff, 0 0 0 3px rgba(9, 9, 11, 0.6);\n}\n\n.lt-bar {\n  position: absolute;\n  z-index: 3;\n  left: 50%;\n  bottom: calc(16px + var(--lt-kb) + env(safe-area-inset-bottom, 0px));\n  transform: translateX(-50%);\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  width: max-content;\n  max-width: min(720px, calc(100% - 24px));\n  padding: 8px 8px 8px 14px;\n  color: var(--foreground);\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: calc(var(--radius) + 4px);\n  box-shadow: var(--shadow);\n  pointer-events: auto;\n}\n.lt-bar-text {\n  flex: 1 1 180px;\n  min-width: 0;\n  max-height: 2.9em;\n  overflow: hidden;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.lt-bar .lt-ui-input {\n  flex: 1 1 200px;\n  width: auto;\n}\n.lt-bar-buttons {\n  display: flex;\n  gap: 6px;\n  margin-left: auto;\n}\n\n/* ------------------------------------------------ a thumb, not a cursor */\n\n/* The same question ui/menu.ts asks. Narrow, or touched: either way the\n   targets are 44px, the fields are 16px so iOS does not zoom into them, and\n   whatever opens does so from the bottom edge, where the thumb already is. */\n@media (max-width: 640px), (pointer: coarse) {\n  /* Never under 44px here, whatever size was chosen: small is a mouse's size. */\n  #lt-controls,\n  #lt-controls[data-size='s'] {\n    --lt-ctl: 44px;\n    gap: 6px;\n  }\n  #lt-controls[data-size='l'] {\n    --lt-ctl: 52px;\n  }\n\n  .lt-panel-backdrop {\n    align-items: flex-end;\n  }\n  .lt-panel {\n    width: 100%;\n    max-width: 640px;\n    margin-bottom: var(--lt-kb);\n    max-height: calc(var(--lt-svh) * 100 - var(--lt-kb) - 24px);\n    border-width: 1px 0 0;\n    border-radius: 14px 14px 0 0;\n  }\n  .lt-panel-head,\n  .lt-panel-foot {\n    padding-left: max(14px, env(safe-area-inset-left, 0px));\n    padding-right: max(14px, env(safe-area-inset-right, 0px));\n  }\n  .lt-panel-head {\n    padding-right: max(6px, env(safe-area-inset-right, 0px));\n  }\n  .lt-panel-foot {\n    padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));\n  }\n  .lt-panel-body {\n    padding-left: max(14px, env(safe-area-inset-left, 0px));\n    padding-right: max(14px, env(safe-area-inset-right, 0px));\n  }\n  /* The settings sheet is as tall as it may be whatever tab is open, so\n     changing tab does not move the strip out from under the thumb. */\n  .lt-settings {\n    height: calc(var(--lt-svh) * 100 - var(--lt-kb) - 24px);\n  }\n  .lt-tabs {\n    padding-left: max(10px, env(safe-area-inset-left, 0px));\n    padding-right: max(10px, env(safe-area-inset-right, 0px));\n  }\n  .lt-tab {\n    height: 44px;\n    padding: 0 14px;\n  }\n  .lt-search {\n    max-width: none;\n  }\n  .lt-reset {\n    width: 32px;\n    height: 32px;\n  }\n  /* The title says what it is; the sentence would cost the picture its room. */\n  .lt-live-head {\n    min-height: 40px;\n  }\n  .lt-live-body {\n    justify-content: center;\n  }\n  .lt-live-note {\n    display: none;\n  }\n  .lt-live-canvas {\n    height: clamp(48px, calc((var(--lt-svh) * 100 - var(--lt-kb) - 210px) * 0.3), 132px);\n  }\n  .lt-order-item {\n    min-height: 52px;\n  }\n  .lt-grip {\n    width: 40px;\n    height: 44px;\n  }\n  .lt-panel-foot {\n    flex-wrap: wrap;\n  }\n\n  .lt-bar {\n    left: max(8px, env(safe-area-inset-left, 0px));\n    right: max(8px, env(safe-area-inset-right, 0px));\n    bottom: calc(8px + var(--lt-kb) + env(safe-area-inset-bottom, 0px));\n    transform: none;\n    width: auto;\n    max-width: none;\n  }\n  .lt-bar .lt-ui-input {\n    flex-basis: 100%;\n  }\n  #lt-toast {\n    left: max(8px, env(safe-area-inset-left, 0px));\n    right: max(8px, env(safe-area-inset-right, 0px));\n    transform: none;\n    max-width: none;\n    font-size: 14px;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .lt-ctl,\n  .lt-live-chevron,\n  #lt-toast,\n  .lt-dot::after,\n  .lt-objbox {\n    transition: none;\n  }\n}\n\n/* --------------------------------------------------------------- quick editor */\n\n.lt-panel.lt-editor {\n  width: min(1080px, 96vw);\n  max-width: none;\n}\n.lt-editor-body {\n  display: flex;\n  gap: 14px;\n  min-height: 0;\n  padding: 12px 18px;\n  overflow: auto;\n  overscroll-behavior: contain;\n}\n.lt-editor-stage {\n  flex: 1 1 auto;\n  min-width: 0;\n  display: flex;\n  align-items: flex-start;\n  justify-content: center;\n}\n.lt-editor-frame {\n  position: relative;\n  display: inline-block;\n  line-height: 0;\n  max-width: 100%;\n  border-radius: var(--radius);\n  overflow: hidden;\n  background: var(--muted);\n  /* A finger dragging a box must not scroll the sheet. */\n  touch-action: none;\n}\n.lt-editor-img {\n  display: block;\n  max-width: 100%;\n  max-height: calc(var(--lt-dvh) * 66);\n  width: auto;\n  height: auto;\n  min-width: 120px;\n  min-height: 80px;\n  user-select: none;\n  -webkit-user-select: none;\n  transition: opacity 0.15s;\n}\n.lt-editor-frame.lt-busy .lt-editor-img {\n  opacity: 0.75;\n}\n.lt-editor-box {\n  position: absolute;\n  margin: 0;\n  padding: 0;\n  min-width: 14px;\n  min-height: 14px;\n  border: 1.5px dashed rgba(255, 255, 255, 0.85);\n  border-radius: 4px;\n  outline: 1px solid rgba(0, 0, 0, 0.45);\n  background: transparent;\n  cursor: grab;\n  touch-action: none;\n}\n.lt-editor-box:hover {\n  background: rgba(59, 130, 246, 0.12);\n}\n.lt-editor-box.lt-edited {\n  border-style: solid;\n  border-color: rgba(250, 204, 21, 0.95);\n}\n.lt-editor-box.lt-off {\n  border-color: rgba(161, 161, 170, 0.9);\n}\n.lt-editor-box.lt-picked {\n  border: 2px solid #3b82f6;\n  background: rgba(59, 130, 246, 0.16);\n  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.7);\n}\n.lt-editor-box:active {\n  cursor: grabbing;\n}\n.lt-editor-box:focus-visible {\n  outline: 2px solid var(--ring);\n}\n.lt-editor-side {\n  flex: 0 0 280px;\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n.lt-editor-hint {\n  margin: 0;\n}\n.lt-editor-fields {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n.lt-editor-fields[hidden],\n.lt-editor-hint[hidden] {\n  display: none;\n}\n.lt-editor-field {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n.lt-editor-field .lt-label {\n  display: flex;\n  justify-content: space-between;\n}\n.lt-editor-value {\n  color: var(--muted-foreground);\n  font-variant-numeric: tabular-nums;\n}\n.lt-editor-text {\n  min-height: 72px;\n  resize: vertical;\n  font: inherit;\n  line-height: 1.4;\n}\n.lt-editor-range {\n  width: 100%;\n  accent-color: var(--primary);\n}\n.lt-editor-colours {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 10px 16px;\n}\n.lt-editor-colour {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n.lt-editor-swatch {\n  width: 36px;\n  height: 28px;\n  padding: 0;\n  border: 1px solid var(--border);\n  border-radius: 6px;\n  background: transparent;\n  cursor: pointer;\n}\n.lt-editor-toggles {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n.lt-editor-toggles .lt-ui-btn[aria-pressed='true'] {\n  color: var(--primary-foreground, #fff);\n  background: var(--primary);\n}\n.lt-editor-foot {\n  flex-wrap: wrap;\n}\n\n@media (max-width: 760px), (pointer: coarse) {\n  .lt-panel.lt-editor {\n    width: 100%;\n  }\n  .lt-editor-body {\n    flex-direction: column;\n    padding-left: max(14px, env(safe-area-inset-left, 0px));\n    padding-right: max(14px, env(safe-area-inset-right, 0px));\n  }\n  .lt-editor-side {\n    flex: none;\n  }\n  .lt-editor-img {\n    max-height: calc(var(--lt-svh) * 46 - var(--lt-kb));\n  }\n  .lt-editor-swatch {\n    width: 44px;\n    height: 36px;\n  }\n  .lt-editor-toggles .lt-ui-btn,\n  .lt-editor-foot .lt-ui-btn {\n    min-height: 40px;\n  }\n  /* Two rows: what to do with the picture, then the way out, on the right\n     where the thumb is - not wherever the wrap happens to leave Apply. */\n  .lt-editor-foot .lt-spacer {\n    flex-basis: 100%;\n    height: 0;\n  }\n  .lt-editor-foot .lt-spacer + .lt-ui-btn {\n    margin-left: auto;\n  }\n}\n\n/* The tint swatches in General. Their colours are the tints themselves, not\n   the theme's, so each says what it will do before it is chosen. */\n/* Translated and failed keep their own colours: they are news, the tint is not. */\n:host([data-accent]) .lt-main:not(.lt-active):not(.lt-error) {\n  background: var(--primary);\n  border-color: transparent;\n}\n@media (hover: none), (pointer: coarse) {\n}\n\n/* ------------------------------------------------- the kit, fitted to us */\n\n/* The controls are pinus-ui-kit's (ui/kit.ts): `lt-ui-*`, coloured by our\n   tokens. What follows only fits them into our layout. A kit control sets\n   `display` on itself, which beats the browser's own [hidden]. */\n[hidden] {\n  display: none !important;\n}\n/* Tiles are the width of the row: under the name, not beside it. */\n.lt-row-tiles > .lt-ui-tiles {\n  min-width: 0;\n}\n/* The picture in a tile is one of our schematics: drawn in the tile's own\n   colour, the chosen one in the primary. */\n.lt-ui-tile .lt-ui-schem {\n  color: var(--foreground);\n  fill: none;\n  stroke: none;\n  stroke-width: 1.5;\n  stroke-linecap: round;\n  stroke-linejoin: round;\n}\n.lt-ui-tile[aria-checked='true'] .lt-ui-schem {\n  color: var(--primary);\n}\n.lt-ui-tile .lt-ui-schem text {\n  font: 600 11px system-ui, -apple-system, 'Segoe UI', sans-serif;\n  text-anchor: middle;\n  stroke: none;\n}\n.lt-tile-glyph {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 100%;\n  color: var(--muted-foreground);\n}\n.lt-ui-tile[aria-checked='true'] .lt-tile-glyph {\n  color: var(--primary);\n}\n/* The interface tiles say what each one is, which takes more than a line. */\n.lt-modes .lt-ui-tile__hint {\n  white-space: normal;\n  text-align: start;\n  line-height: 1.4;\n}\n/* The neutral tint is the theme's own primary. */\n.lt-tint-neutral {\n  background: var(--primary) !important;\n  border-style: solid !important;\n}\n.lt-slider {\n  flex: 1;\n}\n.lt-color .lt-ui-input {\n  flex: 1;\n}\n.lt-color-pick.lt-unset .lt-ui-cp-chip,\n.lt-color-pick.lt-unset .lt-ui-cp-code {\n  opacity: 0.35;\n}\n.lt-chord.lt-ui-btn {\n  justify-content: flex-start;\n}\n.lt-order-moves .lt-ui-btn {\n  width: 32px;\n  height: 32px;\n}\n.lt-bar .lt-ui-input {\n  flex: 1;\n  min-width: 0;\n}\n.lt-field-row .lt-ui-input {\n  flex: 1;\n  min-width: 0;\n}\n\n/* A finger needs 44 pixels, whatever the kit's size for a mouse. */\n@media (max-width: 640px), (pointer: coarse) {\n  .lt-ui-btn,\n  .lt-ui-input,\n  .lt-ui-select,\n  .lt-ui-combobox {\n    min-height: 44px;\n  }\n  .lt-ui-btn--size-icon {\n    width: 44px;\n    height: 44px;\n  }\n  .lt-ui-input {\n    font-size: 16px;\n  }\n  .lt-ui-tile {\n    min-height: 44px;\n  }\n  .lt-order-moves .lt-ui-btn {\n    width: 40px;\n    height: 44px;\n  }\n}\n/* Our choices are said in a few words, not one: they wrap rather than end\n   in an ellipsis that hides the part that tells them apart. */\n.lt-ui-tile__label {\n  white-space: normal;\n  overflow: visible;\n  text-overflow: clip;\n  line-height: 1.3;\n}\n";
  const HOST_ID = "lens-translate-root";
  let shadow = null;
  let host = null;
  const TOP = "2147483647";
  function fullscreenElement() {
    const doc = document;
    let element = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    for (; ; ) {
      const inner = element?.shadowRoot?.fullscreenElement;
      if (!inner || inner === element) return element;
      element = inner;
    }
  }
  function placeHost() {
    if (!host) return;
    const full = fullscreenElement();
    const home = full && canHoldUi(full.tagName) ? full.shadowRoot ?? full : document.documentElement;
    if (host.parentNode !== home) home.appendChild(host);
  }
  let overtakes = 0;
  const MAX_OVERTAKES = 5;
  function tendHost() {
    if (!host) return;
    placeHost();
    if (overtakes >= MAX_OVERTAKES) return;
    let sibling = host.nextElementSibling;
    for (let seen = 0; sibling && seen < 20; seen += 1, sibling = sibling.nextElementSibling) {
      const style = getComputedStyle(sibling);
      if (style.zIndex === TOP && style.position !== "static") {
        overtakes += 1;
        host.parentNode?.appendChild(host);
        return;
      }
    }
  }
  function trackKeyboard(target) {
    const visual = window.visualViewport;
    if (!visual || typeof visual.addEventListener !== "function") return;
    const update = () => {
      target.style.setProperty("--lt-kb", `${keyboardInset(window.innerHeight, visual)}px`);
    };
    visual.addEventListener("resize", update);
    visual.addEventListener("scroll", update);
    update();
  }
  const CONTAINED = [
    "click",
    "dblclick",
    "auxclick",
    "contextmenu",
    "pointerdown",
    "pointerup",
    "pointermove",
    "pointercancel",
    "mousedown",
    "mouseup",
    "touchstart",
    "touchend",
    "touchmove",
    "touchcancel",
    "wheel"
  ];
  function containEvents(target) {
    const stop = (event) => event.stopPropagation();
    for (const type of CONTAINED) target.addEventListener(type, stop, { passive: true });
  }
  function applyPopupOpacity(raw) {
    if (!host) return;
    const percent = clampOpacity(raw);
    host.style.setProperty("--lt-opacity", `${percent}%`);
    host.toggleAttribute("data-translucent", percent < MAX_OPACITY);
  }
  function applyLook(theme, accent) {
    if (host) applyKitLook(host, theme, accent);
  }
  function adoptStyles(root, css2) {
    try {
      if ("adoptedStyleSheets" in root && typeof CSSStyleSheet.prototype.replaceSync === "function") {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css2);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
        return;
      }
    } catch {
    }
    const element = document.createElement("style");
    element.textContent = css2;
    root.appendChild(element);
  }
  function uiRoot() {
    if (shadow) return shadow;
    host = document.createElement("div");
    host.id = HOST_ID;
    host.dataset["version"] = scriptVersion();
    shadow = host.attachShadow({ mode: "open" });
    setUpKit(uiRoot, shadow);
    adoptStyles(shadow, `${styles}
${OVERLAY_CSS}`);
    shadow.addEventListener("wheel", (event) => scrollWheel(event), { passive: false });
    containEvents(host);
    applyPopupOpacity(getSettings().popupOpacity);
    applyLook(getSettings().uiTheme, getSettings().uiAccent);
    placeHost();
    trackKeyboard(host);
    for (const type of ["fullscreenchange", "webkitfullscreenchange"]) {
      document.addEventListener(type, placeHost);
    }
    return shadow;
  }
  function isOurs(node) {
    const element = node;
    return Boolean(element?.closest?.(`#${HOST_ID}`)) || element?.getRootNode?.() === shadow;
  }
  const COMPACT_QUERY = "(max-width: 640px), (pointer: coarse)";
  const isCompact = () => window.matchMedia(COMPACT_QUERY).matches;
  let menu = null;
  let teardown = null;
  function closeMenu() {
    teardown?.();
    teardown = null;
    menu?.remove();
    menu = null;
  }
  const isMenuOpen = () => menu !== null;
  function buildItem(item) {
    const entry = document.createElement("button");
    entry.type = "button";
    entry.className = "lt-menu-item";
    entry.setAttribute("role", "menuitem");
    if (item.id) entry.dataset["item"] = item.id;
    if (item.icon) entry.appendChild(iconNode(item.icon));
    else {
      const blank2 = document.createElement("span");
      blank2.className = "lt-icon";
      entry.appendChild(blank2);
    }
    const label = document.createElement("span");
    label.textContent = item.label;
    entry.appendChild(label);
    if (item.disabled) entry.disabled = true;
    const field = item.field;
    if (!field) {
      entry.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        item.run();
      });
      return entry;
    }
    const group = document.createElement("div");
    group.className = "lt-menu-ask";
    const row2 = document.createElement("div");
    row2.className = "lt-field-row";
    const input$1 = input({ type: "text" });
    input$1.value = field.value;
    input$1.placeholder = field.placeholder;
    input$1.setAttribute("aria-label", field.placeholder);
    input$1.enterKeyHint = "send";
    const send = uiButton("", { variant: "default", size: "icon", icon: "send", name: field.sendLabel });
    row2.append(input$1, send);
    group.append(entry, row2);
    const submit = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const text2 = input$1.value;
      closeMenu();
      field.submit(text2);
    };
    entry.addEventListener("click", submit);
    send.addEventListener("click", submit);
    input$1.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) submit(event);
    });
    return group;
  }
  function openMenu(at2, items, opener) {
    closeMenu();
    const compact = isCompact();
    const element = document.createElement("div");
    element.className = compact ? "lt-menu lt-sheet" : "lt-menu";
    element.setAttribute("role", "menu");
    for (const item of items) {
      if (item.divider) {
        const rule = document.createElement("div");
        rule.className = "lt-menu-rule";
        element.appendChild(rule);
      }
      element.appendChild(buildItem(item));
    }
    for (const type of ["keydown", "keyup", "keypress"]) {
      element.addEventListener(type, (event) => {
        if (event.key !== "Escape") event.stopPropagation();
      });
    }
    let outer = element;
    if (compact) {
      const scrim = document.createElement("div");
      scrim.className = "lt-scrim";
      scrim.appendChild(element);
      scrim.addEventListener("click", (event) => {
        if (event.target !== scrim) return;
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
      });
      outer = scrim;
    }
    uiRoot().appendChild(outer);
    menu = outer;
    if (!compact) {
      const box = element.getBoundingClientRect();
      const left = Math.max(4, Math.min(at2.left, window.innerWidth - box.width - 4));
      const top2 = Math.max(4, Math.min(at2.top, window.innerHeight - box.height - 4));
      element.style.left = `${left}px`;
      element.style.top = `${top2}px`;
    }
    const away = (event) => {
      const path = event.composedPath();
      if (path.includes(element) || opener && path.includes(opener)) return;
      closeMenu();
    };
    const escape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.stopPropagation();
      event.preventDefault();
      closeMenu();
    };
    const scrolled = (event) => {
      if (!isOurs(event.target)) closeMenu();
    };
    if (!compact) document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", escape, true);
    if (!compact) window.addEventListener("scroll", scrolled, true);
    window.addEventListener("blur", closeMenu);
    teardown = () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("blur", closeMenu);
    };
    element.querySelector(".lt-menu-item:not(:disabled)")?.focus({ preventScroll: true });
  }
  const SAMPLE_W = 400;
  const SAMPLE_H = 220;
  const SAMPLE_BUBBLES = [
    { cx: 104, cy: 84, rx: 84, ry: 66 },
    { cx: 301, cy: 82, rx: 58, ry: 68 }
  ];
  const SAMPLE_BAND_TOP = 164;
  const BLACK = 4279308561;
  const WHITE = 4294967295;
  const BAND = 4280953418;
  function row(source, cx2, cy, size) {
    return { source, cx: cx2, cy, w: [...source].length * size, h: size + 1 };
  }
  function rowFrom(source, left, cy, size) {
    const w = [...source].length * size;
    return { source, cx: left + w / 2, cy, w, h: size + 1 };
  }
  function column(source, cx2, top2, size) {
    const h = [...source].length * size;
    return { source, cx: cx2, cy: top2 + h / 2, w: size + 1, h };
  }
  const SAMPLE = [
    {
      id: "bubble",
      direction: WritingDirection.LeftToRight,
      alignment: Alignment.Center,
      size: 15,
      textColor: BLACK,
      bgColor: WHITE,
      hPad: 0.4,
      vPad: 0.4,
      lines: [row("どうして", 104, 62, 15), row("ここに", 104, 84, 15), row("いるの？", 104, 106, 15)]
    },
    {
      id: "column",
      direction: WritingDirection.TopToBottom,
      alignment: Alignment.Center,
      size: 15,
      textColor: BLACK,
      bgColor: WHITE,
      hPad: 0.05,
      vPad: 0.05,
      // Right to left, as a vertical page is read.
      lines: [column("まさか君が", 312, 46, 15), column("来るとは", 290, 46, 15)]
    },
    {
      id: "caption",
      direction: WritingDirection.LeftToRight,
      alignment: Alignment.Left,
      size: 17,
      textColor: WHITE,
      bgColor: BAND,
      hPad: 0.4,
      vPad: 0.4,
      lines: [rowFrom("この先は関係者以外", 16, 181, 17), rowFrom("立入禁止です", 16, 204, 17)]
    }
  ];
  const TEXTS = {
    en: {
      glue: " ",
      bubble: ["What are you", "doing here", "so late?"],
      column: ["I never thought", "you'd come"],
      caption: ["Staff only", "No entry"]
    },
    ru: {
      glue: " ",
      bubble: ["Что ты здесь", "делаешь", "так поздно?"],
      column: ["Не думал,", "что ты придёшь"],
      caption: ["Только персонал", "Вход запрещён"]
    },
    ja: {
      glue: "",
      bubble: ["どうして", "ここに", "いるの？"],
      column: ["まさか君が", "来るとは"],
      caption: ["この先は関係者以外", "立入禁止です"]
    },
    zh: {
      glue: "",
      bubble: ["你怎么", "会在", "这里？"],
      column: ["没想到", "你会来"],
      caption: ["非工作人员", "禁止入内"]
    },
    ko: {
      glue: " ",
      bubble: ["너 왜", "여기", "있어?"],
      column: ["네가 올 줄은", "몰랐어"],
      caption: ["관계자 외", "출입 금지"]
    }
  };
  function sampleLanguage(targetLang) {
    const base = (targetLang.split("-")[0] ?? "").toLowerCase();
    return Object.hasOwn(TEXTS, base) ? base : "en";
  }
  const geometryOf = (box) => ({
    cx: box.cx / SAMPLE_W,
    cy: box.cy / SAMPLE_H,
    w: box.w / SAMPLE_W,
    h: box.h / SAMPLE_H,
    angle: 0
  });
  function paragraphBox(paragraph) {
    let left = Infinity;
    let top2 = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const line2 of paragraph.lines) {
      left = Math.min(left, line2.cx - line2.w / 2);
      right = Math.max(right, line2.cx + line2.w / 2);
      top2 = Math.min(top2, line2.cy - line2.h / 2);
      bottom = Math.max(bottom, line2.cy + line2.h / 2);
    }
    return { cx: (left + right) / 2, cy: (top2 + bottom) / 2, w: right - left, h: bottom - top2 };
  }
  function patchRect(paragraph, line2) {
    const w = line2.w + paragraph.hPad * line2.h;
    const h = line2.h + paragraph.vPad * line2.h;
    return { x: line2.cx - w / 2, y: line2.cy - h / 2, w, h };
  }
  function sampleBlocks(targetLang, patches = []) {
    const language = sampleLanguage(targetLang);
    const text2 = TEXTS[language];
    let at2 = 0;
    return SAMPLE.map((paragraph) => {
      const parts = text2[paragraph.id];
      let translation = "";
      const lines = paragraph.lines.map((line2, index) => {
        const part = parts[index] ?? "";
        if (index > 0) translation += text2.glue;
        const words = [];
        for (const match of part.matchAll(/\S+/g)) {
          const start2 = translation.length + match.index;
          words.push([start2, start2 + match[0].length]);
        }
        translation += part;
        const bytes2 = patches[at2] ?? null;
        at2 += 1;
        return {
          words,
          textColor: paragraph.textColor,
          bgColor: paragraph.bgColor,
          geometry: geometryOf(line2),
          background: bytes2 ? { bytes: bytes2, hPad: paragraph.hPad, vPad: paragraph.vPad } : null
        };
      });
      return {
        translation,
        geometry: geometryOf(paragraphBox(paragraph)),
        sourceLang: "ja",
        targetLang: language,
        writingDirection: paragraph.direction,
        alignment: paragraph.alignment,
        lines
      };
    });
  }
  const DRAWN = Object.keys({
    fontFamily: 0,
    fontWeight: 0,
    textColor: 0,
    outlineColor: 0,
    fillColor: 0,
    drawBackground: 0,
    patchPadding: 0,
    verticalText: 0,
    minReadablePx: 0,
    supersample: 0,
    maxCanvasSide: 0,
    mangaMinPx: 0,
    mangaMode: 0,
    mangaBoxGrowth: 0,
    outlineScale: 0,
    eraseMode: 0,
    hullPadding: 0,
    reflowHorizontal: 0,
    bubbleShape: 0,
    fitToBox: 0,
    keepMinSize: 0,
    lineSpacing: 0,
    textAlign: 0
  });
  function previewSignature(settings, displayedWidth) {
    const parts = DRAWN.map((name) => `${name}=${String(settings[name])}`);
    parts.push(`lang=${sampleLanguage(settings.targetLang)}`);
    parts.push(`opacity=${settings.coverOpacity}`);
    parts.push(`w=${Math.round(displayedWidth)}`);
    return parts.join("");
  }
  const DEBOUNCE_MS = 150;
  const RESIDUE = 0.12;
  const SCENE_FONT = "sans-serif";
  function paintGround(ctx) {
    ctx.fillStyle = "#e7e2d8";
    ctx.fillRect(0, 0, SAMPLE_W, SAMPLE_H);
    ctx.fillStyle = "rgba(30, 30, 40, 0.22)";
    for (let y = 3; y < SAMPLE_BAND_TOP; y += 6) {
      for (let x = y / 3 % 2 ? 3 : 6; x < SAMPLE_W; x += 6) {
        ctx.beginPath();
        ctx.arc(x, y, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const band = ctx.createLinearGradient(0, 0, SAMPLE_W, 0);
    band.addColorStop(0, "#1b2440");
    band.addColorStop(1, "#6a2c5b");
    ctx.fillStyle = band;
    ctx.fillRect(0, SAMPLE_BAND_TOP, SAMPLE_W, SAMPLE_H - SAMPLE_BAND_TOP);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, SAMPLE_BAND_TOP, SAMPLE_W, SAMPLE_H - SAMPLE_BAND_TOP);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 5;
    for (let x = -60; x < SAMPLE_W; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, SAMPLE_H);
      ctx.lineTo(x + 60, SAMPLE_BAND_TOP);
      ctx.stroke();
    }
    ctx.restore();
    const [speech] = SAMPLE_BUBBLES;
    const shapes = SAMPLE_BUBBLES.map((bubble) => () => {
      ctx.beginPath();
      ctx.ellipse(bubble.cx, bubble.cy, bubble.rx, bubble.ry, 0, 0, Math.PI * 2);
    });
    if (speech) {
      const foot = speech.cy + speech.ry;
      shapes.push(() => {
        ctx.beginPath();
        ctx.moveTo(speech.cx - 46, foot - 16);
        ctx.lineTo(speech.cx - 62, foot + 8);
        ctx.lineTo(speech.cx - 22, foot - 6);
        ctx.closePath();
      });
    }
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 5;
    for (const trace of shapes) {
      trace();
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    for (const trace of shapes) {
      trace();
      ctx.fill();
    }
  }
  function paintSource(ctx) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const paragraph of SAMPLE) {
      ctx.font = `${paragraph.size}px ${SCENE_FONT}`;
      ctx.fillStyle = argbToCss(paragraph.textColor);
      for (const line2 of paragraph.lines) {
        if (paragraph.direction !== WritingDirection.TopToBottom) {
          ctx.fillText(line2.source, line2.cx, line2.cy);
          continue;
        }
        const top2 = line2.cy - line2.h / 2;
        [...line2.source].forEach((char, index) => {
          ctx.fillText(char, line2.cx, top2 + (index + 0.5) * paragraph.size);
        });
      }
    }
  }
  function blank() {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_W;
    canvas.height = SAMPLE_H;
    const ctx = canvas.getContext("2d");
    return ctx ? { canvas, ctx } : null;
  }
  async function encode(canvas) {
    const blob = await new Promise((resolve2) => canvas.toBlob(resolve2, "image/webp"));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  }
  async function buildScene() {
    const picture = blank();
    const erased = blank();
    if (!picture || !erased) return null;
    paintGround(picture.ctx);
    paintSource(picture.ctx);
    paintGround(erased.ctx);
    erased.ctx.globalAlpha = RESIDUE;
    paintSource(erased.ctx);
    const patches = [];
    for (const paragraph of SAMPLE) {
      for (const line2 of paragraph.lines) {
        const area = patchRect(paragraph, line2);
        const cut = document.createElement("canvas");
        cut.width = Math.max(1, Math.round(area.w));
        cut.height = Math.max(1, Math.round(area.h));
        const ctx = cut.getContext("2d");
        if (!ctx) {
          patches.push(null);
          continue;
        }
        ctx.drawImage(erased.canvas, area.x, area.y, area.w, area.h, 0, 0, cut.width, cut.height);
        patches.push(await encode(cut));
      }
    }
    return { picture: picture.canvas, patches };
  }
  let scene = null;
  let open = true;
  function createPreview() {
    const element = document.createElement("details");
    element.className = "lt-live lt-extra";
    element.open = open;
    const summary = document.createElement("summary");
    summary.className = "lt-live-head";
    const chevron = document.createElement("span");
    chevron.className = "lt-live-chevron";
    chevron.replaceChildren(iconNode("down", 14));
    const title = document.createElement("span");
    title.textContent = t("preview.title");
    summary.append(chevron, title);
    const canvas = document.createElement("canvas");
    canvas.className = "lt-live-canvas";
    canvas.width = SAMPLE_W;
    canvas.height = SAMPLE_H;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", t("preview.title"));
    const note = document.createElement("div");
    note.className = "lt-live-note";
    note.textContent = t("preview.note");
    const body2 = document.createElement("div");
    body2.className = "lt-live-body";
    body2.append(canvas, note);
    element.append(summary, body2);
    let timer;
    let pending2 = null;
    let shown2 = "";
    let generation2 = 0;
    let disposed = false;
    const draw2 = async () => {
      const read = pending2;
      if (!read || disposed || canvas.getClientRects().length === 0) return;
      const settings = read();
      const width = SAMPLE_W;
      const signature = previewSignature(settings, width);
      pending2 = null;
      if (signature === shown2) return;
      const mine = ++generation2;
      try {
        scene ??= buildScene();
        const made = await scene;
        if (!made) return;
        const drawn = await renderToCanvas(
          made.picture,
          SAMPLE_W,
          SAMPLE_H,
          sampleBlocks(settings.targetLang, made.patches),
          settings,
          width
        );
        if (mine === generation2 && !disposed) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            canvas.width = drawn.width;
            canvas.height = drawn.height;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(made.picture, 0, 0, canvas.width, canvas.height);
            ctx.globalAlpha = Math.min(1, Math.max(0, settings.coverOpacity / 100));
            ctx.drawImage(drawn, 0, 0);
            ctx.globalAlpha = 1;
            shown2 = signature;
          }
        }
      } catch {
      }
    };
    const schedule = (read, delay = DEBOUNCE_MS) => {
      if (disposed) return;
      pending2 = read;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void draw2(), delay);
    };
    element.addEventListener("toggle", () => {
      open = element.open;
      if (element.open && pending2) schedule(pending2, 0);
    });
    return {
      element,
      schedule,
      dispose() {
        disposed = true;
        pending2 = null;
        window.clearTimeout(timer);
      }
    };
  }
  const SCHEMATIC_W = 60;
  const SCHEMATIC_H = 40;
  const rect = (x, y, w, h, tone, r = 1.5) => ({
    kind: "rect",
    x,
    y,
    w,
    h,
    r,
    tone
  });
  const line$1 = (x1, y1, x2, y2, tone = "ink") => ({
    kind: "line",
    x1,
    y1,
    x2,
    y2,
    tone
  });
  const stroke = (cx2, y, w, tone = "ink") => line$1(cx2 - w / 2, y, cx2 + w / 2, y, tone);
  const FRAME = { x: 4, y: 4, w: 52, h: 32 };
  const frame = () => rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, "dim", 3);
  function controls(corner, size, count = 3) {
    const inset2 = 3;
    const gap = 2;
    const right = corner === "tr" || corner === "br";
    const bottom = corner === "br" || corner === "bl";
    const y = bottom ? FRAME.y + FRAME.h - inset2 - size : FRAME.y + inset2;
    const shapes = [];
    for (let i = 0; i < count; i += 1) {
      const step = i * (size + gap);
      const x = right ? FRAME.x + FRAME.w - inset2 - size - step : FRAME.x + inset2 + step;
      shapes.push(rect(x, y, size, size, i === 0 ? "solid" : "ink"));
    }
    return shapes;
  }
  const pointer = (x, y) => ({
    kind: "polygon",
    tone: "solid",
    points: [
      [x, y],
      [x, y + 10],
      [x + 2.8, y + 7.4],
      [x + 4.6, y + 11.2],
      [x + 6.2, y + 10.4],
      [x + 4.4, y + 6.8],
      [x + 7.6, y + 6.8]
    ]
  });
  function buttonMode(value) {
    if (value === "hover") return [frame(), ...controls("tr", 7, 1), pointer(24, 14)];
    if (value === "pinned") return [frame(), ...controls("tr", 7, 1)];
    return [
      rect(3, 8, 34, 24, "dim", 3),
      rect(27, 11, 7, 7, "solid"),
      pointer(13, 15),
      rect(43, 4, 14, 32, "dim", 3),
      rect(49, 7, 5, 5, "solid")
    ];
  }
  const TEXT_LINES = [
    [11, 34],
    [20, 22],
    [29, 30]
  ];
  function eraseMode(value) {
    const shapes = [];
    if (value === "hull") {
      shapes.push({
        kind: "polygon",
        tone: "soft",
        points: [[11, 5.5], [49, 5.5], [47, 34.5], [13, 34.5]]
      });
    } else {
      for (const [y, w] of TEXT_LINES) shapes.push(rect(30 - w / 2 - 2, y - 3.5, w + 4, 7, "soft"));
    }
    for (const [y, w] of TEXT_LINES) shapes.push(stroke(30, y, w - 4));
    return shapes;
  }
  function script(x, glyph, vertical) {
    const shapes = [{ kind: "text", x: x + 5.5, y: 24, text: glyph, tone: "solid" }];
    if (vertical) {
      shapes.push(line$1(x + 15, 8, x + 15, 26), line$1(x + 20, 8, x + 20, 32), line$1(x + 25, 8, x + 25, 32));
    } else {
      shapes.push(line$1(x + 13, 12, x + 26, 12), line$1(x + 13, 20, x + 26, 20), line$1(x + 13, 28, x + 21, 28));
    }
    return shapes;
  }
  function verticalText(value) {
    return [
      ...script(2, "文", value !== "horizontal"),
      line$1(30, 7, 30, 33, "dim"),
      ...script(31, "A", value === "keep")
    ];
  }
  const ALIGN_WIDTHS = [36, 24, 30, 18];
  function textAlign(value) {
    if (value === "auto") {
      const block2 = (left, tone) => [16, 10, 14, 8].map((w, i) => line$1(left, 11 + i * 6, left + w, 11 + i * 6, tone));
      return [
        ...block2(6, "dim"),
        line$1(26, 20, 34, 20, "dim"),
        line$1(31, 17, 34, 20, "dim"),
        line$1(31, 23, 34, 20, "dim"),
        ...block2(38, "ink")
      ];
    }
    return ALIGN_WIDTHS.map((w, i) => {
      const y = 11 + i * 6;
      if (value === "left") return line$1(12, y, 12 + w, y);
      if (value === "right") return line$1(48 - w, y, 48, y);
      return stroke(30, y, w);
    });
  }
  function reflowHorizontal(value) {
    const bubble = { kind: "ellipse", cx: 18, cy: 20, rx: 13, ry: 13, tone: "dim" };
    const inBubble = value === "off" ? [stroke(18, 14, 31), stroke(18, 20, 25), stroke(18, 26, 29)] : [stroke(18, 14, 13), stroke(18, 20, 19), stroke(18, 26, 13)];
    const paragraph = value === "on" ? [line$1(42, 14, 53, 14), line$1(42, 20, 53, 20), line$1(42, 26, 53, 26)] : [line$1(42, 14, 54, 14), line$1(42, 20, 54, 20), line$1(42, 26, 47, 26)];
    return [bubble, ...inBubble, rect(38, 7, 19, 26, "dim", 2), ...paragraph];
  }
  const BUTTON_SIZES = { s: 5, m: 7, l: 10 };
  const DRAWERS = {
    buttonCorner: (value) => [frame(), ...controls(value, 7)],
    buttonSize: (value) => [frame(), ...controls("tr", BUTTON_SIZES[value] ?? 7)],
    buttonMode,
    eraseMode,
    verticalText,
    textAlign,
    reflowHorizontal
  };
  function hasSchematic(key) {
    return Object.hasOwn(DRAWERS, key);
  }
  function schematic(key, value) {
    return DRAWERS[key]?.(value) ?? [];
  }
  const REPO = "https://github.com/bropines/chrome-lens-userscript";
  const BUTTON_ICONS = {
    translate: "translate",
    search: "search",
    ask: "sparkles",
    area: "area",
    objects: "objects",
    text: "text",
    qr: "qr",
    copy: "copy",
    edit: "edit",
    settings: "settings",
    menu: "more"
  };
  let panel$1 = null;
  let requestClose = null;
  let stopListening = null;
  let recording = false;
  function drawOutlinePreview(canvas, scale) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    const size = 22;
    ctx.clearRect(0, 0, width, height);
    const halves = [
      { x: 0, bg: "#f2f0ea", fg: "#141414", label: "light" },
      { x: width / 2, bg: "#141414", fg: "#f4f4f4", label: "dark" }
    ];
    for (const half of halves) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(half.x, 0, width / 2, height);
      ctx.clip();
      ctx.fillStyle = half.bg;
      ctx.fillRect(half.x, 0, width / 2, height);
      ctx.strokeStyle = half.fg;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      for (let i = 0; i < 16; i += 1) {
        const x2 = half.x + 6 + i * 41 % (width / 2 - 14);
        const y2 = 8 + i * 29 % (height - 18);
        ctx.strokeRect(x2, y2, 9, 13);
        ctx.beginPath();
        ctx.moveTo(x2 + 2, y2 + 4);
        ctx.lineTo(x2 + 7, y2 + 10);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.font = `${size}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = "middle";
      const sample = half.label === "light" ? "Пример текста" : "sample text";
      const x = half.x + (width / 2 - ctx.measureText(sample).width) / 2;
      const y = height / 2;
      const outline = size * 0.02 * 2 * scale;
      if (outline > 0) {
        ctx.strokeStyle = half.bg;
        ctx.lineWidth = outline * 2;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.miterLimit = 2;
        ctx.strokeText(sample, x, y);
      }
      ctx.fillStyle = half.fg;
      ctx.fillText(sample, x, y);
      ctx.restore();
    }
    ctx.strokeStyle = "rgba(128,128,128,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.stroke();
  }
  function el$1(tag, className, text2) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text2 !== void 0) element.textContent = text2;
    return element;
  }
  function button$1(className, text2, act) {
    const element = el$1("button", className, text2);
    element.type = "button";
    return element;
  }
  function action(label, options = {}) {
    const node = button$2({
      label,
      variant: options.variant ?? "outline",
      size: options.size ?? "default",
      ...options.icon ? { icon: iconNode(options.icon, 16) } : {},
      ...options.name ? { ariaLabel: options.name, title: options.name } : {},
      ...options.className ? { className: options.className } : {}
    });
    if (options.act) node.dataset["act"] = options.act;
    return node;
  }
  const changed = (control) => {
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const toneClass = (tone) => `lt-sch-${tone}`;
  function buildTiles(field, settings) {
    const pictured = hasSchematic(field.key);
    const group = optionTiles({
      ariaLabel: fieldLabel(field),
      value: String(settings[field.key]),
      key: field.key,
      minWidth: pictured ? 104 : 128,
      ...pictured ? { sampleHeight: 40 } : {},
      options: fieldChoices(field).map(([value, label]) => ({
        value,
        label,
        ...pictured ? {
          preview: () => schematic$1(schematic(field.key, value), { width: SCHEMATIC_W, height: SCHEMATIC_H, toneClass })
        } : {}
      })),
      onChange: () => changed(group)
    });
    return group;
  }
  const MOST_TILES = 4;
  function buildChoice(field, settings) {
    const value = String(settings[field.key]);
    if (field.choices) {
      const list = combobox({
        ariaLabel: fieldLabel(field),
        value,
        key: field.key,
        options: field.choices().map(([code2, label]) => ({ value: code2, label, keywords: code2 })),
        onChange: () => changed(list)
      });
      return list;
    }
    if (hasSchematic(field.key) || (field.options?.length ?? 0) <= MOST_TILES) return buildTiles(field, settings);
    const select$1 = select({
      value,
      ariaLabel: fieldLabel(field),
      options: fieldChoices(field).map(([option, label]) => ({ value: option, label }))
    });
    select$1.dataset["key"] = field.key;
    return select$1;
  }
  function readout(field, value) {
    if (field.unit === "px") return `${value} px`;
    if (field.unit === "%") return `${Math.round(value * 100)}%`;
    if (field.unit === "pct") return `${Math.round(value)}%`;
    return `${value.toFixed((field.step ?? 1) < 0.1 ? 2 : 1)}x`;
  }
  function sizeExamples(grid) {
    const panel2 = el$1("div", "lt-size-examples lt-row-wide lt-extra");
    const sizes = [20, 64, 160, 360, 1080];
    const table = el$1("table");
    const head = table.createTHead().insertRow();
    head.appendChild(el$1("th"));
    for (const size of sizes) {
      const cell = el$1("th");
      cell.append(el$1("span", "lt-size-art"), String(size));
      head.appendChild(cell);
    }
    const rows = table.createTBody();
    const updates = ["hover", "pin", "auto"].map((mode) => {
      const row2 = rows.insertRow();
      const label = el$1("th", void 0, t(`sizes.${mode}`));
      label.scope = "row";
      row2.appendChild(label);
      const cells = sizes.map(() => row2.insertCell());
      return (minimum) => {
        cells.forEach((cell, index) => {
          const pass = sizes[index] >= minimum;
          cell.classList.toggle("lt-pass", pass);
          cell.textContent = pass ? "✓" : "×";
        });
      };
    });
    const read = (key) => grid.querySelector(`[data-key="${key}"]`).valueAsNumber;
    const refresh2 = () => {
      const min = read("minImageSize");
      updates[0](min);
      updates[1](Math.max(min, read("pinMinPx")));
      updates[2](Math.max(min, read("autoMinPx")));
    };
    grid.addEventListener("input", refresh2);
    grid.addEventListener("change", refresh2);
    refresh2();
    table.createCaption().textContent = t("sizes.title");
    panel2.appendChild(table);
    return panel2;
  }
  function buildRange(field, settings) {
    const wantsPreview = field.key === "outlineScale";
    const livePopup = field.key === "popupOpacity";
    const preview = el$1("canvas", "lt-preview");
    preview.width = 460;
    preview.height = 64;
    const react = (number) => {
      if (wantsPreview) drawOutlinePreview(preview, number);
      if (livePopup) applyPopupOpacity(number);
    };
    const holder = slider({
      value: Number(settings[field.key]),
      ...field.min !== void 0 ? { min: field.min } : {},
      ...field.max !== void 0 ? { max: field.max } : {},
      ...field.step !== void 0 ? { step: field.step } : {},
      ariaLabel: fieldLabel(field),
      showValue: (number) => readout(field, number),
      className: "lt-slider",
      onInput: react
    });
    const range = holder.querySelector("input");
    if (range) range.dataset["key"] = field.key;
    react(Number(settings[field.key]));
    return wantsPreview ? [holder, preview] : [holder];
  }
  const SWATCHES = ["#ffffff", "#000000", "#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899"];
  function buildColor(field, settings) {
    const text2 = input({ value: String(settings[field.key]), placeholder: t("color.auto"), className: "lt-color-text" });
    text2.dataset["key"] = field.key;
    text2.maxLength = 7;
    text2.spellcheck = false;
    const valid = () => /^#[0-9a-f]{6}$/i.test(text2.value.trim()) ? text2.value.trim() : null;
    const picker = colorPicker({
      value: valid() ?? "#ffffff",
      ariaLabel: t("color.pick"),
      swatches: SWATCHES,
      className: "lt-color-pick",
      onInput: (hex) => {
        text2.value = hex;
        picker.classList.remove("lt-unset");
        text2.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    picker.classList.toggle("lt-unset", valid() === null);
    text2.addEventListener("input", () => picker.classList.toggle("lt-unset", valid() === null));
    const holder = el$1("span", "lt-color");
    holder.append(picker, text2);
    return [holder];
  }
  function buildChord(field, settings) {
    const value = el$1("input");
    value.type = "hidden";
    value.value = String(settings[field.key]);
    value.dataset["key"] = field.key;
    const record = action("", { className: "lt-chord" });
    const clear = action("", { variant: "ghost", size: "icon", icon: "close", name: t("chord.clear") });
    let listening2 = false;
    const show = () => {
      record.textContent = listening2 ? t("chord.record") : formatChord(value.value) || t("chord.none");
      record.classList.toggle("lt-recording", listening2);
      clear.hidden = !value.value;
    };
    const stop = () => {
      listening2 = false;
      recording = false;
      show();
    };
    const set = (next) => {
      value.value = next;
      stop();
      changed(value);
    };
    record.addEventListener("click", () => {
      listening2 = !listening2;
      recording = listening2;
      show();
    });
    record.addEventListener("blur", () => {
      if (listening2) stop();
    });
    record.addEventListener("keydown", (event) => {
      if (!listening2) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") return stop();
      if (event.key === "Backspace" || event.key === "Delete") return set("");
      const chord = chordFromEvent(event);
      if (chord) set(serializeChord(chord));
      return void 0;
    });
    clear.addEventListener("click", () => set(""));
    show();
    const holder = el$1("span", "lt-chord-row");
    holder.append(value, record, clear);
    return [holder];
  }
  function buildButtons(field, settings) {
    const value = el$1("input");
    value.type = "hidden";
    value.value = String(settings[field.key]);
    value.dataset["key"] = field.key;
    let entries2 = parseButtons(value.value);
    const list = el$1("ul", "lt-order");
    const rows = /* @__PURE__ */ new Map();
    const commit = (next, focus) => {
      entries2 = next;
      value.value = serializeButtons(entries2);
      for (const entry of entries2) {
        const row2 = rows.get(entry.id);
        if (row2) list.appendChild(row2);
      }
      if (focus) rows.get(focus.id)?.querySelector(`[data-move="${focus.act}"]`)?.focus();
      changed(value);
    };
    for (const entry of entries2) {
      const name = t(`act.${entry.id}`);
      const row2 = el$1("li", "lt-order-item");
      row2.dataset["button"] = entry.id;
      const grip = el$1("span", "lt-grip");
      grip.replaceChildren(iconNode("grip", 16));
      grip.title = t("buttons.drag");
      const pin = checkbox({
        checked: entry.pinned,
        ariaLabel: t("buttons.pin", { name }),
        onChange: () => commit(togglePinned(entries2, entry.id))
      });
      const label = el$1("span", "lt-order-name");
      label.replaceChildren(iconNode(BUTTON_ICONS[entry.id], 16));
      label.append(name);
      const up = action("", { variant: "ghost", size: "icon", icon: "up", name: t("buttons.up", { name }) });
      up.dataset["move"] = "up";
      up.addEventListener("click", () => commit(moveButton(entries2, entry.id, -1), { id: entry.id, act: "up" }));
      const down = action("", { variant: "ghost", size: "icon", icon: "down", name: t("buttons.down", { name }) });
      down.dataset["move"] = "down";
      down.addEventListener("click", () => commit(moveButton(entries2, entry.id, 1), { id: entry.id, act: "down" }));
      let dragging = false;
      grip.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        dragging = true;
        row2.classList.add("lt-dragging");
        try {
          grip.setPointerCapture(event.pointerId);
        } catch {
        }
      });
      grip.addEventListener("pointermove", (event) => {
        if (!dragging) return;
        const items = [...list.children];
        let index = items.length;
        for (const [at2, item] of items.entries()) {
          const box = item.getBoundingClientRect();
          if (event.clientY < box.top + box.height / 2) {
            index = at2;
            break;
          }
        }
        const current = entries2.findIndex((candidate2) => candidate2.id === entry.id);
        const target = index > current ? index - 1 : index;
        if (target !== current) commit(placeButton(entries2, entry.id, target));
      });
      const drop2 = () => {
        dragging = false;
        row2.classList.remove("lt-dragging");
      };
      grip.addEventListener("pointerup", drop2);
      grip.addEventListener("pointercancel", drop2);
      const moves = el$1("span", "lt-order-moves");
      moves.append(up, down);
      row2.append(grip, pin, label, moves);
      rows.set(entry.id, row2);
      list.appendChild(row2);
    }
    return [value, list];
  }
  function buildField(field, settings) {
    const tiles = field.type === "select" && !field.choices && (hasSchematic(field.key) || (field.options?.length ?? 0) <= MOST_TILES);
    const compound = field.type === "buttons" || field.type === "chord" || tiles;
    const row2 = el$1("div", "lt-row");
    row2.dataset["field"] = field.key;
    if (field.wide) row2.classList.add("lt-row-wide");
    const id = `lt-field-${field.key}`;
    const label = el$1("span", "lt-label");
    if (compound) {
      label.textContent = fieldLabel(field);
      label.id = `${id}-name`;
    } else {
      const name = el$1("label", "lt-label-text", fieldLabel(field));
      name.htmlFor = id;
      label.appendChild(name);
    }
    const reset = button$1("lt-reset", "");
    reset.replaceChildren(iconNode("undo", 14));
    reset.dataset["reset"] = field.key;
    reset.title = t("panel.resetField");
    reset.setAttribute("aria-label", `${t("panel.resetField")}: ${fieldLabel(field)}`);
    reset.hidden = true;
    label.appendChild(reset);
    row2.appendChild(label);
    if (field.type === "range") row2.append(...buildRange(field, settings));
    else if (field.type === "color") row2.append(...buildColor(field, settings));
    else if (field.type === "chord") row2.append(...buildChord(field, settings));
    else if (field.type === "buttons") row2.append(...buildButtons(field, settings));
    else if (field.type === "select") {
      const choice = buildChoice(field, settings);
      if (tiles) {
        row2.classList.add("lt-row-wide", "lt-row-tiles");
        choice.setAttribute("aria-labelledby", label.id);
      }
      row2.appendChild(choice);
    } else if (field.type === "checkbox") {
      const toggle = switchControl({
        checked: Boolean(settings[field.key]),
        key: field.key,
        onChange: () => changed(toggle)
      });
      row2.classList.add("lt-row-check");
      row2.appendChild(toggle);
    } else {
      const control2 = input({
        type: field.type === "number" ? "number" : "text",
        // Bytes are stored, megabytes are shown: nobody wants to type 33554432.
        value: shown(field, settings[field.key]),
        ...field.step !== void 0 ? { step: field.step } : {},
        ...field.min !== void 0 ? { min: field.min } : {},
        ...field.max !== void 0 ? { max: field.max } : {}
      });
      control2.dataset["key"] = field.key;
      row2.appendChild(control2);
    }
    const control = compound && !tiles ? null : row2.querySelector(`[data-key="${field.key}"]`);
    if (control) control.id = id;
    const hint = fieldHint(field);
    if (hint) {
      const note = el$1("span", "lt-hint", hint);
      note.id = `${id}-hint`;
      control?.setAttribute("aria-describedby", note.id);
      row2.appendChild(note);
    }
    return row2;
  }
  function readControl(field, control) {
    const role = control.getAttribute("role");
    if (role === "switch") return isSwitchOn(control);
    if (role === "radiogroup") return getTilesValue(control);
    if (control.classList.contains("lt-ui-combobox")) return getComboboxValue(control);
    const input2 = control;
    return field.type === "checkbox" ? input2.checked : input2.value;
  }
  function controlsOf(root) {
    const found = [];
    for (const field of FIELDS) {
      const control = root.querySelector(`[data-key="${field.key}"]`);
      if (control) found.push([field, control]);
    }
    return found;
  }
  function recordBaseline(root, baseline) {
    for (const [field, control] of controlsOf(root)) baseline.set(control, readControl(field, control));
  }
  function collect(root, baseline) {
    return formPatch(
      controlsOf(root).map(([field, input2]) => {
        const now = readControl(field, input2);
        return [field, now, baseline.get(input2) ?? now];
      })
    );
  }
  function closeNow(revert = true) {
    stopListening?.();
    stopListening = null;
    requestClose = null;
    recording = false;
    panel$1?.remove();
    panel$1 = null;
    if (!revert) return;
    applyPopupOpacity(getSettings().popupOpacity);
    applyLook(getSettings().uiTheme, getSettings().uiAccent);
    useLanguage(getSettings().language);
  }
  function openSettings(context, restore) {
    if (panel$1) {
      requestClose?.();
      return;
    }
    const backdrop = el$1("div", "lt-panel-backdrop");
    panel$1 = backdrop;
    const dialog = el$1("div", "lt-panel lt-settings");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-label", t("panel.aria"));
    const head = el$1("header", "lt-panel-head");
    const search = input({ type: "search", className: "lt-search" });
    search.placeholder = t("panel.search");
    search.setAttribute("aria-label", t("panel.search"));
    const x = action("", { variant: "ghost", size: "icon", icon: "close", name: t("panel.close"), act: "cancel" });
    head.append(el$1("strong", void 0, t("panel.title")), search, x);
    const tabs = el$1("nav", "lt-tabs");
    tabs.setAttribute("role", "tablist");
    const body2 = el$1("div", "lt-panel-body");
    const main = el$1("div", "lt-settings-main");
    main.append(tabs, body2);
    const foot = el$1("footer", "lt-panel-foot");
    const guard = el$1("span", "lt-guard", t("panel.unsaved"));
    guard.hidden = true;
    const discard = action(t("panel.discard"), { variant: "ghost", act: "discard" });
    discard.hidden = true;
    const keep = action(t("panel.keepEditing"), { act: "keep" });
    keep.hidden = true;
    const cancel = action(t("panel.cancel"), { variant: "ghost", act: "cancel" });
    const save = action(t("panel.save"), { variant: "default", act: "save" });
    foot.append(guard, el$1("span", "lt-spacer"), discard, keep, cancel, save);
    dialog.append(head, main, foot);
    backdrop.appendChild(dialog);
    let draft = restore?.draft ?? getSettings();
    let active2 = restore?.tab ?? "general";
    let importNote = "";
    const baseline = /* @__PURE__ */ new WeakMap();
    const current = () => ({ ...draft, ...collect(backdrop, baseline) });
    const isDirty = () => settingsDiffer(current(), getSettings());
    const preview = createPreview();
    const refreshPreview = (delay) => preview.schedule(current, delay);
    const setGuard = (on) => {
      guard.hidden = !on;
      discard.hidden = !on;
      keep.hidden = !on;
      cancel.hidden = on;
    };
    const markChanged = () => {
      const now = current();
      for (const reset of body2.querySelectorAll("[data-reset]")) {
        const key = reset.dataset["reset"];
        reset.hidden = now[key] === DEFAULTS[key];
      }
      for (const pane of body2.querySelectorAll("[data-pane]")) {
        const tabReset = pane.querySelector('[data-act="reset-tab"]');
        if (tabReset) tabReset.hidden = !pane.querySelector("[data-reset]:not([hidden])");
      }
    };
    const applyFilter = () => {
      const query = search.value.trim();
      let any = false;
      for (const pane of body2.querySelectorAll("[data-pane]")) {
        let matches = 0;
        for (const row2 of pane.querySelectorAll("[data-field]")) {
          const field = FIELDS.find((candidate2) => candidate2.key === row2.dataset["field"]);
          const hit = !query || field !== void 0 && fieldMatches(field, query);
          row2.hidden = !hit;
          if (hit) matches += 1;
        }
        for (const extra of pane.querySelectorAll(".lt-extra")) extra.hidden = Boolean(query);
        pane.hidden = query ? matches === 0 : pane.dataset["pane"] !== active2;
        if (!pane.hidden) any = true;
      }
      dialog.classList.toggle("lt-searching", Boolean(query));
      for (const tab2 of tabs.querySelectorAll("[data-tab]")) {
        tab2.setAttribute("aria-selected", String(!query && tab2.dataset["tab"] === active2));
      }
      const empty = body2.querySelector(".lt-empty");
      if (empty) {
        empty.hidden = any;
        empty.textContent = t("panel.noMatches", { query });
      }
    };
    const show = (tab2) => {
      active2 = tab2;
      search.value = "";
      applyFilter();
      body2.scrollTop = 0;
      refreshPreview(0);
      tabs.querySelector(`[data-tab="${tab2}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const fieldOf = (key) => FIELDS.find((field) => field.key === key);
    const GENERAL_OWN = /* @__PURE__ */ new Set(["enabled", "autoTranslate", "uiMode", "language", "popupOpacity", "uiTheme", "uiAccent"]);
    let syncSiteNow = () => {
    };
    const buildSiteNow = () => {
      const row2 = el$1("div", "lt-row lt-row-wide lt-extra lt-site-now");
      row2.appendChild(el$1("span", "lt-label", t("general.site", { host: hostOf() })));
      const hint = el$1("span", "lt-hint");
      const group = segmented({
        ariaLabel: t("general.site", { host: hostOf() }),
        value: context.site(),
        fullWidth: true,
        className: "lt-site-modes",
        options: ["off", "default", "auto"].map((mode) => ({ value: mode, label: t(`general.site.${mode}`) })),
        onChange: (value) => {
          const mode = value;
          context.setSite(mode);
          syncSiteNow();
          redrawSites();
        }
      });
      syncSiteNow = () => {
        const now = context.site();
        hint.textContent = now === "off" ? t("general.site.hint.off") : now === "auto" ? t("general.site.hint.auto") : current().autoTranslate ? t("general.site.hint.defaultAuto") : t("general.site.hint.default");
      };
      row2.append(group, hint);
      return row2;
    };
    const glyphTile = (name) => {
      const holder = el$1("span", "lt-tile-glyph");
      holder.appendChild(iconNode(name, 20));
      return holder;
    };
    const buildModes = (values) => {
      const field = fieldOf("uiMode");
      const row2 = el$1("div", "lt-row lt-row-wide lt-row-tiles lt-modes-row");
      row2.dataset["field"] = field.key;
      row2.appendChild(el$1("span", "lt-label", fieldLabel(field)));
      const group = optionTiles({
        ariaLabel: fieldLabel(field),
        value: values.uiMode,
        key: field.key,
        minWidth: 160,
        sampleHeight: 28,
        className: "lt-modes",
        options: [
          ["simple", "translate"],
          ["pro", "layers"]
        ].map(([mode, name]) => ({
          value: mode,
          label: t(`general.${mode}.title`),
          hint: t(`general.${mode}.desc`),
          preview: () => glyphTile(name)
        })),
        onChange: () => changed(group)
      });
      row2.appendChild(group);
      return row2;
    };
    const TINTS = { zinc: null, ...ACCENTS };
    const THEMES = {
      auto: ["#ffffff", "#09090b"],
      light: ["#ffffff", "#f4f4f5"],
      dark: ["#27272a", "#09090b"],
      ...Object.fromEntries(PALETTES.map((palette) => [palette.id, [palette.surface, palette.accent]]))
    };
    const buildLook = (values) => {
      const card2 = el$1("div", "lt-card lt-look");
      const live2 = { theme: values.uiTheme, accent: values.uiAccent };
      const show2 = () => applyLook(live2.theme, live2.accent);
      const row2 = (field, value, preview2, pick) => {
        const holder = el$1("div", "lt-row lt-row-wide lt-row-tiles");
        holder.dataset["field"] = field.key;
        holder.appendChild(el$1("span", "lt-label", fieldLabel(field)));
        const group = optionTiles({
          ariaLabel: fieldLabel(field),
          value,
          key: field.key,
          minWidth: 72,
          sampleHeight: 24,
          options: (field.options ?? []).map((option) => ({
            value: option,
            label: t(`set.${field.key}.opt.${option}`),
            preview: () => preview2(option)
          })),
          onChange: (option) => {
            pick(option);
            changed(group);
          }
        });
        holder.appendChild(group);
        return holder;
      };
      card2.append(
        row2(
          fieldOf("uiTheme"),
          values.uiTheme,
          (option) => {
            const [a, b] = THEMES[option] ?? ["#ffffff", "#09090b"];
            return splitSwatch(a, b);
          },
          (option) => {
            live2.theme = option;
            show2();
          }
        ),
        row2(
          fieldOf("uiAccent"),
          values.uiAccent,
          (option) => {
            const dot = colorDot(TINTS[option] ?? null);
            if (!TINTS[option]) dot.classList.add("lt-tint-neutral");
            return dot;
          },
          (option) => {
            live2.accent = option;
            show2();
          }
        )
      );
      show2();
      return card2;
    };
    const QUICK = [
      ["translateAll", "images"],
      ["undoAll", "undo"],
      ["clearCache", "trash"],
      ["diagnostics", "pulse"]
    ];
    const buildQuick = () => {
      const commands2 = panelCommands();
      const found = QUICK.flatMap(([id, glyph]) => {
        const command = commands2.find((candidate2) => candidate2.id === id);
        return command ? [[command, glyph]] : [];
      });
      if (!found.length) return null;
      const section = el$1("div", "lt-extra");
      section.appendChild(el$1("div", "lt-group", t("general.quick")));
      const grid = el$1("div", "lt-quick");
      for (const [command, glyph] of found) {
        const quick = action(command.label, { icon: glyph, className: "lt-quick-btn" });
        quick.dataset["command"] = command.id;
        if (command.id === "clearCache") {
          const size = el$1("span", "lt-quick-meta");
          const measure = () => {
            const memory = cacheStats();
            void storedStats().then(({ bytes: bytes2 }) => {
              size.textContent = t("general.cacheSize", { size: ((memory.bytes + bytes2) / 1048576).toFixed(1) });
            });
          };
          measure();
          quick.appendChild(size);
          quick.addEventListener("click", () => {
            command.run();
            window.setTimeout(measure, 300);
          });
        } else {
          quick.addEventListener("click", () => {
            closeNow();
            command.run();
          });
        }
        grid.appendChild(quick);
      }
      section.append(grid, el$1("div", "lt-note", t("panel.actionsNote")));
      return section;
    };
    const buildInterface = (values) => {
      const grid = el$1("div", "lt-grid");
      grid.append(buildField(fieldOf("language"), values), buildField(fieldOf("popupOpacity"), values));
      return [buildModes(values), grid, buildLook(values)];
    };
    const buildGeneral = (values, fields, pro) => {
      const parts = [];
      const status = el$1("div", "lt-card lt-status");
      status.append(buildField(fieldOf("enabled"), values), buildSiteNow(), buildField(fieldOf("autoTranslate"), values));
      parts.push(status);
      if (!pro) parts.push(...buildInterface(values));
      const rest2 = fields.filter((field) => !GENERAL_OWN.has(field.key));
      if (rest2.length) {
        parts.push(el$1("div", "lt-group lt-extra", t("general.essentials")));
        const more = el$1("div", "lt-grid");
        for (const field of rest2) more.appendChild(buildField(field, values));
        parts.push(more);
      }
      const quick = buildQuick();
      if (quick) parts.push(quick);
      syncSiteNow();
      return parts;
    };
    const buildSites = () => {
      const section = el$1("div", "lt-extra lt-sites");
      const here = hostOf();
      const row2 = el$1("label", "lt-row lt-row-wide");
      row2.appendChild(el$1("span", "lt-label", t("sites.current", { host: here })));
      const select$1 = select({
        value: context.site(),
        className: "lt-site-mode",
        options: ["default", "off", "auto"].map((mode) => ({ value: mode, label: t(`sites.${mode}`) }))
      });
      select$1.addEventListener("change", () => {
        context.setSite(select$1.value);
        redrawSites();
      });
      row2.appendChild(select$1);
      section.appendChild(row2);
      section.appendChild(el$1("div", "lt-group", t("sites.others")));
      const others = Object.entries(siteRules()).filter(([host2]) => host2 !== here);
      if (!others.length) section.appendChild(el$1("div", "lt-note", t("sites.none")));
      const list = el$1("ul", "lt-site-list");
      for (const [host2, mode] of others.sort(([a], [b]) => a.localeCompare(b))) {
        const item = el$1("li", "lt-site");
        const remove = action("", { variant: "ghost", size: "icon", icon: "close", name: t("sites.remove", { host: host2 }) });
        remove.addEventListener("click", () => {
          setSiteMode("default", host2);
          redrawSites();
        });
        item.append(el$1("span", "lt-site-host", host2), el$1("span", "lt-site-rule", t(`sites.${mode}`)), remove);
        list.appendChild(item);
      }
      section.append(list, el$1("div", "lt-note", t("sites.note")));
      return section;
    };
    const redrawSites = () => {
      body2.querySelector(".lt-sites")?.replaceWith(buildSites());
    };
    const link = (href, text2) => {
      const anchor = el$1("a", "lt-link", text2);
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      return anchor;
    };
    const buildAbout = () => {
      const section = el$1("div", "lt-extra lt-about");
      section.appendChild(el$1("div", "lt-version", t("about.version", { version: VERSION })));
      section.appendChild(el$1("div", "lt-group", t("about.links")));
      const links = el$1("div", "lt-actions");
      links.append(
        link(REPO, t("about.repo")),
        link(`${REPO}/issues`, t("about.issues")),
        link(`${REPO}/blob/main/docs/lens-capabilities.md`, t("about.docs"))
      );
      section.appendChild(links);
      section.appendChild(el$1("div", "lt-group", t("about.host")));
      section.appendChild(el$1("pre", "lt-report lt-facts", hostFacts().join("\n")));
      section.appendChild(el$1("div", "lt-group", t("about.tools")));
      const tools = el$1("div", "lt-actions");
      for (const command of panelCommands()) {
        if (command.id !== "diagnostics" && command.id !== "clearCache") continue;
        const tool = action(command.label);
        tool.dataset["command"] = command.id;
        tool.addEventListener("click", () => {
          if (command.id === "diagnostics") closeNow();
          command.run();
        });
        tools.appendChild(tool);
      }
      section.appendChild(tools);
      section.appendChild(el$1("div", "lt-group", t("about.backup")));
      const backup = el$1("div", "lt-actions");
      const file = el$1("input", "lt-import-file");
      file.type = "file";
      file.accept = "application/json,.json";
      file.hidden = true;
      file.addEventListener("change", () => {
        const chosen = file.files?.[0];
        if (!chosen) return;
        void chosen.text().then((text2) => {
          let report = null;
          try {
            report = importSettings(JSON.parse(text2));
          } catch {
            report = null;
          }
          const now = current();
          if (!report || !report.applied.length) importNote = t("about.importInvalid");
          else {
            importNote = t("about.importDone", { count: report.applied.length });
            const left = [...report.unknown, ...report.invalid];
            if (left.length) importNote += ` ${t("about.importIgnored", { keys: left.join(", ") })}`;
          }
          fill(report?.applied.length ? { ...now, ...report.patch } : now);
        });
      });
      const importer = action(t("about.import"), { act: "import" });
      importer.addEventListener("click", () => file.click());
      backup.append(
        action(t("about.export"), { act: "export" }),
        importer,
        file,
        action(t("panel.resetAll"), { variant: "ghost", act: "reset" })
      );
      section.appendChild(backup);
      if (importNote) section.appendChild(el$1("div", "lt-note lt-import-note", importNote));
      section.appendChild(el$1("div", "lt-note", t("about.locale")));
      return section;
    };
    function fill(values) {
      draft = values;
      const pro = values.uiMode === "pro";
      const scroll = body2.scrollTop;
      dialog.classList.toggle("lt-pro", pro);
      search.hidden = !pro;
      if (!pro) search.value = "";
      const shownTabs = pro ? [...TABS] : ["general", "about"];
      if (!shownTabs.includes(active2)) active2 = "general";
      tabs.textContent = "";
      body2.textContent = "";
      for (const tab2 of shownTabs) {
        const tabButton = button$1("lt-tab", t(`tab.${tab2}`));
        tabButton.dataset["tab"] = tab2;
        tabButton.setAttribute("role", "tab");
        tabs.appendChild(tabButton);
        const pane = el$1("section", "lt-pane");
        pane.dataset["pane"] = tab2;
        const fields = FIELDS.filter((field) => pro ? field.tab === tab2 : tab2 === "general" && field.essential);
        const paneHead = el$1("div", "lt-pane-head");
        paneHead.appendChild(el$1("h3", void 0, t(`tab.${tab2}`)));
        if (fields.length) {
          const tabReset = action(t("panel.resetTab"), { variant: "ghost", size: "sm", act: "reset-tab" });
          tabReset.hidden = true;
          paneHead.appendChild(tabReset);
        }
        pane.appendChild(paneHead);
        if (pro && tab2 === "appearance") pane.appendChild(preview.element);
        if (tab2 === "general") pane.append(...buildGeneral(values, fields, pro));
        else if (tab2 === "interface") pane.append(...buildInterface(values));
        else if (fields.length) {
          const grid = el$1("div", "lt-grid");
          for (const field of fields) grid.appendChild(buildField(field, values));
          if (tab2 === "behaviour") grid.prepend(sizeExamples(grid));
          pane.appendChild(grid);
        }
        if (tab2 === "sites") pane.appendChild(buildSites());
        if (tab2 === "about") pane.appendChild(buildAbout());
        body2.appendChild(pane);
      }
      const empty = el$1("div", "lt-note lt-empty");
      empty.hidden = true;
      body2.appendChild(empty);
      recordBaseline(body2, baseline);
      applyFilter();
      markChanged();
      body2.scrollTop = scroll;
      refreshPreview(0);
    }
    fill(draft);
    const download2 = () => {
      const blob = new Blob([exportSettings(current(), VERSION)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = el$1("a");
      anchor.href = url;
      anchor.download = "lens-translate-settings.json";
      backdrop.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1e4);
    };
    requestClose = () => {
      if (guard.hidden && isDirty()) setGuard(true);
      else closeNow();
    };
    backdrop.addEventListener("input", (event) => {
      setGuard(false);
      markChanged();
      const target = event.target;
      if (target === search) applyFilter();
      refreshPreview();
    });
    backdrop.addEventListener("change", (event) => {
      markChanged();
      const key = event.target.dataset["key"];
      if (key === "uiMode") fill(current());
      if (key === "language") useLanguage(current().language);
      if (key === "autoTranslate") syncSiteNow();
      refreshPreview();
    });
    backdrop.addEventListener("click", (event) => {
      const target = event.target;
      if (target === backdrop) return requestClose?.();
      const reset = target.closest("[data-reset]");
      if (reset) {
        event.preventDefault();
        const key = reset.dataset["reset"];
        fill({ ...current(), [key]: DEFAULTS[key] });
        return void 0;
      }
      const tab2 = target.closest("[data-tab]")?.dataset["tab"];
      if (tab2) return show(tab2);
      const actor = target.closest("[data-act]");
      const action2 = actor?.dataset["act"];
      if (action2 === "cancel") return requestClose?.();
      if (action2 === "discard") return closeNow();
      if (action2 === "keep") return setGuard(false);
      if (action2 === "export") return download2();
      if (action2 === "save") {
        const saved = saveSettings(current());
        closeNow();
        context.onSaved(saved);
      } else if (action2 === "reset-tab") {
        const pane = actor?.closest("[data-pane]");
        const next = { ...current() };
        for (const row2 of pane?.querySelectorAll("[data-field]") ?? []) {
          const key = row2.dataset["field"];
          next[key] = DEFAULTS[key];
        }
        fill(next);
      } else if (action2 === "reset") {
        fill({ ...DEFAULTS, uiMode: current().uiMode });
      }
      return void 0;
    });
    for (const type of ["keydown", "keyup", "keypress"]) {
      backdrop.addEventListener(type, (event) => {
        if (event.key !== "Escape") event.stopPropagation();
      });
    }
    const onKey = (event) => {
      if (event.key !== "Escape" || recording || event.defaultPrevented) return;
      event.stopPropagation();
      event.preventDefault();
      if (!guard.hidden) setGuard(false);
      else requestClose?.();
    };
    document.addEventListener("keydown", onKey, true);
    const unsubscribe = onLocaleChange(() => {
      if (panel$1 !== backdrop) return;
      const state = { draft: current(), tab: active2 };
      closeNow(false);
      openSettings(context, state);
    });
    stopListening = () => {
      document.removeEventListener("keydown", onKey, true);
      unsubscribe();
      preview.dispose();
    };
    uiRoot().appendChild(backdrop);
    if (!isCompact()) body2.querySelector("input:not([type=hidden]), button")?.focus();
  }
  let close = null;
  function closeEditor() {
    close?.();
  }
  const el = (tag, className, text2) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text2 !== void 0) node.textContent = text2;
    return node;
  };
  const button = (label, variant, size, glyph) => uiButton(label, { variant, size, ...glyph ? { icon: glyph } : {} });
  const REDRAW_MS = 160;
  const DRAG_PX = 5;
  function openEditor(options) {
    closeEditor();
    const { blocks } = options;
    let edits = { ...cleanEdits(options.edits, blocks.length) ?? {} };
    let picked = -1;
    const backdrop = el("div", "lt-panel-backdrop lt-editor-backdrop");
    const panel2 = el("div", "lt-panel lt-editor");
    panel2.setAttribute("role", "dialog");
    panel2.setAttribute("aria-label", t("editor.title"));
    const head = el("header", "lt-panel-head");
    head.appendChild(el("strong", void 0, t("editor.title")));
    const x = uiButton("", { variant: "ghost", size: "icon", icon: "close", name: t("editor.cancel") });
    head.appendChild(x);
    const body2 = el("div", "lt-editor-body");
    const stage = el("div", "lt-editor-stage");
    const frame2 = el("div", "lt-editor-frame");
    const picture = el("img", "lt-editor-img");
    picture.alt = "";
    picture.draggable = false;
    frame2.appendChild(picture);
    stage.appendChild(frame2);
    const boxes = blocks.map((block2, index) => {
      if (!block2.geometry) return null;
      const box = el("button", "lt-editor-box");
      box.type = "button";
      box.setAttribute("aria-label", t("editor.paragraph", { n: index + 1 }));
      box.dataset["index"] = String(index);
      frame2.appendChild(box);
      return box;
    });
    const placeBox = (index) => {
      const box = boxes[index];
      const geometry = blocks[index]?.geometry;
      if (!box || !geometry) return;
      const edit = edits[index];
      const scale = edit?.scale ?? 1;
      const w = geometry.w * scale;
      const h = geometry.h * scale;
      box.style.left = `${(geometry.cx + (edit?.dx ?? 0) - w / 2) * 100}%`;
      box.style.top = `${(geometry.cy + (edit?.dy ?? 0) - h / 2) * 100}%`;
      box.style.width = `${w * 100}%`;
      box.style.height = `${h * 100}%`;
      box.style.transform = geometry.angle ? `rotate(${geometry.angle}deg)` : "";
      box.classList.toggle("lt-picked", index === picked);
      box.classList.toggle("lt-edited", edit !== void 0);
      box.classList.toggle("lt-off", Boolean(edit?.hidden || edit?.original));
    };
    const placeAll = () => boxes.forEach((_, index) => placeBox(index));
    const side = el("div", "lt-editor-side");
    const hint = el("p", "lt-hint lt-editor-hint", t("editor.hint"));
    const fields = el("div", "lt-editor-fields");
    const textLabel = el("label", "lt-editor-field");
    textLabel.appendChild(el("span", "lt-label", t("editor.text")));
    const text2 = textarea({ className: "lt-editor-text" });
    text2.rows = 3;
    text2.spellcheck = true;
    textLabel.appendChild(text2);
    const sizeRow = el("label", "lt-editor-field");
    const sizeHead = el("span", "lt-label", t("editor.size"));
    const sizeValue = el("span", "lt-editor-value");
    sizeHead.appendChild(sizeValue);
    const sizeHolder = slider({
      min: Math.round(SCALE_MIN * 100),
      max: Math.round(SCALE_MAX * 100),
      step: 5,
      value: 100,
      className: "lt-editor-range"
    });
    const size = sizeHolder.querySelector("input");
    sizeRow.append(sizeHead, sizeHolder);
    const colourRow = el("div", "lt-editor-colours");
    const colour = (key, label) => {
      const wrap = el("div", "lt-editor-colour");
      const name = el("span", "lt-label", t(label));
      const input2 = colorPicker({
        value: "#000000",
        ariaLabel: t(label),
        swatches: ["#ffffff", "#000000", "#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6"],
        className: "lt-editor-swatch",
        onInput: (hex) => change({ [key]: hex })
      });
      const auto = button(t("editor.auto"), "ghost", "sm");
      wrap.append(name, input2, auto);
      colourRow.appendChild(wrap);
      auto.addEventListener("click", () => change({ [key]: void 0 }));
      return { input: input2, auto };
    };
    const fill = colour("color", "editor.color");
    const outline = colour("outline", "editor.outline");
    const toggles = el("div", "lt-editor-toggles");
    const hide = button(t("editor.hide"), "ghost", "sm");
    const original = button(t("editor.original"), "ghost", "sm");
    const resetOne = button(t("editor.reset"), "ghost", "sm", "undo");
    toggles.append(hide, original, resetOne);
    fields.append(textLabel, sizeRow, colourRow, toggles);
    side.append(hint, fields);
    body2.append(stage, side);
    const foot = el("footer", "lt-panel-foot lt-editor-foot");
    const resetAll = button(t("editor.resetAll"), "ghost", "default");
    const copy = button(t("editor.copy"), "ghost", "default", "copy");
    const save = button(t("editor.save"), "ghost", "default", "download");
    const cancel = button(t("editor.cancel"), "ghost", "default");
    const apply = button(t("editor.apply"), "default", "default");
    foot.append(resetAll, copy, save, el("span", "lt-spacer"), cancel, apply);
    panel2.append(head, body2, foot);
    backdrop.appendChild(panel2);
    const showPicked = () => {
      const block2 = blocks[picked];
      fields.hidden = !block2;
      hint.hidden = Boolean(block2);
      if (!block2) return;
      const edit = edits[picked];
      const style = block2.lines[0];
      if (document.activeElement !== text2 && uiRoot().activeElement !== text2) {
        text2.value = edit?.text ?? block2.translation;
      }
      const percent = Math.round((edit?.scale ?? 1) * 100);
      setSliderValue(sizeHolder, percent);
      sizeValue.textContent = `${percent}%`;
      setColorPickerValue(fill.input, edit?.color ?? (style ? argbToHex(style.textColor) : "#000000"));
      setColorPickerValue(outline.input, edit?.outline ?? (style ? argbToHex(style.bgColor) : "#ffffff"));
      fill.auto.disabled = !edit?.color;
      outline.auto.disabled = !edit?.outline;
      hide.setAttribute("aria-pressed", String(Boolean(edit?.hidden)));
      original.setAttribute("aria-pressed", String(Boolean(edit?.original)));
      resetOne.disabled = !edit;
      const off2 = Boolean(edit?.original);
      for (const control of [text2, size, fill.input, outline.input, hide]) control.disabled = off2;
    };
    const pick = (index) => {
      picked = index;
      placeAll();
      showPicked();
    };
    let shownUrl = "";
    let drawn = 0;
    let timer = 0;
    let latest = null;
    const redraw = () => {
      window.clearTimeout(timer);
      timer = 0;
      const ticket = ++drawn;
      frame2.classList.add("lt-busy");
      const snapshot = cleanEdits(edits, blocks.length);
      const job = options.render(snapshot);
      latest = job;
      job.then(
        (blob) => {
          if (ticket !== drawn || !close) return;
          if (shownUrl) URL.revokeObjectURL(shownUrl);
          shownUrl = URL.createObjectURL(blob);
          picture.src = shownUrl;
          frame2.classList.remove("lt-busy");
        },
        () => {
          if (ticket === drawn) frame2.classList.remove("lt-busy");
        }
      );
      return job;
    };
    const redrawSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void redraw(), REDRAW_MS);
    };
    const current = () => timer || !latest ? redraw() : latest;
    const change = (patch, now = false) => {
      if (picked < 0) return;
      const merged = { ...edits[picked], ...patch };
      for (const key of Object.keys(patch)) {
        if (patch[key] === void 0) delete merged[key];
      }
      const clean = cleanEdit(merged);
      if (clean) edits[picked] = clean;
      else delete edits[picked];
      placeBox(picked);
      showPicked();
      if (now) void redraw();
      else redrawSoon();
    };
    text2.addEventListener("input", () => {
      const block2 = blocks[picked];
      if (!block2) return;
      change({ text: text2.value === block2.translation ? void 0 : text2.value });
    });
    size.addEventListener("input", () => change({ scale: Number(size.value) / 100 }));
    hide.addEventListener("click", () => change({ hidden: !edits[picked]?.hidden || void 0 }, true));
    original.addEventListener("click", () => {
      const was = edits[picked]?.original;
      if (was) {
        delete edits[picked];
        change({}, true);
      } else change({ original: true }, true);
    });
    resetOne.addEventListener("click", () => {
      if (picked < 0) return;
      delete edits[picked];
      text2.blur();
      change({}, true);
    });
    resetAll.addEventListener("click", () => {
      edits = {};
      text2.blur();
      placeAll();
      showPicked();
      void redraw();
    });
    let press = null;
    frame2.addEventListener("pointerdown", (event) => {
      const box = event.target.closest(".lt-editor-box");
      if (!box) {
        if (event.target === picture) pick(-1);
        return;
      }
      const index = Number(box.dataset["index"]);
      event.preventDefault();
      box.setPointerCapture?.(event.pointerId);
      press = {
        index,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        dx: edits[index]?.dx ?? 0,
        dy: edits[index]?.dy ?? 0,
        moved: false
      };
      if (picked !== index) pick(index);
    });
    frame2.addEventListener("pointermove", (event) => {
      if (!press || event.pointerId !== press.id) return;
      const moveX = event.clientX - press.x;
      const moveY = event.clientY - press.y;
      if (!press.moved && Math.hypot(moveX, moveY) < DRAG_PX) return;
      press.moved = true;
      const rect2 = frame2.getBoundingClientRect();
      if (!rect2.width || !rect2.height) return;
      const merged = { ...edits[press.index], dx: press.dx + moveX / rect2.width, dy: press.dy + moveY / rect2.height };
      const clean = cleanEdit(merged);
      if (clean) edits[press.index] = clean;
      else delete edits[press.index];
      placeBox(press.index);
    });
    const release2 = (event) => {
      if (!press || event.pointerId !== press.id) return;
      const moved = press.moved;
      press = null;
      if (moved) {
        showPicked();
        void redraw();
      }
    };
    frame2.addEventListener("pointerup", release2);
    frame2.addEventListener("pointercancel", release2);
    frame2.addEventListener("keydown", (event) => {
      if (picked < 0 || !event.key.startsWith("Arrow")) return;
      event.preventDefault();
      const step = event.shiftKey ? 0.02 : 4e-3;
      const edit = edits[picked];
      const dx = (edit?.dx ?? 0) + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0);
      const dy = (edit?.dy ?? 0) + (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0);
      change({ dx, dy });
    });
    frame2.addEventListener("focusin", (event) => {
      const box = event.target.closest(".lt-editor-box");
      if (box && Number(box.dataset["index"]) !== picked) pick(Number(box.dataset["index"]));
    });
    copy.addEventListener("click", () => options.copy(current()));
    save.addEventListener("click", () => void current().then((blob) => options.save(blob)));
    apply.addEventListener("click", () => {
      options.apply(cleanEdits(edits, blocks.length));
      finish();
    });
    cancel.addEventListener("click", () => finish());
    x.addEventListener("click", () => finish());
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) finish();
    });
    const escape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.stopPropagation();
      event.preventDefault();
      finish();
    };
    document.addEventListener("keydown", escape, true);
    for (const type of ["keydown", "keyup", "keypress"]) {
      panel2.addEventListener(type, (event) => {
        if (event.key !== "Escape") event.stopPropagation();
      });
    }
    function finish() {
      if (!close) return;
      close = null;
      window.clearTimeout(timer);
      document.removeEventListener("keydown", escape, true);
      backdrop.remove();
      if (shownUrl) URL.revokeObjectURL(shownUrl);
      options.closed();
    }
    close = finish;
    uiRoot().appendChild(backdrop);
    placeAll();
    showPicked();
    void redraw();
  }
  let panel = null;
  let body = null;
  let onSettings = null;
  function onReportSettings(open2) {
    onSettings = open2;
  }
  function closeReport() {
    panel?.remove();
    panel = null;
    body = null;
  }
  function openReport(text2) {
    if (body) {
      body.textContent = text2;
      return;
    }
    const backdrop = document.createElement("div");
    backdrop.className = "lt-panel-backdrop";
    const dialog = document.createElement("div");
    dialog.className = "lt-panel lt-panel-report";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-label", t("report.aria"));
    const head = document.createElement("header");
    head.className = "lt-panel-head";
    const title = document.createElement("strong");
    title.textContent = t("report.title");
    const acting = (node, act) => {
      node.dataset["act"] = act;
      return node;
    };
    head.append(title, acting(uiButton("", { variant: "ghost", size: "icon", icon: "close", name: t("report.close") }), "close"));
    const pre = document.createElement("pre");
    pre.className = "lt-report";
    const foot = document.createElement("footer");
    foot.className = "lt-panel-foot";
    const spacer = document.createElement("span");
    spacer.className = "lt-spacer";
    foot.append(
      acting(uiButton(t("report.settings"), { variant: "ghost" }), "settings"),
      spacer,
      acting(uiButton(t("report.copy"), { variant: "ghost", icon: "copy" }), "copy"),
      acting(uiButton(t("report.close"), { variant: "default" }), "close")
    );
    dialog.append(head, pre, foot);
    backdrop.appendChild(dialog);
    panel = backdrop;
    body = pre;
    body.textContent = text2;
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) return closeReport();
      const target = event.target.closest("[data-act]");
      if (!target) return void 0;
      const action2 = target.dataset["act"];
      if (action2 === "close") return closeReport();
      if (action2 === "settings") {
        closeReport();
        onSettings?.();
        return void 0;
      }
      if (action2 === "copy" && body) {
        const report = body.textContent ?? "";
        void navigator.clipboard?.writeText(report).then(
          () => {
            relabel(target, t("report.copied"));
            window.setTimeout(() => relabel(target, t("report.copy")), 1500);
          },
          () => {
            const range = document.createRange();
            range.selectNodeContents(body);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            relabel(target, t("report.selected"));
          }
        );
      }
      return void 0;
    });
    uiRoot().appendChild(backdrop);
  }
  const MOST = 4;
  function line(className, text2) {
    const element = document.createElement("div");
    element.className = className;
    element.textContent = text2;
    return element;
  }
  function copyButton(label, text2, actions, shown2, primary = false) {
    const button2 = uiButton(label, { icon: "copy", variant: primary ? "default" : "outline" });
    const reset = (words) => relabel(button2, words);
    let timer = 0;
    button2.addEventListener("click", () => {
      void actions.copy(text2).then((done) => {
        window.clearTimeout(timer);
        if (done) {
          reset(t("qr.copied"));
          timer = window.setTimeout(() => reset(label), 1500);
          return;
        }
        reset(t("qr.copyFailed"));
        const range = document.createRange();
        range.selectNodeContents(shown2);
        const selection = shown2.ownerDocument.defaultView?.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      });
    });
    return button2;
  }
  function card(reading, raw, actions) {
    const box = document.createElement("div");
    box.className = "lt-code";
    const buttons = document.createElement("div");
    buttons.className = "lt-code-actions";
    if (reading.kind === "link") {
      box.appendChild(line("lt-code-host", reading.host));
      const full = line("lt-code-text", reading.href);
      box.appendChild(full);
      for (const warning of reading.warnings) box.appendChild(line("lt-code-warn", t(`qr.warn.${warning}`)));
      const open2 = uiLink(t("qr.open"), reading.href, { icon: "external" });
      open2.addEventListener("click", () => actions.close());
      buttons.append(open2, copyButton(t("qr.copy"), reading.href, actions, full));
    } else if (reading.kind === "wifi") {
      const name = line("lt-code-host", t("qr.wifi", { name: reading.ssid }));
      box.appendChild(name);
      if (reading.password) {
        const secret = line("lt-code-text", t("qr.password", { password: reading.password }));
        box.appendChild(secret);
        buttons.appendChild(copyButton(t("qr.copyPassword"), reading.password, actions, secret, true));
      }
      buttons.appendChild(copyButton(t("qr.copyName"), reading.ssid, actions, name));
    } else {
      const text2 = line("lt-code-text lt-code-long", raw);
      box.appendChild(text2);
      if (reading.scheme) box.appendChild(line("lt-code-warn", t("qr.notOpened", { scheme: reading.scheme })));
      buttons.appendChild(copyButton(t("qr.copy"), raw, actions, text2, true));
    }
    box.appendChild(buttons);
    return box;
  }
  function fillCodes(box, found, actions) {
    box.textContent = "";
    const list = document.createElement("div");
    list.className = "lt-codes-list";
    for (const code2 of found.slice(0, MOST)) list.appendChild(card(readCode(code2.text), code2.text, actions));
    const close2 = uiButton("", { variant: "ghost", size: "icon", icon: "close", name: t("toast.dismiss"), className: "lt-codes-close" });
    close2.addEventListener("click", () => actions.close());
    box.append(list, close2);
  }
  let active = null;
  function closeTool() {
    active?.close();
    active = null;
  }
  function repositionTool() {
    active?.reposition();
  }
  function openFrame(options, kind, onLayout) {
    closeTool();
    const first = options.rect();
    if (!first) return null;
    const root = uiRoot();
    const layer = document.createElement("div");
    layer.className = `lt-tool lt-tool-${kind}`;
    const bar = document.createElement("div");
    bar.className = "lt-bar";
    bar.setAttribute("role", "toolbar");
    let current = first;
    const place2 = (rect2) => {
      current = rect2;
      layer.style.left = `${rect2.left}px`;
      layer.style.top = `${rect2.top}px`;
      layer.style.width = `${rect2.width}px`;
      layer.style.height = `${rect2.height}px`;
    };
    place2(first);
    const escape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.stopPropagation();
      event.preventDefault();
      closeTool();
    };
    document.addEventListener("keydown", escape, true);
    for (const type of ["keydown", "keyup", "keypress"]) {
      bar.addEventListener(type, (event) => {
        if (event.key !== "Escape") event.stopPropagation();
      });
    }
    root.append(layer, bar);
    root.host.setAttribute("data-tool", kind);
    active = {
      close: () => {
        document.removeEventListener("keydown", escape, true);
        root.host.removeAttribute("data-tool");
        layer.remove();
        bar.remove();
      },
      reposition: () => {
        refresh2();
      }
    };
    const mine = active;
    const refresh2 = () => {
      if (active !== mine) return false;
      const rect2 = options.rect();
      if (!rect2) {
        closeTool();
        return false;
      }
      place2(rect2);
      onLayout();
      return true;
    };
    let typed = "";
    const setBar = (content) => {
      bar.textContent = "";
      const text2 = document.createElement("div");
      text2.className = "lt-bar-text";
      if (content.busy) text2.replaceChildren(iconNode("loader", 16));
      text2.append(content.text);
      bar.appendChild(text2);
      let input$1 = null;
      if (content.input) {
        input$1 = input({ type: "text" });
        input$1.placeholder = content.input.placeholder;
        input$1.setAttribute("aria-label", content.input.placeholder);
        input$1.value = typed;
        const field = input$1;
        field.addEventListener("input", () => {
          typed = field.value;
        });
        bar.appendChild(input$1);
      }
      const row2 = document.createElement("div");
      row2.className = "lt-bar-buttons";
      for (const button2 of content.buttons ?? []) {
        const element = uiButton(button2.label, { variant: button2.primary ? "default" : "outline", ...button2.icon ? { icon: button2.icon } : {} });
        element.disabled = button2.disabled === true;
        element.addEventListener("click", () => button2.run());
        row2.appendChild(element);
      }
      const close2 = uiButton("", { variant: "ghost", size: "icon", icon: "close", name: t("tool.close") });
      close2.addEventListener("click", closeTool);
      row2.appendChild(close2);
      bar.appendChild(row2);
      return input$1;
    };
    return { layer, size: () => current, refresh: refresh2, setBar };
  }
  function openRegionTool(options) {
    let box = null;
    const selection = document.createElement("div");
    selection.className = "lt-sel";
    selection.hidden = true;
    const draw2 = () => {
      if (!frame2 || !box) return;
      const rect2 = boxToRect(box, frame2.size());
      selection.style.left = `${rect2.left}px`;
      selection.style.top = `${rect2.top}px`;
      selection.style.width = `${rect2.width}px`;
      selection.style.height = `${rect2.height}px`;
    };
    const frame2 = openFrame(options, "region", draw2);
    if (!frame2) return false;
    frame2.layer.appendChild(selection);
    const idle = () => {
      frame2.setBar({ text: t("tool.regionIdle") });
    };
    const chosen = () => {
      const chosenBox = box;
      if (!chosenBox) return;
      const input2 = frame2.setBar({
        text: t("tool.regionChosen"),
        input: { placeholder: t("tool.regionQuestion") },
        buttons: [
          {
            label: t("tool.search"),
            icon: "search",
            primary: true,
            run: () => send("visual")
          },
          { label: t("tool.askAi"), icon: "sparkles", run: () => send("ai") },
          ...options.onScan ? [
            {
              label: t("tool.scanQr"),
              icon: "qr",
              run: () => {
                closeTool();
                options.onScan?.(chosenBox);
              }
            }
          ] : []
        ]
      });
      const send = (mode) => {
        const text2 = input2?.value.trim() ?? "";
        closeTool();
        options.onSearch(chosenBox, mode, text2);
      };
      input2?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.isComposing) send("visual");
      });
    };
    idle();
    let start2 = null;
    let before = null;
    const pictureOnScreen = () => frame2.size();
    frame2.layer.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (!frame2.refresh()) return;
      event.preventDefault();
      start2 = { x: event.clientX, y: event.clientY };
      before = box;
      try {
        frame2.layer.setPointerCapture(event.pointerId);
      } catch {
      }
    });
    frame2.layer.addEventListener("pointermove", (event) => {
      if (!start2) return;
      const dragged = dragToBox(start2, { x: event.clientX, y: event.clientY }, pictureOnScreen());
      if (!dragged) return;
      box = dragged;
      selection.hidden = false;
      draw2();
    });
    const finish = (event) => {
      if (!start2) return;
      const released = boxAfterRelease(start2, { x: event.clientX, y: event.clientY }, pictureOnScreen(), before);
      start2 = null;
      box = released.box;
      if (!box) return;
      selection.hidden = false;
      draw2();
      if (released.changed) chosen();
    };
    frame2.layer.addEventListener("pointerup", finish);
    frame2.layer.addEventListener("pointercancel", () => {
      if (!start2) return;
      start2 = null;
      box = before;
      selection.hidden = !box;
      draw2();
    });
    return true;
  }
  function openObjectsTool(options) {
    const dots = [];
    const layout = () => {
      if (!frame2) return;
      const size = frame2.size();
      for (const { object, dot, outline } of dots) {
        if (!object.geometry) continue;
        const centre = centreOf(object.geometry, size);
        dot.style.left = `${centre.x}px`;
        dot.style.top = `${centre.y}px`;
        const rect2 = boxToRect(object.geometry, size);
        outline.style.left = `${rect2.left}px`;
        outline.style.top = `${rect2.top}px`;
        outline.style.width = `${rect2.width}px`;
        outline.style.height = `${rect2.height}px`;
      }
    };
    const frame2 = openFrame(options, "objects", layout);
    if (!frame2) return false;
    const mine = active;
    const clear = () => {
      for (const { dot, outline } of dots) {
        dot.remove();
        outline.remove();
      }
      dots.length = 0;
    };
    const show = (text2) => {
      clear();
      frame2.setBar({ text: text2, busy: true });
      void options.load().then((source) => {
        if (active !== mine) return;
        if (!source) return closeTool();
        const list = source.objects;
        const found = list.filter((object) => object.geometry);
        if (!found.length) {
          frame2.setBar({ text: t("tool.noObjects") });
          return void 0;
        }
        found.forEach((object, index) => {
          const outline = document.createElement("div");
          outline.className = "lt-objbox";
          const dot = document.createElement("button");
          dot.type = "button";
          dot.className = "lt-dot";
          dot.setAttribute("aria-label", t("tool.objectLabel", { n: index + 1 }));
          dot.addEventListener("click", () => {
            if (!objectsStillValid(source, list)) {
              show(t("tool.objectsAgain"));
              return;
            }
            closeTool();
            options.onPick(source, object.id);
          });
          frame2.layer.append(dot, outline);
          dots.push({ object, dot, outline });
        });
        layout();
        frame2.setBar({ text: t("tool.objectsHint", { count: found.length }) });
        return void 0;
      });
    };
    show(t("tool.objectsLooking"));
    return true;
  }
  function openTextTool(options) {
    let items = pickables([]);
    const picked = /* @__PURE__ */ new Set();
    const words = [];
    const layout = () => {
      if (!frame2) return;
      const size = frame2.size();
      items.forEach((item, index) => {
        const element = words[index];
        if (!element) return;
        const rect2 = boxToRect(item.geometry, size);
        element.style.left = `${rect2.left}px`;
        element.style.top = `${rect2.top}px`;
        element.style.width = `${rect2.width}px`;
        element.style.height = `${rect2.height}px`;
        element.style.transform = item.geometry.angle ? `rotate(${item.geometry.angle}deg)` : "";
      });
    };
    const frame2 = openFrame(options, "text", layout);
    if (!frame2) return false;
    frame2.setBar({ text: t("tool.reading"), busy: true });
    const mine = active;
    const bar = () => {
      const text2 = joinPicked(items, picked);
      frame2.setBar({
        text: picked.size ? text2 : t("tool.wordsHint"),
        buttons: [
          {
            label: picked.size === items.length ? t("tool.none") : t("tool.all"),
            run: () => {
              const all2 = picked.size !== items.length;
              items.forEach((_, index) => set(index, all2));
              bar();
            }
          },
          { label: t("tool.copy"), icon: "copy", disabled: !picked.size, run: () => options.onCopy(text2) },
          {
            label: t("tool.search"),
            icon: "search",
            primary: true,
            disabled: !picked.size,
            run: () => {
              closeTool();
              options.onSearch(text2);
            }
          }
        ]
      });
    };
    const set = (index, on) => {
      if (on) picked.add(index);
      else picked.delete(index);
      words[index]?.classList.toggle("lt-on", on);
    };
    const wordAt = (x, y) => {
      const hit = uiRoot().elementFromPoint(x, y);
      return hit ? words.indexOf(hit) : -1;
    };
    let painting = null;
    frame2.layer.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      const index = wordAt(event.clientX, event.clientY);
      if (index < 0) return;
      event.preventDefault();
      painting = !picked.has(index);
      set(index, painting);
      try {
        frame2.layer.setPointerCapture(event.pointerId);
      } catch {
      }
    });
    frame2.layer.addEventListener("pointermove", (event) => {
      if (painting === null) return;
      const index = wordAt(event.clientX, event.clientY);
      if (index >= 0) set(index, painting);
    });
    for (const type of ["pointerup", "pointercancel"]) {
      frame2.layer.addEventListener(type, () => {
        if (painting === null) return;
        painting = null;
        bar();
      });
    }
    void options.paragraphs.then((paragraphs) => {
      if (active !== mine) return;
      if (!paragraphs) return closeTool();
      items = pickables(paragraphs);
      if (!items.length) {
        frame2.setBar({ text: t("tool.noText") });
        return void 0;
      }
      for (const item of items) {
        const element = document.createElement("div");
        element.className = "lt-word";
        element.title = item.text;
        frame2.layer.appendChild(element);
        words.push(element);
      }
      layout();
      bar();
      return void 0;
    });
    return true;
  }
  function start({ framed, hovered }) {
    let settings = getSettings();
    if (storageReady()) useLanguage(settings.language);
    let site = siteMode();
    let pageLang = null;
    const adopt2 = (stored2) => pageLang ? { ...stored2, targetLang: pageLang } : stored2;
    const active2 = () => settings.enabled && site !== "off";
    setTransport(gmTransport);
    ignoreElements((element) => element.id === HOST_ID || isCover(element));
    const root = uiRoot();
    const controls2 = document.createElement("div");
    controls2.id = "lt-controls";
    root.appendChild(controls2);
    function control(id, label, ...content) {
      const element = document.createElement("div");
      element.id = id;
      element.append(...content);
      element.title = label;
      element.setAttribute("role", "button");
      element.setAttribute("aria-label", label);
      return element;
    }
    let button2 = document.createElement("div");
    let translateControl = null;
    let menuControl = button2;
    const markTranslated = (on) => {
      translateControl?.classList.toggle("lt-active", on);
    };
    const toastEl = document.createElement("div");
    toastEl.id = "lt-toast";
    toastEl.setAttribute("role", "status");
    root.appendChild(toastEl);
    let toastTimer;
    function hideToast() {
      window.clearTimeout(toastTimer);
      toastEl.classList.remove("lt-show");
    }
    function toast(message, ms = 3200, link) {
      toastEl.textContent = "";
      toastEl.classList.remove("lt-codes");
      const text2 = document.createElement("span");
      text2.textContent = message;
      toastEl.appendChild(text2);
      if (link) {
        const anchor = uiLink(link.label, link.href, { icon: "external" });
        anchor.addEventListener("click", hideToast);
        const close2 = uiButton("", { variant: "ghost", size: "icon", icon: "close", name: t("toast.dismiss") });
        close2.addEventListener("click", hideToast);
        if (link.copy) {
          const address = document.createElement("span");
          address.className = "lt-url";
          address.textContent = link.href;
          text2.appendChild(address);
          const copy = uiButton(t("toast.copy"), { icon: "copy" });
          copy.addEventListener("click", () => {
            void copyText(link.href).then((done) => {
              if (done) toast(t("toast.addressCopied"));
              else toast(t("toast.addressNotCopied"), 0, link);
            });
          });
          toastEl.append(anchor, copy, close2);
        } else {
          toastEl.append(anchor, close2);
        }
      }
      toastEl.classList.toggle("lt-has-link", Boolean(link));
      toastEl.classList.add("lt-show");
      window.clearTimeout(toastTimer);
      if (ms > 0) toastTimer = window.setTimeout(hideToast, ms);
    }
    const busy = /* @__PURE__ */ new WeakSet();
    const showing = /* @__PURE__ */ new Map();
    function naturalSizeOf(target) {
      if (target.kind !== "img") return void 0;
      const { naturalWidth, naturalHeight } = target.element;
      return naturalWidth && naturalHeight ? { width: naturalWidth, height: naturalHeight } : void 0;
    }
    const forgetter = (img) => () => {
      showing.delete(img);
      if (currentTarget?.element === img) markTranslated(false);
    };
    const SWEEP_MS = 3e3;
    function sweep() {
      if (document.hidden) return;
      tendHost();
      sweepCovers();
      sweepOverlays();
      repositionTool();
      for (const img of [...showing.keys()]) {
        if (!img.isConnected || !isTranslated(img)) showing.delete(img);
      }
    }
    window.setInterval(sweep, SWEEP_MS);
    const isTranslated = (img) => isCovered(img) || hasOverlay(img);
    function undo(img) {
      showing.delete(img);
      results.delete(img);
      drawnAs.delete(img);
      const restored = uncoverImage(img) || clearOverlay(img);
      if (restored) markTranslated(false);
      return restored;
    }
    const results = /* @__PURE__ */ new WeakMap();
    let lastShown = null;
    let working = 0;
    function setWorking(delta) {
      working += delta;
      button2.classList.toggle("lt-busy", working > 0);
    }
    let lastFailure = "";
    async function translate(target, options = {}) {
      const outcome = await translateOnce(target, options);
      return outcome === "tainted" ? await translateOnce(target, { ...options, bytes: true }) : outcome;
    }
    async function translateOnce(target, options) {
      const img = target.element;
      const say = (message, ms) => {
        if (!options.quiet) toast(message, ms);
      };
      if (busy.has(img)) return "skipped";
      if (options.auto) {
        if (isTranslated(img)) return "skipped";
        if (!autoWorthy(target)) return "deferred";
      }
      if (!settings.enabled) {
        say(t("toast.off"));
        return "skipped";
      }
      if (site === "off") {
        say(t("toast.siteOffHint", { host: hostOf() }));
        return "skipped";
      }
      if (undo(img)) return "undone";
      busy.add(img);
      setWorking(1);
      button2.classList.remove("lt-error");
      try {
        const key = cacheKey(target.url, settings);
        const displayedWidth = img.getBoundingClientRect().width;
        if (settings.renderMode === "canvas" && target.url && target.kind !== "background") {
          const natural = naturalSizeOf(target);
          const answered2 = getCached(key, settings, natural);
          const done = getRender(renderKey(key, settings, displayedWidth, answered2?.edits), settings, natural);
          if (done && natural && coverWith(target, done, natural)) {
            shown2(img, target, answered2);
            drawnAs.set(img, { blob: done, ...natural });
            return "shown";
          }
        }
        const prepared = await acquireSource(target, { bytes: Boolean(options.bytes) });
        try {
          const size = { width: prepared.width, height: prepared.height };
          let result = target.url ? getCached(key, settings, size) : void 0;
          const identity = result ? null : identify(prepared.source, prepared.width, prepared.height);
          const tag = tilingTag(prepared.width, prepared.height, settings);
          const hash = identity?.hash ? identity.hash + tag : "";
          let near;
          if (identity?.face) {
            const sent = tag ? prepared : targetSize(prepared.width, prepared.height, settings);
            const source = prepared.source;
            near = {
              face: identity.face,
              tag,
              size: Math.max(sent.width, sent.height),
              width: prepared.width,
              height: prepared.height,
              sample: (boxes) => markStrips(source, prepared.width, prepared.height, boxes)
            };
          }
          if (!result && hash) {
            const remembered = await getStored(hash, settings, near);
            if (remembered) {
              result = remembered;
              if (target.url) putCached(key, result, settings, size);
            }
          }
          if (!result && options.auto) {
            if (settings.autoTextCheck && !await mayHaveText(prepared.source, prepared.width, prepared.height)) {
              return "empty";
            }
            const wait = takeRequest();
            if (wait > 0) {
              autoRetryIn(wait);
              return "deferred";
            }
          }
          if (!result) {
            const requested2 = settings;
            result = await askLens(
              prepared.source,
              requested2,
              () => settings === requested2 && stillShows(target) && (!options.auto || inView(target) && takeRequest() === 0)
            );
            if (target.url) putCached(key, result, settings, size);
            void putStored(hash, result, requested2, near);
          }
          if (!result.blocks.length) {
            const detected = result.ocr.some((p2) => p2.lines.length > 0);
            results.set(img, result);
            say(
              detected ? t("toast.noTranslation") : t("toast.noText")
            );
            return "empty";
          }
          if (settings.renderMode === "canvas") {
            const blob = await renderToBlob(
              prepared.source,
              prepared.width,
              prepared.height,
              result.blocks,
              settings,
              // The displayed width is what decides whether text will be legible.
              displayedWidth,
              result.edits
            );
            if (target.url) {
              putRender(renderKey(key, settings, displayedWidth, result.edits), blob, settings, size);
            }
            const covered = coverWith(target, blob, size);
            if (covered) drawnAs.set(img, { blob, ...size });
            if (!covered) {
              lastFailure = target.kind === "background" ? t("toast.backgroundTiled") : t("toast.cannotCover");
              say(lastFailure);
              return "failed";
            }
          } else if (target.kind === "background") {
            lastFailure = t("toast.backgroundNeedsCanvas");
            say(lastFailure);
            return "failed";
          } else if (!renderTranslation(
            img,
            result.blocks,
            settings,
            { width: prepared.width, height: prepared.height },
            root,
            { onGone: forgetter(img), ...seeThrough() }
          )) {
            lastFailure = t("toast.nothingPlaced");
            say(lastFailure);
            return "failed";
          }
          shown2(img, target, result);
          return "shown";
        } finally {
          prepared.release();
        }
      } catch (error) {
        if (isTainted(error) && target.url && !options.bytes) return "tainted";
        lastFailure = error.message;
        button2.classList.add("lt-error");
        say(t("toast.lensError", { message: lastFailure }), 5e3);
        window.setTimeout(() => button2.classList.remove("lt-error"), 3e3);
        return "failed";
      } finally {
        busy.delete(img);
        setWorking(-1);
      }
    }
    const drawnAs = /* @__PURE__ */ new WeakMap();
    function coverWith(target, blob, natural) {
      return coverImage(target.element, URL.createObjectURL(blob), {
        onGone: forgetter(target.element),
        ...seeThrough(),
        ...target.background ? { background: { spec: target.background, natural } } : {}
      });
    }
    function shown2(img, target, result) {
      showing.set(img, target);
      if (result) results.set(img, result);
      lastShown = new WeakRef(img);
      if (currentTarget?.element === img) markTranslated(true);
    }
    function seeThrough() {
      const percent = Math.min(100, Math.max(20, Number(settings.coverOpacity) || 100));
      return percent < 100 ? { opacity: percent / 100 } : {};
    }
    const concurrency = () => Math.min(6, Math.max(1, Math.round(settings.concurrency) || 2));
    const queued = [];
    let running = 0;
    function pump() {
      while (running < concurrency()) {
        const start2 = queued.shift();
        if (!start2) return;
        running += 1;
        start2();
      }
    }
    function schedule(job) {
      return new Promise((resolve2, reject) => {
        queued.push(() => {
          void job().then(resolve2, reject).finally(() => {
            running -= 1;
            pump();
          });
        });
        pump();
      });
    }
    async function translateAll(targets2) {
      const tally = { shown: 0, empty: 0, failed: 0 };
      await Promise.all(
        targets2.map(
          (target) => schedule(async () => {
            const outcome = await translate(target, { quiet: true });
            if (outcome === "shown") tally.shown += 1;
            else if (outcome === "empty") tally.empty += 1;
            else if (outcome === "failed") tally.failed += 1;
          })
        )
      );
      return tally;
    }
    function inView(target) {
      if (!target.element.isConnected) return false;
      const part = visiblePart(target.element);
      return part.width * part.height > 0 && isBigEnough(target, settings.minImageSize);
    }
    function untranslatedInView(candidates) {
      return candidates.filter(
        (target) => target.kind !== "video" && inView(target) && !(settings.skipAds && judgementOf(target).ad) && !isTranslated(target.element) && !busy.has(target.element)
      );
    }
    function summarise(tally, total2) {
      const parts = [t("toast.batchDone", { shown: tally.shown, total: total2 })];
      if (tally.empty) parts.push(t("toast.batchEmpty", { count: tally.empty }));
      if (tally.failed) parts.push(t("toast.batchFailed", { count: tally.failed, reason: lastFailure }));
      return parts.join("; ");
    }
    async function translateVisible() {
      if (!settings.enabled || site === "off") {
        toast(
          site === "off" ? t("toast.siteOff", { host: hostOf() }) : t("toast.off")
        );
        return;
      }
      const targets2 = untranslatedInView(collect$1(settings.minImageSize));
      if (!targets2.length) {
        toast(t("toast.nothingLeft"));
        return;
      }
      toast(t("toast.batchStart", { count: targets2.length }), 12e4);
      toast(summarise(await translateAll(targets2), targets2.length), 5e3);
    }
    const autoOn = () => site === "auto" || site === "default" && (settings.autoTranslate || pageLang !== null);
    let autoTried = /* @__PURE__ */ new WeakMap();
    let lastAutoComplaint = 0;
    function autoWorthy(target) {
      if (target.kind === "video" || !target.element.isConnected) return false;
      if (isTranslated(target.element) || busy.has(target.element)) return false;
      if (!isBigEnough(target, Math.max(settings.minImageSize, settings.autoMinPx)) || onVideo(target)) return false;
      const rect2 = target.element.getBoundingClientRect();
      const part = visiblePart(target.element);
      const whole = Math.min(rect2.width * rect2.height, window.innerWidth * window.innerHeight);
      if (!(whole > 0 && part.width * part.height >= settings.autoVisible * whole)) return false;
      return !(settings.skipAds && judgementOf(target).ad);
    }
    let requestTokens = -1;
    let requestsAt = 0;
    function takeRequest() {
      const capacity = Math.max(1, Math.round(settings.autoPerMinute) || 1);
      const perMs = capacity / 6e4;
      const now = Date.now();
      requestTokens = requestTokens < 0 ? capacity : Math.min(capacity, requestTokens + (now - requestsAt) * perMs);
      requestsAt = now;
      if (requestTokens >= 1) {
        requestTokens -= 1;
        return 0;
      }
      return Math.ceil((1 - requestTokens) / perMs);
    }
    let autoRetry = 0;
    let autoRetryAt = 0;
    function autoRetryIn(ms) {
      const at2 = Date.now() + ms;
      if (autoRetry && autoRetryAt <= at2) return;
      window.clearTimeout(autoRetry);
      autoRetryAt = at2;
      autoRetry = window.setTimeout(() => {
        autoRetry = 0;
        scheduleAuto();
      }, ms + 50);
    }
    function autoTranslate() {
      if (!autoOn() || !active2()) return;
      const area = (target) => {
        const part = visiblePart(target.element);
        return part.width * part.height;
      };
      const targets2 = known.filter((target) => autoTried.get(target.element) !== target.url && autoWorthy(target)).sort((a, b) => area(b) - area(a));
      if (!targets2.length) return;
      for (const target of targets2) autoTried.set(target.element, target.url);
      let failed2 = 0;
      void Promise.all(
        targets2.map(
          (target) => schedule(async () => {
            const outcome = await translate(target, { quiet: true, auto: true });
            if (outcome === "deferred") autoTried.delete(target.element);
            else if (outcome === "failed") failed2 += 1;
          })
        )
      ).then(() => {
        if (failed2 && Date.now() - lastAutoComplaint > 3e4) {
          lastAutoComplaint = Date.now();
          toast(t("toast.autoFailed", { count: failed2, reason: lastFailure }), 5e3);
        }
      });
    }
    const AUTO_SETTLE_MS = 350;
    const AUTO_MAX_WAIT_MS = 1200;
    let autoTimer = 0;
    let autoSince = 0;
    function scheduleAuto() {
      if (!autoOn()) return;
      const now = Date.now();
      if (!autoTimer) autoSince = now;
      window.clearTimeout(autoTimer);
      const wait = Math.max(0, Math.min(AUTO_SETTLE_MS, autoSince + AUTO_MAX_WAIT_MS - now));
      autoTimer = window.setTimeout(() => {
        autoTimer = 0;
        autoTranslate();
      }, wait);
    }
    let currentTarget = null;
    let hideTimer;
    let gearTimer;
    let extrasShown = false;
    function showGear() {
      extrasShown = true;
      controls2.classList.add("lt-extras");
    }
    function hideGear() {
      window.clearTimeout(gearTimer);
      extrasShown = false;
      controls2.classList.remove("lt-extras");
    }
    function visibleViewport() {
      const visual = window.visualViewport;
      if (visual && visual.width > 0 && visual.height > 0) {
        return { left: visual.offsetLeft, top: visual.offsetTop, width: visual.width, height: visual.height };
      }
      return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    }
    function placeControls(target, rect2) {
      const view = visibleViewport();
      const margin = 4;
      const gap = Number.parseFloat(getComputedStyle(controls2).columnGap) || 0;
      const widths = [...controls2.children].map((child) => child.offsetWidth).filter((width2) => width2 > 0);
      const width = Math.ceil(wrapWidth(widths, gap, view.width - margin * 2)) + 1;
      controls2.style.width = `${width}px`;
      const size = { width, height: controls2.offsetHeight };
      const put = (where) => placeRow(where.corner, anchorFor(where, rect2), size, view, margin, 6);
      const preferred = { corner: settings.buttonCorner, along: 0 };
      let next = preferred;
      if (pinned && settings.dodgeControls) {
        const clear = (where) => {
          const at22 = put(where);
          return !wouldCover({ left: at22.x, top: at22.y, ...size }, target, rect2, notPage);
        };
        const held2 = spotFor?.deref() === target.element ? spot : preferred;
        next = clear(held2) ? held2 : spotsFrom(settings.buttonCorner).find(clear) ?? preferred;
      }
      spot = next;
      spotFor = new WeakRef(target.element);
      controls2.dataset["corner"] = spot.corner;
      const at2 = put(spot);
      controls2.style.left = `${at2.x}px`;
      controls2.style.top = `${at2.y}px`;
    }
    let spot = { corner: settings.buttonCorner, along: 0 };
    let spotFor = null;
    const notPage = (element) => isOurs(element) || isCover(element);
    function onVideo(target) {
      if (target.kind === "video") return true;
      const videos = document.getElementsByTagName("video");
      if (!videos.length) return false;
      const box = target.element.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const area = box.width * box.height;
      for (const video of videos) {
        const r = video.getBoundingClientRect();
        if (r.width * r.height < area * 0.8) continue;
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
      }
      return false;
    }
    const offersButton = (target) => settings.showButton && site !== "off" && (settings.videoButton || !onVideo(target));
    function checkButtonSize() {
      if (!currentTarget || !controls2.classList.contains("lt-on")) return;
      const min = pinned && !isTranslated(currentTarget.element) && !wasSummoned(currentTarget) ? Math.max(settings.minImageSize, settings.pinMinPx) : settings.minImageSize;
      if (!isBigEnough(currentTarget, min)) {
        hideButton();
        if (pinned) updatePinned();
      }
    }
    const sizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(checkButtonSize) : null;
    function showButton(target, anchor) {
      if (!offersButton(target)) return;
      const img = target.element;
      if (currentTarget?.element !== img) {
        stopTrackingSize();
        sizeObserver?.observe(img);
        img.addEventListener("load", checkButtonSize);
      }
      currentTarget = target;
      const rect2 = anchor ?? img.getBoundingClientRect();
      placeControls(target, rect2);
      controls2.classList.add("lt-on");
      markTranslated(isTranslated(img));
      lookForCode(target);
      window.clearTimeout(gearTimer);
      if (!extrasShown) {
        const wait = Math.max(0, Number(settings.extrasDelayMs) || 0);
        if (wait === 0) showGear();
        else gearTimer = window.setTimeout(showGear, wait);
      }
    }
    function stopTrackingSize() {
      sizeObserver?.disconnect();
      currentTarget?.element.removeEventListener("load", checkButtonSize);
    }
    function hideButton() {
      stopTrackingSize();
      controls2.classList.remove("lt-on");
      hideGear();
      currentTarget = null;
    }
    let pinned = false;
    let pinnedFrame = 0;
    let known = [];
    let refreshTimer = 0;
    let tree = null;
    const EMPTY_RETRIES = 8;
    let emptyRetries = 0;
    const REFRESH_DELAY_MS = 250;
    function refresh2() {
      known = collect$1(settings.minImageSize);
      updatePinned();
      autoTranslate();
    }
    function somethingChanged() {
      emptyRetries = 0;
      scheduleRefresh();
    }
    function scheduleRefresh() {
      if (refreshTimer) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = 0;
        refresh2();
      }, REFRESH_DELAY_MS);
    }
    function visiblePart(element) {
      const rect2 = element.getBoundingClientRect();
      const left = Math.max(rect2.left, 0);
      const top2 = Math.max(rect2.top, 0);
      const width = Math.min(rect2.right, window.innerWidth) - left;
      const height = Math.min(rect2.bottom, window.innerHeight) - top2;
      return { top: top2, left, width: Math.max(0, width), height: Math.max(0, height) };
    }
    function mostVisible() {
      let best = null;
      let bestArea = 0;
      let bestRank = -1;
      for (const target of known) {
        if (!target.element.isConnected) continue;
        if (!isBigEnough(target, settings.minImageSize)) continue;
        if (!settings.videoButton && onVideo(target)) continue;
        const part = visiblePart(target.element);
        const area = part.width * part.height;
        const rank = target.pointable ? 1 : 0;
        if (rank > bestRank || rank === bestRank && area > bestArea) {
          bestRank = rank;
          bestArea = area;
          best = { ...part, target };
        }
      }
      return best;
    }
    const textVerdicts = /* @__PURE__ */ new Map();
    const VERDICTS = 300;
    const LOOK_AFTER_MS = 200;
    const LOOK_LIMIT_MS = 900;
    let lookTimer = 0;
    let lookingAt = "";
    const verdict2 = (url, has) => {
      textVerdicts.delete(url);
      textVerdicts.set(url, has);
      const oldest = textVerdicts.keys().next();
      if (textVerdicts.size > VERDICTS && !oldest.done) textVerdicts.delete(oldest.value);
    };
    function stopLooking() {
      window.clearTimeout(lookTimer);
      lookingAt = "";
    }
    function lookForText(target) {
      const url = target.url;
      if (lookingAt === url) return;
      stopLooking();
      lookingAt = url;
      lookTimer = window.setTimeout(() => {
        const saving = navigator.connection?.saveData === true;
        const look = async () => {
          const pixels = await peekSource(target, { network: !saving });
          return !pixels || await mayHaveText(pixels.source, pixels.width, pixels.height);
        };
        const enough = new Promise((resolve2) => window.setTimeout(() => resolve2(true), LOOK_LIMIT_MS));
        void Promise.race([look().catch(() => true), enough]).then((has) => {
          if (!textVerdicts.has(url)) verdict2(url, has);
          if (lookingAt === url) lookingAt = "";
          updatePinned();
        });
      }, LOOK_AFTER_MS);
    }
    let summoned = null;
    const wasSummoned = (target) => summoned !== null && summoned.element.deref() === target.element && summoned.url === target.url;
    const PIN_SHARE = 0.3;
    function pinnedPicture() {
      const inSight = known.filter((target) => target.element.isConnected && isBigEnough(target, settings.minImageSize)).map((target) => ({ target, ...visiblePart(target.element) })).filter((each) => each.width * each.height > 0).sort(
        (a, b) => Number(b.target.pointable) - Number(a.target.pointable) || b.width * b.height - a.width * a.height
      );
      let again = inSight.length === 0;
      for (const each of inSight) {
        const { target } = each;
        if (!settings.videoButton && onVideo(target)) continue;
        const rect2 = target.element.getBoundingClientRect();
        const whole = Math.min(rect2.width * rect2.height, window.innerWidth * window.innerHeight);
        if (each.width * each.height < whole * PIN_SHARE) continue;
        if (isTranslated(target.element)) return { found: each, again };
        const asked = wasSummoned(target);
        if (!asked && !isBigEnough(target, settings.pinMinPx)) continue;
        if (!isShowing(target, each, notPage)) {
          again = true;
          continue;
        }
        if (!asked) {
          const { ad, furniture } = judgementOf(target);
          if (furniture || ad && settings.skipAds) continue;
          if (settings.buttonTextCheck && target.url) {
            const has = textVerdicts.get(target.url);
            if (has === void 0) {
              lookForText(target);
              return { found: null, again: false };
            }
            if (!has) continue;
          }
        }
        stopLooking();
        return { found: each, again };
      }
      stopLooking();
      return { found: null, again };
    }
    function updatePinned() {
      if (!pinned || pinnedFrame) return;
      pinnedFrame = window.requestAnimationFrame(() => {
        pinnedFrame = 0;
        if (!pinned) return;
        const { found, again } = settings.showButton && site !== "off" ? pinnedPicture() : { found: null, again: true };
        if (!found) {
          hideButton();
          if (again && emptyRetries < EMPTY_RETRIES) {
            emptyRetries += 1;
            scheduleRefresh();
          }
          return;
        }
        emptyRetries = 0;
        showButton(found.target, found);
        showGear();
      });
    }
    function onImageLoad(event) {
      if (event.target?.tagName === "IMG") somethingChanged();
    }
    const TOUCH_QUERY = "(hover: none), (pointer: coarse)";
    let watching2 = false;
    function syncWatchers() {
      const wanted = pinned || autoOn();
      if (wanted === watching2) return false;
      watching2 = wanted;
      if (watching2) {
        document.addEventListener("load", onImageLoad, true);
        tree = new MutationObserver(somethingChanged);
        tree.observe(document.documentElement, {
          childList: true,
          subtree: true,
          // A lazily-loaded image is the same element with a new address, and a
          // background only exists in a style, so neither shows up as a new node.
          attributes: true,
          attributeFilter: ["src", "srcset", "style", "class"]
        });
        refresh2();
      } else {
        document.removeEventListener("load", onImageLoad, true);
        tree?.disconnect();
        tree = null;
      }
      return watching2;
    }
    function applyButtonMode() {
      const wanted = settings.buttonMode === "pinned" || settings.buttonMode === "auto" && window.matchMedia(TOUCH_QUERY).matches;
      const turnedOn = wanted && !pinned;
      if (wanted !== pinned) {
        pinned = wanted;
        if (!pinned) hideButton();
      }
      const started = syncWatchers();
      if (turnedOn && !started) refresh2();
    }
    document.addEventListener(
      "mouseover",
      (event) => {
        const found = targetFromEvent(event, settings.minImageSize, isOurs);
        if (!found) return;
        if (pinned && touching) {
          if (!isBigEnough(found, settings.pinMinPx) || judgementOf(found).furniture) return;
          summoned = { element: new WeakRef(found.element), url: found.url };
          if (found.url) verdict2(found.url, true);
          updatePinned();
          return;
        }
        window.clearTimeout(hideTimer);
        showButton(found);
      },
      true
    );
    let touching = false;
    for (const type of ["pointerdown", "pointermove"]) {
      document.addEventListener(
        type,
        (event) => {
          touching = event.pointerType === "touch";
        },
        { capture: true, passive: true }
      );
    }
    document.addEventListener(
      "mouseout",
      (event) => {
        if (pinned) return;
        if (targetFromEvent(event, settings.minImageSize, isOurs)) {
          hideTimer = window.setTimeout(hideButton, hideDelay());
        }
      },
      true
    );
    const hideDelay = () => Math.max(0, Number(settings.hideDelayMs) || 0);
    controls2.addEventListener("mouseover", () => window.clearTimeout(hideTimer));
    controls2.addEventListener("mouseout", () => {
      if (pinned) return;
      hideTimer = window.setTimeout(hideButton, hideDelay());
    });
    async function redrawShowing() {
      const targets2 = [...showing.values()].filter((target) => target.element.isConnected);
      if (!targets2.length) return;
      for (const target of targets2) {
        undo(target.element);
        await translate(classify(target.element) ?? target);
      }
    }
    function showSettings() {
      hideToast();
      openSettings({ onSaved, site: () => site, setSite: (mode) => chooseSite(mode, true) });
    }
    function onSaved(saved) {
      settings = adopt2(saved);
      checkPageTranslation();
      useLanguage(settings.language);
      applySettings();
      applyButtonMode();
      scheduleAuto();
      void redrawShowing();
      toast(t("toast.saved"));
    }
    const REPEATABLE = ["translate", "search", "ask", "area", "objects", "text", "qr", "copy"];
    function mainButton() {
      const last = getState().lastAction;
      return settings.repeatLast && REPEATABLE.includes(last) ? last : settings.mainAction;
    }
    function question() {
      return settings.rememberQuestion && getState().lastQuestion || settings.aiPrompt;
    }
    function runAction(id, target, origin, text2) {
      if ((origin === "menu" || origin === "row") && REPEATABLE.includes(id)) {
        const before = mainButton();
        setState({ lastAction: id });
        if (mainButton() !== before) buildControls();
      }
      switch (id) {
        case "translate":
          void translate(target);
          break;
        case "search":
          searchPicture(target, { kind: "image" }, "visual", "");
          break;
        case "ask": {
          const asked = (text2 ?? question()).trim();
          if (text2 !== void 0 && asked) setState({ lastQuestion: asked });
          searchPicture(target, { kind: "image" }, "ai", asked);
          break;
        }
        case "area":
          void selectArea(target);
          break;
        case "objects":
          void showObjects(target);
          break;
        case "text":
          void pickText(target);
          break;
        case "qr":
          void scanCodes(target);
          break;
        case "copy":
          void copyAny(target);
          break;
        case "edit":
          void editPicture(target);
          break;
        case "settings":
          showSettings();
          break;
        case "menu":
          openActions(target);
          break;
      }
    }
    function pressed(id, isMain, event) {
      event.preventDefault();
      event.stopPropagation();
      if (isMain && swallowClick) {
        swallowClick = false;
        return;
      }
      if (id === "settings") return showSettings();
      if (id === "menu") {
        if (isMenuOpen()) closeMenu();
        else openActions();
        return void 0;
      }
      if (currentTarget) runAction(id, currentTarget, isMain ? "main" : "row");
      return void 0;
    }
    function buildControls() {
      endHold();
      const main = mainButton();
      const ids = rowOf(parseButtons(settings.buttons), main);
      controls2.textContent = "";
      spotFor = null;
      controls2.dataset["corner"] = settings.buttonCorner;
      controls2.dataset["size"] = settings.buttonSize;
      const idle = Math.min(100, Math.max(20, Number(settings.idleOpacity) || 100));
      controls2.style.setProperty("--lt-idle", String(idle / 100));
      translateControl = null;
      let menuFound = null;
      for (const id of ids) {
        const isMain = id === main;
        const label = id === "translate" ? t("btn.translate") : id === "settings" ? t("btn.settings") : id === "menu" ? t("btn.more") : t(`act.${id}`);
        const element = control(
          isMain ? "lt-button" : id === "settings" ? "lt-gear" : id === "menu" ? "lt-more" : `lt-act-${id}`,
          label,
          ...isMain ? [iconNode(BUTTON_ICONS[id]), iconNode("loader")] : [iconNode(BUTTON_ICONS[id], 16)]
        );
        element.className = isMain ? "lt-ctl lt-main" : "lt-ctl";
        element.dataset["action"] = id;
        if (settings.buttonLabels) {
          const words = document.createElement("span");
          words.className = "lt-ctl-label";
          words.textContent = t(`act.${id}`);
          element.appendChild(words);
          element.classList.add("lt-labelled");
        }
        element.addEventListener("click", (event) => pressed(id, isMain, event), true);
        if (id === "translate") translateControl = element;
        if (id === "menu") menuFound = element;
        if (isMain) {
          button2 = element;
          element.addEventListener("pointerdown", startHold);
          for (const type of ["pointerup", "pointercancel"]) element.addEventListener(type, endHold);
          element.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            event.stopPropagation();
            const held2 = holding !== null || swallowClick;
            window.clearTimeout(holdTimer);
            if (!held2) openActions();
          });
        }
        controls2.appendChild(element);
      }
      codeHint = null;
      if (!ids.includes("qr")) {
        const hint = control("lt-act-qr", t("qr.hint"), iconNode(BUTTON_ICONS.qr, 16));
        hint.className = "lt-ctl lt-found";
        hint.dataset["action"] = "qr";
        hint.style.display = "none";
        hint.addEventListener("click", (event) => pressed("qr", false, event), true);
        button2.after(hint);
        codeHint = hint;
      }
      menuControl = menuFound ?? button2;
      button2.classList.toggle("lt-busy", working > 0);
      if (currentTarget) markTranslated(isTranslated(currentTarget.element));
      showCodeHint();
      if (controls2.classList.contains("lt-on")) reposition();
    }
    function applySettings() {
      buildControls();
      bindKeys();
    }
    document.addEventListener(
      "click",
      (event) => {
        const modifier = settings.hotkey;
        if (modifier === "none") return;
        const pressed2 = modifier === "alt" && event.altKey || modifier === "ctrl" && event.ctrlKey || modifier === "shift" && event.shiftKey;
        if (!pressed2) return;
        if (site === "off") return;
        const found = targetFromEvent(event, settings.minImageSize, isOurs);
        if (!found) return;
        event.preventDefault();
        event.stopPropagation();
        void translate(found);
      },
      true
    );
    function reposition() {
      repositionOverlays();
      scheduleAuto();
      if (pinned) {
        emptyRetries = 0;
        updatePinned();
        return;
      }
      if (currentTarget?.element.isConnected) showButton(currentTarget);
      else if (currentTarget) hideButton();
    }
    function moved() {
      repositionTool();
      reposition();
    }
    window.addEventListener("resize", moved);
    window.addEventListener("scroll", moved, true);
    for (const type of ["fullscreenchange", "webkitfullscreenchange"]) {
      document.addEventListener(type, () => {
        emptyRetries = 0;
        if (watching2) scheduleRefresh();
        moved();
      });
    }
    function subject() {
      const current = currentTarget?.element;
      if (current && results.has(current)) return current;
      const last = lastShown?.deref();
      if (last?.isConnected && results.has(last)) return last;
      return current ?? null;
    }
    async function copyFrom(kind, element = subject()) {
      const result = element ? results.get(element) : void 0;
      if (!result) {
        toast(t("toast.translateFirst"));
        return;
      }
      const text2 = kind === "translation" ? translationText(result) : ocrText(result);
      if (!text2) {
        toast(t("toast.nothingToCopy"));
        return;
      }
      await copied(text2, kind === "translation" ? "toast.copiedTranslation" : "toast.copiedOriginal");
    }
    async function atOwnSize(drawn) {
      const bitmap = await createImageBitmap(drawn.blob);
      try {
        if (bitmap.width <= drawn.width) return drawn.blob;
        const canvas = document.createElement("canvas");
        canvas.width = drawn.width;
        canvas.height = drawn.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return drawn.blob;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, drawn.width, drawn.height);
        const small = await new Promise((resolve2) => canvas.toBlob(resolve2, "image/png"));
        return small ?? drawn.blob;
      } finally {
        bitmap.close();
      }
    }
    function pictureName(target) {
      let base = "";
      try {
        base = new URL(target.url).pathname.split("/").pop() ?? "";
      } catch {
      }
      base = base.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^\w.-]+/g, "_").slice(0, 60);
      return `${base ? base + "-" : ""}translated.png`;
    }
    function copyPicture(picture, name) {
      let write;
      try {
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("no clipboard");
        write = navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
      } catch (error) {
        write = Promise.reject(error);
      }
      write.then(
        () => toast(t("toast.copiedPicture")),
        () => void picture.then(
          (blob) => {
            downloadPicture(blob, name);
            toast(t("toast.pictureSavedInstead"), 4e3);
          },
          (error) => failed(error)
        )
      );
    }
    function downloadPicture(blob, name) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      anchor.rel = "noopener";
      uiRoot().appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 6e4);
    }
    async function savePicture(blob, name) {
      const file = new File([blob], name, { type: "image/png" });
      if (isCompact() && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      downloadPicture(blob, name);
    }
    function copyShown(target) {
      const drawn = drawnAs.get(target.element);
      if (!drawn) {
        toast(t("toast.pictureFirst"));
        return;
      }
      copyPicture(atOwnSize(drawn), pictureName(target));
    }
    function saveShown(target) {
      const drawn = drawnAs.get(target.element);
      if (!drawn) {
        toast(t("toast.pictureFirst"));
        return;
      }
      void atOwnSize(drawn).then((blob) => savePicture(blob, pictureName(target)), failed);
    }
    async function editPicture(target) {
      const img = target.element;
      const result = results.get(img);
      if (!drawnAs.has(img) || !result?.blocks.length) {
        toast(t("toast.pictureFirst"));
        return;
      }
      closeTool();
      closeMenu();
      hideToast();
      let prepared;
      try {
        prepared = await acquireSource(target);
      } catch (error) {
        failed(error);
        return;
      }
      const drawWith = settings;
      const displayedWidth = img.getBoundingClientRect().width || prepared.width;
      const size = { width: prepared.width, height: prepared.height };
      const draw2 = (edits) => renderToBlob(prepared.source, prepared.width, prepared.height, result.blocks, drawWith, displayedWidth, edits);
      const name = pictureName(target);
      openEditor({
        blocks: result.blocks,
        edits: result.edits,
        render: draw2,
        copy: (picture) => copyPicture(picture.then((blob) => atOwnSize({ blob, ...size })), name),
        save: (blob) => void atOwnSize({ blob, ...size }).then((own) => savePicture(own, name), failed),
        apply: (edits) => {
          if (edits) result.edits = edits;
          else delete result.edits;
          void putEdits(result);
          void draw2(result.edits).then((blob) => {
            if (!img.isConnected) return;
            if (target.url && target.kind !== "background") {
              putRender(renderKey(cacheKey(target.url, drawWith), drawWith, displayedWidth, result.edits), blob, drawWith, size);
            }
            if (coverWith(target, blob, size)) {
              drawnAs.set(img, { blob, ...size });
              shown2(img, target, result);
            }
          }, failed);
        },
        closed: () => prepared.release()
      });
    }
    const MAX_UPLOADS = 4;
    const uploads = /* @__PURE__ */ new Map();
    function stillShows(target) {
      if (!target.url) return target.element.isConnected;
      const now = classify(target.element);
      return Boolean(now?.url) && cacheKey(now?.url ?? "", settings) === cacheKey(target.url, settings);
    }
    const CHANGED = "The picture changed while it was open; try again on the new one";
    async function upload(target) {
      if (!stillShows(target)) throw new Error(CHANGED);
      const acquired = await acquireSource(target);
      try {
        const image = await encodeForUpload(acquired.source, settings);
        return await ImageSearch.upload(image, settings);
      } finally {
        acquired.release();
      }
    }
    function sessionFor(target) {
      if (!target.url) return upload(target);
      const key = cacheKey(target.url, settings);
      const held2 = uploads.get(key);
      if (held2 && (!held2.search || held2.search.fresh)) {
        uploads.delete(key);
        uploads.set(key, held2);
        return held2.promise;
      }
      const entry = { promise: upload(target) };
      uploads.set(key, entry);
      entry.promise.then(
        (search) => {
          entry.search = search;
        },
        () => {
          if (uploads.get(key) === entry) uploads.delete(key);
        }
      );
      for (const oldest of uploads.keys()) {
        if (uploads.size <= MAX_UPLOADS) break;
        uploads.delete(oldest);
      }
      return entry.promise;
    }
    const onTouch = () => window.matchMedia(TOUCH_QUERY).matches;
    const prefersDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;
    const pageOptions = () => ({
      uiLanguage: settings.searchLang || settings.targetLang,
      dark: settings.searchTheme === "auto" ? prefersDark() : settings.searchTheme === "dark"
    });
    const tabFor = (preopen) => prepareTab(preopen, { background: settings.backgroundTabs, waiting: t("toast.searching") });
    function deliver(tab2, url) {
      if (tab2.go(url)) toast(t("toast.opened"), 9e3, { href: url, label: t("toast.openAgain") });
      else if (framed) toast(t("toast.ready"), 0, { href: url, label: t("toast.open"), copy: true });
      else toast(t("toast.ready"), 0, { href: url, label: t("toast.openResults") });
    }
    function searchPicture(target, pick, mode, text2, held2) {
      if (!stillShows(target)) {
        closeTool();
        toast(t("toast.changed"));
        return;
      }
      const tab2 = tabFor(!onTouch());
      setWorking(1);
      button2.classList.remove("lt-error");
      toast(mode === "ai" ? t("toast.asking") : t("toast.searching"), 12e4);
      void (async () => {
        const search = held2 ?? await sessionFor(target);
        let selection = pick;
        if (pick.kind === "region") {
          if (!stillShows(target)) throw new Error(CHANGED);
          const acquired = await acquireSource(target);
          try {
            const crop = await encodeRegion(
              { source: acquired.source, sourceWidth: acquired.width, sourceHeight: acquired.height },
              pick.box,
              settings
            );
            selection = { kind: "region", box: pick.box, crop };
          } finally {
            acquired.release();
          }
        }
        return search.search(selection, { mode, text: text2, ...pageOptions() });
      })().then(
        (url) => deliver(tab2, url),
        (error) => {
          tab2.cancel();
          lastFailure = error.message;
          button2.classList.add("lt-error");
          toast(lensSaid(error), 5e3);
          window.setTimeout(() => button2.classList.remove("lt-error"), 3e3);
        }
      ).finally(() => setWorking(-1));
    }
    function openNow(url) {
      deliver(tabFor(true), url);
    }
    function naturalSize(target) {
      const element = target.element;
      if (target.kind === "img") {
        const { naturalWidth, naturalHeight } = element;
        return Promise.resolve(naturalWidth && naturalHeight ? { width: naturalWidth, height: naturalHeight } : null);
      }
      if (target.kind === "video") {
        const { videoWidth, videoHeight } = element;
        return Promise.resolve(videoWidth && videoHeight ? { width: videoWidth, height: videoHeight } : null);
      }
      if (target.kind === "canvas") {
        const { width, height } = element;
        return Promise.resolve(width && height ? { width, height } : null);
      }
      return new Promise((resolve2) => {
        const probe2 = new Image();
        probe2.onload = () => resolve2({ width: probe2.naturalWidth, height: probe2.naturalHeight });
        probe2.onerror = () => resolve2(null);
        probe2.src = target.url;
      });
    }
    const px2 = (value) => Number.parseFloat(value) || 0;
    function pictureRect(target, natural) {
      const element = target.element;
      if (!element.isConnected) return null;
      const bounds = element.getBoundingClientRect();
      if (!(bounds.width > 0 && bounds.height > 0)) return null;
      const style = getComputedStyle(element);
      const border = {
        top: px2(style.borderTopWidth),
        right: px2(style.borderRightWidth),
        bottom: px2(style.borderBottomWidth),
        left: px2(style.borderLeftWidth)
      };
      const outer = { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height };
      if (target.kind === "background") {
        const spec = target.background;
        if (!spec) return outer;
        const padding = {
          top: px2(style.paddingTop),
          right: px2(style.paddingRight),
          bottom: px2(style.paddingBottom),
          left: px2(style.paddingLeft)
        };
        const area = spec.origin === "border-box" ? outer : spec.origin === "padding-box" ? insetRect(outer, border) : insetRect(insetRect(outer, border), padding);
        const painted = paintRect(spec, area, natural);
        return painted ? { left: area.left + painted.x, top: area.top + painted.y, width: painted.width, height: painted.height } : outer;
      }
      const content = insetRect(insetRect(outer, border), {
        top: px2(style.paddingTop),
        right: px2(style.paddingRight),
        bottom: px2(style.paddingBottom),
        left: px2(style.paddingLeft)
      });
      return fittedRect(content, natural, style.objectFit, style.objectPosition);
    }
    async function frameOf(target) {
      const natural = await naturalSize(target);
      if (!natural || !pictureRect(target, natural)) {
        toast(t("toast.cannotMeasure"));
        return null;
      }
      return () => pictureRect(target, natural);
    }
    function failed(error) {
      lastFailure = error.message;
      toast(lensSaid(error), 5e3);
      return null;
    }
    const lensSaid = (error) => error.message === CHANGED ? t("toast.changed") : t("toast.lensError", { message: error.message });
    async function selectArea(target) {
      const rect2 = await frameOf(target);
      if (!rect2) return;
      openRegionTool({
        rect: rect2,
        onSearch: (box, mode, text2) => searchPicture(target, { kind: "region", box }, mode, text2),
        onScan: (box) => void scanCodes(target, box)
      });
    }
    async function showObjects(target) {
      const rect2 = await frameOf(target);
      if (!rect2) return;
      openObjectsTool({
        rect: rect2,
        load: () => sessionFor(target).then((search) => search, failed),
        onPick: (search, id) => searchPicture(target, { kind: "object", id }, "visual", "", search)
      });
    }
    function readText(target) {
      const held2 = results.get(target.element);
      if (held2?.ocr.length) return Promise.resolve(held2.ocr);
      return sessionFor(target).then((search) => search.result.ocr);
    }
    async function pickText(target) {
      const rect2 = await frameOf(target);
      if (!rect2) return;
      openTextTool({
        rect: rect2,
        paragraphs: readText(target).then((paragraphs) => paragraphs, failed),
        onSearch: (text2) => openNow(textSearchUrl(text2, pageOptions())),
        onCopy: (text2) => void copied(text2, "toast.copiedText")
      });
    }
    async function copied(text2, done) {
      toast(await copyText(text2) ? t(done, { count: text2.length }) : t("toast.clipboardDenied"));
    }
    async function scanCodes(target, box) {
      closeMenu();
      const tab2 = settings.qrOpen ? prepareTab(false) : null;
      toast(t("qr.looking"), 6e4);
      let found;
      try {
        const acquired = await acquireSource(target);
        try {
          const { width, height } = acquired;
          const crop = box && {
            x: Math.max(0, (box.cx - box.w / 2) * width),
            y: Math.max(0, (box.cy - box.h / 2) * height),
            width: Math.min(width, box.w * width),
            height: Math.min(height, box.h * height)
          };
          found = await findCodes(acquired.source, width, height, crop ? { crop } : {});
        } finally {
          acquired.release();
        }
      } catch (error) {
        toast(t("qr.unreadable", { message: error.message }), 5e3);
        return;
      }
      if (!box && target.url) codeVerdict(target.url, found.length > 0);
      if (!found.length) {
        toast(t("qr.none"));
        return;
      }
      const only = found.length === 1 && found[0] ? readCode(found[0].text) : null;
      if (tab2 && only && opensUnseen(only) && tab2.go(only.href)) {
        toast(t("qr.opened", { host: only.host }), 6e3, { href: only.href, label: t("toast.openAgain") });
        return;
      }
      showCodes(found);
    }
    function showCodes(found) {
      hideToast();
      fillCodes(toastEl, found, { copy: copyText, close: hideToast });
      toastEl.classList.remove("lt-has-link");
      toastEl.classList.add("lt-codes", "lt-show");
    }
    const codeVerdicts = /* @__PURE__ */ new Map();
    let codeTimer = 0;
    let codeLookingAt = "";
    const CODE_LOOK_BUDGET_MS = 250;
    let codeLooksTooSlow = false;
    const codeVerdict = (url, has) => {
      codeVerdicts.delete(url);
      codeVerdicts.set(url, has);
      const oldest = codeVerdicts.keys().next();
      if (codeVerdicts.size > VERDICTS && !oldest.done) codeVerdicts.delete(oldest.value);
      if (currentTarget?.url === url) showCodeHint();
    };
    let codeHint = null;
    function showCodeHint() {
      if (!codeHint) return;
      const url = currentTarget?.url;
      const on = Boolean(settings.qrHint && url && codeVerdicts.get(url));
      const was = codeHint.style.display !== "none";
      codeHint.style.display = on ? "" : "none";
      if (on !== was && currentTarget && controls2.classList.contains("lt-on")) reposition();
    }
    function lookForCode(target) {
      if (!settings.qrHint || !codeHint || codeLooksTooSlow) return;
      const url = target.url;
      showCodeHint();
      if (!url || codeVerdicts.has(url) || codeLookingAt === url) return;
      window.clearTimeout(codeTimer);
      codeLookingAt = url;
      codeTimer = window.setTimeout(() => {
        if (currentTarget?.url !== url) {
          codeLookingAt = "";
          return;
        }
        const saving = navigator.connection?.saveData === true;
        void (async () => {
          const pixels = await peekSource(target, { network: !saving });
          if (!pixels) return null;
          const started = performance.now();
          const found = await findCodes(pixels.source, pixels.width, pixels.height, { quick: true });
          if (performance.now() - started > CODE_LOOK_BUDGET_MS) codeLooksTooSlow = true;
          return found.length > 0;
        })().catch(() => null).then((has) => {
          if (codeLookingAt === url) codeLookingAt = "";
          if (has !== null) codeVerdict(url, has);
        });
      }, LOOK_AFTER_MS + 150);
    }
    async function copyAny(target) {
      const result = results.get(target.element);
      const translated = result ? translationText(result) : "";
      if (translated) return copied(translated, "toast.copiedTranslation");
      let text2 = result ? ocrText(result) : "";
      if (!text2) {
        toast(t("toast.reading"), 12e4);
        try {
          text2 = (await readText(target)).map((paragraph) => paragraph.lines.map((line2) => line2.text.trim()).filter(Boolean).join("\n")).filter(Boolean).join("\n\n");
        } catch (error) {
          failed(error);
          return void 0;
        }
      }
      if (!text2) {
        toast(t("toast.noText"));
        return void 0;
      }
      return copied(text2, "toast.copiedText");
    }
    function openActions(target = currentTarget) {
      if (!target) return;
      closeTool();
      hideToast();
      const translated = isTranslated(target.element);
      const words = results.has(target.element);
      const pro = settings.uiMode === "pro";
      const items = [];
      let lastKind = "";
      const add = (kind, item) => {
        items.push(lastKind && kind !== lastKind ? { ...item, divider: true } : item);
        lastKind = kind;
      };
      const act = (id) => () => runAction(id, target, "menu");
      for (const { id } of parseButtons(settings.buttons)) {
        if (id === "translate") {
          add("core", {
            id,
            label: translated ? t("menu.original") : t("menu.translate"),
            icon: translated ? "undo" : "translate",
            run: act(id)
          });
        } else if (id === "search") {
          add("core", { id, label: t("menu.search"), icon: "search", run: act(id) });
        } else if (id === "ask") {
          add("core", {
            id,
            label: t("menu.ask"),
            icon: "sparkles",
            run: () => {
            },
            field: {
              value: question(),
              placeholder: t("menu.askPlaceholder"),
              sendLabel: t("menu.askSend"),
              submit: (text2) => runAction("ask", target, "menu", text2)
            }
          });
        } else if (id === "area" && pro) {
          add("tools", { id, label: t("menu.area"), icon: "area", run: act(id) });
        } else if (id === "objects" && pro) {
          add("tools", { id, label: t("menu.objects"), icon: "objects", run: act(id) });
        } else if (id === "text" && pro) {
          add("tools", { id, label: t("menu.text"), icon: "text", run: act(id) });
        } else if (id === "qr") {
          add("qr", { id, label: t("menu.qr"), icon: "qr", run: act(id) });
        } else if (id === "edit") {
          if (drawnAs.has(target.element)) {
            add("picture", { id, label: t("menu.edit"), icon: "edit", run: act(id) });
            add("picture", { id: "copyPicture", label: t("menu.copyPicture"), icon: "images", run: () => copyShown(target) });
            add("picture", { id: "savePicture", label: t("menu.savePicture"), icon: "download", run: () => saveShown(target) });
          }
        } else if (id === "copy" && pro) {
          add("copy", {
            id: "copyTranslation",
            label: t("menu.copyTranslation"),
            icon: "copy",
            run: () => void copyFrom("translation", target.element),
            disabled: !words
          });
          add("copy", {
            id: "copyOriginal",
            label: t("menu.copyOriginal"),
            icon: "copy",
            run: () => void copyFrom("original", target.element),
            disabled: !words
          });
        } else if (id === "copy") {
          add("copy", {
            id,
            label: translated ? t("menu.copyTranslation") : t("menu.copyText"),
            icon: "copy",
            run: act(id)
          });
        }
      }
      if (pro) {
        add(lastKind === "copy" ? "copy" : "all", {
          id: "all",
          label: t("menu.all"),
          icon: "images",
          run: () => void translateVisible()
        });
      }
      add("settings", { id: "settings", label: t("menu.settings"), icon: "settings", run: () => showSettings() });
      const rect2 = menuControl.getBoundingClientRect();
      const onLeft = spot.corner === "tl" || spot.corner === "bl";
      openMenu({ top: rect2.bottom + 6, left: onLeft ? rect2.left : rect2.right - 260 }, items, menuControl);
    }
    const peek = (element, peeking) => peekCover(element, peeking) || peekOverlay(element, peeking);
    let holdTimer = 0;
    let holding = null;
    let swallowClick = false;
    function startHold(event) {
      const action2 = settings.longPressAction;
      if (event.button !== 0 || !currentTarget || action2 === "none") return;
      const target = currentTarget;
      const element = target.element;
      if (action2 === "peek" && !isTranslated(element)) return;
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(
        () => {
          swallowClick = true;
          if (action2 === "peek") {
            holding = element;
            peek(element, true);
            button2.classList.add("lt-peeking");
          } else runAction(action2, target, "hold");
        },
        Math.min(2e3, Math.max(150, Number(settings.holdMs) || 350))
      );
      try {
        button2.setPointerCapture(event.pointerId);
      } catch {
      }
    }
    function endHold() {
      window.clearTimeout(holdTimer);
      if (holding) {
        peek(holding, false);
        holding = null;
        button2.classList.remove("lt-peeking");
      }
      window.setTimeout(() => {
        swallowClick = false;
      }, 0);
    }
    const PEEK_CODES = {
      backquote: ["Backquote"],
      shift: ["ShiftLeft", "ShiftRight"],
      control: ["ControlLeft", "ControlRight"]
    };
    let keyPeeking = false;
    function isTyping(event) {
      const node = event.composedPath()[0];
      if (!node?.tagName) return false;
      return node.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(node.tagName);
    }
    function endKeyPeek() {
      if (!keyPeeking) return;
      keyPeeking = false;
      peekAllCovers(false);
      peekAllOverlays(false);
    }
    let chords = [];
    function pictureForKey() {
      if (currentTarget?.element.isConnected) return currentTarget;
      if (!watching2) known = collect$1(settings.minImageSize);
      return mostVisible()?.target ?? null;
    }
    function bindKeys() {
      chords = [];
      const bind = (raw, run) => {
        const chord = parseChord(raw);
        if (chord) chords.push([chord, run]);
      };
      const onPicture = (id) => () => {
        const target = pictureForKey();
        if (target) runAction(id, target, "key");
        else toast(t("toast.noPicture"));
      };
      bind(settings.keyTranslateAll, () => void translateVisible());
      bind(settings.keyTranslate, onPicture("translate"));
      bind(settings.keySearch, onPicture("search"));
      bind(settings.keyAsk, onPicture("ask"));
      bind(settings.keyArea, onPicture("area"));
      bind(settings.keyCopy, onPicture("copy"));
      bind(settings.keyUndoAll, undoAll);
    }
    document.addEventListener(
      "keydown",
      (event) => {
        if (isTyping(event) || isOurs(event.composedPath()[0] ?? null)) return;
        if (site !== "off" && !event.repeat) {
          const hit = chords.find(([chord]) => matchesChord(chord, event));
          if (hit) {
            event.preventDefault();
            event.stopPropagation();
            hit[1]();
            return;
          }
        }
        if (settings.peekKey === "off" || event.repeat || keyPeeking) return;
        if (!PEEK_CODES[settings.peekKey].includes(event.code)) return;
        keyPeeking = true;
        peekAllCovers(true);
        peekAllOverlays(true);
      },
      true
    );
    document.addEventListener(
      "keyup",
      (event) => {
        if (settings.peekKey !== "off" && PEEK_CODES[settings.peekKey].includes(event.code)) {
          endKeyPeek();
        }
      },
      true
    );
    window.addEventListener("blur", endKeyPeek);
    const addCommand = (command2) => registerCommand(command2, !framed);
    const command = (id, key, run, options = {}) => addCommand({
      id,
      menuLabel: `Lens Translate: ${t(key)}`,
      // The panel is where these are drawn, so it does not offer what it makes redundant.
      label: options.panel === false ? null : () => t(key),
      ...options.essential ? { essential: true } : {},
      run
    });
    function clearEverything() {
      const memory = cacheStats();
      clearCache();
      void storedStats().then(({ entries: entries2, bytes: bytes2 }) => {
        void clearStored();
        const total2 = memory.entries + entries2;
        toast(
          total2 ? t("toast.cleared", { count: total2, size: ((memory.bytes + bytes2) / 1048576).toFixed(1) }) : t("toast.cacheEmpty")
        );
      });
    }
    function undoAll() {
      showing.clear();
      const restored = uncoverAll() + clearAllOverlays();
      markTranslated(false);
      toast(restored ? t("toast.restored", { count: restored }) : t("toast.nothingToRestore"));
    }
    command("settings", "cmd.settings", () => showSettings(), { panel: false });
    command("clearCache", "cmd.clearCache", clearEverything);
    command("undoAll", "cmd.undoAll", undoAll, { essential: true });
    command("translateAll", "cmd.translateAll", () => void translateVisible());
    command("copyTranslation", "cmd.copyTranslation", () => void copyFrom("translation"), { panel: false });
    command("copyOriginal", "cmd.copyOriginal", () => void copyFrom("original"), { panel: false });
    function chooseSite(next, quiet = false) {
      site = next;
      setSiteMode(next);
      if (next === "off") {
        showing.clear();
        uncoverAll();
        clearAllOverlays();
        hideButton();
      }
      const started = syncWatchers();
      if (autoOn() && !started) refresh2();
      if (quiet) return;
      const host2 = hostOf();
      toast(
        next === "off" ? t("toast.siteNowOff", { host: host2 }) : next === "auto" ? t("toast.siteNowAuto", { host: host2 }) : t("toast.siteNowDefault", { host: host2 })
      );
    }
    command("toggleSite", "cmd.toggleSite", () => chooseSite(site === "off" ? "default" : "off"), {
      essential: true
    });
    command("toggleAuto", "cmd.toggleAuto", () => chooseSite(site === "auto" ? "default" : "auto"));
    if (!framed) command("diagnostics", "cmd.diagnostics", openDiagnostics, { essential: true });
    command("toggle", "cmd.toggle", () => {
      settings = adopt2(saveSettings({ enabled: !settings.enabled }));
      if (!settings.enabled) {
        showing.clear();
        uncoverAll();
        clearAllOverlays();
        hideButton();
      }
      toast(settings.enabled ? t("toast.enabled") : t("toast.disabled"));
    });
    const DEBUG_HASH = "#lens-debug";
    function openDiagnostics() {
      openReport(t("report.probing"));
      void diagnose({ pinned }).then(
        openReport,
        (error) => openReport(t("report.failed", { message: error.message }))
      );
    }
    function checkDebugHash() {
      if (window.location.hash === DEBUG_HASH) openDiagnostics();
    }
    onReportSettings(() => showSettings());
    if (!framed) {
      window.addEventListener("hashchange", checkDebugHash);
      checkDebugHash();
    }
    applySettings();
    onLocaleChange(buildControls);
    applyButtonMode();
    if (hovered) showButton(hovered);
    const initialLang = document.documentElement.lang;
    function checkPageTranslation() {
      const root2 = document.documentElement;
      const next = settings.followPageTranslation ? browserTranslation({ className: root2.className, lang: root2.lang, initialLang }) : null;
      if (next === pageLang) return;
      pageLang = next;
      settings = adopt2(getSettings());
      if (next === null) {
        showing.clear();
        uncoverAll();
        clearAllOverlays();
        markTranslated(false);
        syncWatchers();
        return;
      }
      autoTried = /* @__PURE__ */ new WeakMap();
      if (showing.size) void redrawShowing();
      if (!syncWatchers()) refresh2();
    }
    new MutationObserver(checkPageTranslation).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "lang"]
    });
    checkPageTranslation();
    void preloadStored([...SETTINGS_KEYS, SITES_KEY, ...LOCALE_KEYS, STATE_KEY]).then((arrived) => {
      if (!arrived) return;
      settings = adopt2(reloadSettings());
      reloadSites();
      reloadState();
      site = siteMode();
      useLanguage(settings.language);
      applyPopupOpacity(settings.popupOpacity);
      applyLook(settings.uiTheme, settings.uiAccent);
      applySettings();
      applyButtonMode();
      checkPageTranslation();
    });
    window.matchMedia(TOUCH_QUERY).addEventListener("change", applyButtonMode);
  }
  const FRAME_MIN_WIDTH = 400;
  const FRAME_MIN_HEIGHT = 300;
  const RESIZE_SETTLE_MS = 200;
  function isFramed() {
    try {
      return window.top !== window;
    } catch {
      return true;
    }
  }
  const roomyFrame = (viewport) => viewport.width >= FRAME_MIN_WIDTH && viewport.height >= FRAME_MIN_HEIGHT;
  function shouldWake(viewport, pictures, minImageSize) {
    if (!roomyFrame(viewport)) return false;
    for (const picture of pictures) {
      if (picture.width >= minImageSize && picture.height >= minImageSize) return true;
    }
    return false;
  }
  function topHostname() {
    try {
      const origins = window.location.ancestorOrigins;
      const last = origins && origins.length ? origins.item(origins.length - 1) : null;
      if (last && last !== "null") return new URL(last).hostname;
    } catch {
    }
    try {
      if (window.parent === window.top && document.referrer) return new URL(document.referrer).hostname;
    } catch {
    }
    return null;
  }
  function shownSizes(targets2, minImageSize) {
    const sizes = [];
    for (const target of targets2) {
      if (!isBigEnough(target, minImageSize)) continue;
      const rect2 = target.element.getBoundingClientRect();
      sizes.push({ width: rect2.width, height: rect2.height });
    }
    return sizes;
  }
  function sleepUntilPicture(minImageSize, wake) {
    let awake = false;
    let timer = 0;
    const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });
    const pointless = () => awake || !roomyFrame(viewport());
    const consider = (targets2, hovered) => {
      if (pointless()) return;
      const min = minImageSize();
      if (!shouldWake(viewport(), shownSizes(targets2, min), min)) return;
      awake = true;
      document.removeEventListener("load", onLoad, true);
      document.removeEventListener("pointerover", onPointer, true);
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
      wake(hovered);
    };
    const scan = () => {
      timer = 0;
      if (pointless()) return;
      const found = [];
      for (const element of document.querySelectorAll("img, canvas, video")) {
        const target = classify(element);
        if (target) found.push(target);
      }
      consider(found, null);
    };
    function onLoad(event) {
      if (pointless()) return;
      const target = classify(event.target);
      if (target) consider([target], null);
    }
    function onPointer(event) {
      if (pointless()) return;
      const target = targetFromEvent(event, minImageSize(), () => false);
      if (target) consider([target], target);
    }
    function onResize() {
      if (!timer) timer = window.setTimeout(scan, RESIZE_SETTLE_MS);
    }
    document.addEventListener("load", onLoad, true);
    document.addEventListener("pointerover", onPointer, true);
    window.addEventListener("resize", onResize);
    scan();
  }
  if (!isFramed()) {
    start({ framed: false, hovered: null });
  } else {
    void (async () => {
      if (await preloadStored([...SETTINGS_KEYS, SITES_KEY, ...LOCALE_KEYS])) {
        reloadSettings();
        reloadSites();
      }
      if (!getSettings().frames) return;
      if (siteMode() === "off") return;
      const top2 = topHostname();
      if (top2 && siteMode(hostOf(top2)) === "off") return;
      sleepUntilPicture(
        () => getSettings().minImageSize,
        (hovered) => start({ framed: true, hovered })
      );
    })();
  }

})();