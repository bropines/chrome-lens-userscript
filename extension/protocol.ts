/**
 * What the content script and the background say to each other.
 *
 * Extension messaging is JSON in Chrome (Firefox clones, but JSON is what
 * both agree on), so bytes travel as base64 both ways. A picture of a few
 * megabytes is a few more as base64, far under the 64 MB a message may hold.
 */

/** One privileged request, sent over a port named `XHR_PORT`. */
export interface XhrRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  /** The body: base64 of the bytes, or text as it is. */
  body?: { base64: string } | { text: string };
  /** Send the user's cookies for the URL's site (an <img> would). */
  withCookies: boolean;
  timeoutMs: number;
}

/** The answer, or why there was none. A status is an answer, whatever it is. */
export type XhrResponse =
  | { kind: 'response'; status: number; statusText: string; headers: string; finalUrl: string; base64: string }
  | { kind: 'timeout' }
  | { kind: 'error'; message: string };

export const XHR_PORT = 'lt-xhr';

/** One-off messages from a content script. */
export type ToBackground =
  | { type: 'open-tab'; url: string; background: boolean }
  | { type: 'menu'; labels: string[] };

/**
 * One-off messages to a content script: run the command at this position.
 * By position, not label: every tab registers the same commands in the same
 * order, but each in the language it happens to show.
 */
export interface ToContent {
  type: 'command';
  index: number;
}

/** What a command's label is prefixed with, which the toolbar menu does not need. */
export const MENU_PREFIX = 'Lens Translate: ';

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  // In slices: String.fromCharCode with a spread of a whole picture overflows the stack.
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
