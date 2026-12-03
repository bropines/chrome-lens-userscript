/**
 * QR codes in a picture: finding them, and saying what they hold.
 *
 * Lens is no help here - nothing in its protocol carries a barcode - so the
 * reading is local. The browser's own `BarcodeDetector` is asked first where
 * it exists (Chrome on Android, macOS and ChromeOS): it is free, fast and
 * reads several codes and formats at once. Everywhere else jsQR, bundled. Not
 * fetched when needed: code fetched at run time would have to be evaluated,
 * which a page's CSP often forbids and nobody reviewing the script could read.
 *
 * Above the engine's line, because jsQR is a package and the engine may not
 * reach one.
 *
 * Nothing a code says is trusted. It is shown whole, it opens only when it is
 * an address of a kind a browser opens safely, and only when the person
 * presses something - see `readCode`.
 */

import jsQR from 'jsqr';
import type { Source } from './image.js';

export interface Found {
  text: string;
  /** What the detector called it: `qr_code`, `ean_13`, ... */
  format: string;
}

/** Bigger than this is resampled first: more pixels cost time and find no more. */
const LONG_SIDE = 1200;
/** A second, smaller look: a code that fills a large picture is found more easily at less detail. */
const SMALL_SIDE = 480;
/** The look nobody asked for: enough for a code a tenth of a poster wide, at about 30 ms. */
const QUICK_SIDE = 800;


interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string; format: string }[]>;
}

let detector: Promise<Detector | null> | null = null;

/** The browser's own detector, if it has one that reads QR. Asked once. */
function nativeDetector(): Promise<Detector | null> {
  detector ??= (async () => {
    const Native = (globalThis as { BarcodeDetector?: { new (): Detector; getSupportedFormats?(): Promise<string[]> } })
      .BarcodeDetector;
    if (!Native) return null;
    try {
      // Present is not the same as working: on a desktop without the platform
      // service it exists and supports nothing.
      const formats = (await Native.getSupportedFormats?.()) ?? [];
      return formats.includes('qr_code') ? new Native() : null;
    } catch {
      return null;
    }
  })();
  return detector;
}

/** For tests: forget what was learnt about the browser. */
export function resetDetector(): void {
  detector = null;
}

/** A crop of the picture, in its own pixels. */
export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

