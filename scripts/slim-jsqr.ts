/**
 * jsQR without its Shift-JIS table, at build time.
 *
 * jsQR 1.4.0 is 257 kB as published, and 140 kB of that is one object literal
 * mapping Shift-JIS to Unicode for the QR "kanji" mode - a mode almost no code
 * outside Japan uses, carried by every page load of a script that is not
 * minified (it is read by people reviewing what they install). The browser
 * already has the same table: `TextDecoder('shift_jis')` is in the Encoding
 * Standard every engine implements. So the literal is replaced by a lookup
 * that asks it, on the rare code that needs it.
 *
 * Matched against the exact text of the published file. If an update changes
 * it, the build fails rather than silently shipping the table again or, worse,
 * a jsQR with no kanji at all.
 */

import type { Plugin } from 'vite';

const OPENING = 'exports.shiftJISTable = {';

/** Two Shift-JIS bytes in, one code point out - what the table answered. */
export const LOOKUP = `exports.shiftJISTable = (function () {
    // Replaced at build time by scripts/slim-jsqr.ts: the browser's decoder
    // instead of a 140 kB literal of the same table.
    var decoder = null;
    // Where the Encoding Standard follows Microsoft's mapping and jsQR's
    // table followed JIS; checked against the table in test/qr.test.ts.
    var jis = { 0x815F: 0x005C, 0x8160: 0x301C, 0x8161: 0x2016, 0x817C: 0x2212, 0x8191: 0x00A2, 0x8192: 0x00A3, 0x81CA: 0x00AC };
    var read = function (code) {
        if (jis[code] !== undefined) return jis[code];
        try {
            decoder = decoder || new TextDecoder("shift_jis");
            var bytes = code > 0xFF ? [code >> 8, code & 0xFF] : [code];
            var text = decoder.decode(new Uint8Array(bytes));
            return text && text !== "\\uFFFD" ? text.codePointAt(0) : undefined;
        }
        catch (_a) {
            return undefined;
        }
    };
    return new Proxy({}, { get: function (_t, key) { return typeof key === "string" ? read(Number(key)) : undefined; } });
})();`;

export function slimJsQR(): Plugin {
  return {
    name: 'slim-jsqr',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]jsqr[\\/]dist[\\/]jsQR\.js$/.test(id)) return null;
      const start = code.indexOf(OPENING);
      const end = start < 0 ? -1 : code.indexOf('\n};\n', start);
      if (start < 0 || end < 0) {
        this.error('slim-jsqr: the Shift-JIS table is not where jsQR 1.4.0 had it; check the update');
      }
      const banner = '/* jsQR 1.4.0 - Apache-2.0 - https://github.com/cozmo/jsQR */\n';
      return { code: banner + code.slice(0, start) + LOOKUP + code.slice(end + 3), map: null };
    },
  };
}