function draw(source: Source, width: number, height: number, crop: Crop | undefined, longSide: number): ImageData | null {
  const area = crop ?? { x: 0, y: 0, width, height };
  const scale = Math.min(1, longSide / Math.max(area.width, area.height));
  const w = Math.max(1, Math.round(area.width * scale));
  const h = Math.max(1, Math.round(area.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  // A quiet zone of white: a code cropped flush to its edge, as a hand-drawn
  // region tends to be, is otherwise not found at all.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, w, h);
  context.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, w, h);
  return context.getImageData(0, 0, w, h);
}

function padded(image: ImageData): ImageData {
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

/**
 * Every code the picture holds, or the part of it given.
 *
 * `quick` is for looking without being asked (the hint over a picture): one
 * look, at a modest size, not inverted. Asked for, it tries harder - two
 * sizes, light on dark as well - since someone is waiting on the answer and
 * "nothing found" should mean nothing is there.
 */
export async function findCodes(
  source: Source,
  width: number,
  height: number,
  options: { crop?: Crop; quick?: boolean } = {}
): Promise<Found[]> {
  const native = await nativeDetector();
  if (native) {
    try {
      const image = draw(source, width, height, options.crop, options.quick ? QUICK_SIDE : LONG_SIDE * 2);
      if (image) {
        const found = await native.detect(image as unknown as CanvasImageSource);
        const unique = new Map(found.map((code) => [code.rawValue, code.format] as const));
        if (unique.size) return [...unique].map(([text, format]) => ({ text, format }));
        // A native "nothing" on a picture asked about is checked once more by
        // jsQR below; a quick look takes it as the answer.
        if (options.quick) return [];
      }
    } catch {
      // Fall through to jsQR, which never depends on the platform.
    }
  }
  const sizes = options.quick ? [QUICK_SIDE] : [LONG_SIDE, SMALL_SIDE];
  for (const side of sizes) {
    const image = draw(source, width, height, options.crop, side);
    if (!image) return [];
    const looked = options.crop ? padded(image) : image;
    const code = jsQR(looked.data, looked.width, looked.height, {
      inversionAttempts: options.quick ? 'dontInvert' : 'attemptBoth',
    });
    if (code?.data) return [{ text: code.data, format: 'qr_code' }];
    if (Math.max(width, height) <= side) break;
  }
  return [];
}

/** What a code holds, as far as anything here will act on it. */
export type Reading =
  | {
      kind: 'link';
      /** Exactly what opening it would open. */
      href: string;
      /** The host as a person should read it: the address bar's form. */
      host: string;
      /** Things about the address that are worth a second look. */
      warnings: LinkWarning[];
    }
  | { kind: 'wifi'; ssid: string; password: string; security: string; hidden: boolean }
  | { kind: 'text'; text: string; /** A scheme nothing here opens (`javascript:`, `intent:`, ...). */ scheme?: string };

export type LinkWarning = 'punycode' | 'credentials' | 'insecure' | 'ip';

/**
 * Schemes a press may open. `mailto:`, `tel:` and `sms:` only start a message
 * or a call the person still has to send. Everything else - `javascript:`,
 * `data:`, `intent:`, `file:`, an app's own scheme - is shown and copied,
 * never opened: a code is a stranger's text.
 */
const OPENS = new Set(['http:', 'https:', 'mailto:', 'tel:', 'sms:']);

/** `www.example.org/x` with no scheme, which is common on posters. */
const BARE_HOST = /^(?:www\.)?[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)*\.[a-z]{2,63}(?:[/:?#]\S*)?$/i;

/** One field of a `WIFI:` code, with its backslash escapes undone. */
function wifiField(body: string, key: string): string | null {
  let at = 0;
  while (at < body.length) {
    let end = at;
    let value = '';
    // Read one `K:value;` with `\;`, `\:`, `\,` and `\\` as literals.
    while (end < body.length && body[end] !== ';') {
      if (body[end] === '\\' && end + 1 < body.length) {
        value += body[end + 1];
        end += 2;
      } else {
        value += body[end];
        end += 1;
      }
    }
    const colon = value.indexOf(':');
    if (colon > 0 && value.slice(0, colon).toUpperCase() === key) return value.slice(colon + 1);
    at = end + 1;
  }
  return null;
}

/**
 * Whether a reading may be opened without the person seeing it first: one
 * web address, and nothing about it that `readCode` would warn of. A code
 * is a stranger's text, and the warnings are exactly the cases where what it
 * looks like and where it goes may differ - those always stop at the card.
 */
export function opensUnseen(reading: Reading): reading is Extract<Reading, { kind: 'link' }> {
  return reading.kind === 'link' && /^https?:/.test(reading.href) && reading.warnings.length === 0;
}

export function readCode(raw: string): Reading {
  const text = raw.trim();
  if (/^WIFI:/i.test(text)) {
    const body = text.slice(5);
    const ssid = wifiField(body, 'S');
    if (ssid !== null) {
      return {
        kind: 'wifi',
        ssid,
        password: wifiField(body, 'P') ?? '',
        security: (wifiField(body, 'T') ?? '').toUpperCase() || 'nopass',
        hidden: (wifiField(body, 'H') ?? '').toLowerCase() === 'true',
      };
    }
  }

  // A vCard, a sentence, an address with more after it: text, to be copied.
  // Nothing with a space in it is something a browser would open as typed.
  if (/\s/.test(text)) return { kind: 'text', text };
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(text)?.[1]?.toLowerCase();
  const explicit = scheme !== undefined && (text.includes('://') || OPENS.has(`${scheme}:`));
  let candidate = text;
  // `example.org:8080/x` parses as the scheme `example.org`; a bare host is
  // the reading a person would make of it.
  if (!explicit && BARE_HOST.test(text)) candidate = `https://${text}`;
  else if (!scheme) return { kind: 'text', text };
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { kind: 'text', text };
  }
  if (!OPENS.has(url.protocol)) return { kind: 'text', text, scheme: url.protocol.slice(0, -1) };

  const warnings: LinkWarning[] = [];
  const web = url.protocol === 'http:' || url.protocol === 'https:';
  if (web) {
    // `https://bank.example@evil.example/` reads as the bank and goes elsewhere.
    if (url.username || url.password) warnings.push('credentials');
    // The parser has already turned a Unicode host into its ASCII form, so a
    // look-alike in another script shows here whatever it looked like printed.
    if (url.hostname.split('.').some((label) => label.startsWith('xn--'))) warnings.push('punycode');
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) || url.hostname.startsWith('[')) warnings.push('ip');
    if (url.protocol === 'http:') warnings.push('insecure');
  }
  return {
    kind: 'link',
    href: url.href,
    host: web ? url.host : url.href.slice(url.protocol.length).split('?')[0] ?? '',
    warnings,
  };
}
