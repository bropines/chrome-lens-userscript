import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { opensUnseen, readCode } from '../src/qr.js';
import { LOOKUP, slimJsQR } from '../scripts/slim-jsqr.js';

describe('what a code says', () => {
  test('an address opens, and is shown as it will open', () => {
    expect(readCode('https://example.org/a?b=1')).toEqual({
      kind: 'link',
      href: 'https://example.org/a?b=1',
      host: 'example.org',
      warnings: [],
    });
    expect(readCode('  HTTPS://Example.org  ')).toMatchObject({ kind: 'link', href: 'https://example.org/' });
  });

  test('a bare host is read the way a person reads a poster', () => {
    expect(readCode('www.example.org/menu')).toMatchObject({ kind: 'link', href: 'https://www.example.org/menu' });
    expect(readCode('example.org:8080/x')).toMatchObject({ kind: 'link', href: 'https://example.org:8080/x' });
    // A word with a dot in a sentence is not an address.
    expect(readCode('see example.org today').kind).toBe('text');
    expect(readCode('3.14').kind).toBe('text');
  });

  test('schemes that only start a message or a call open; the rest are copied', () => {
    expect(readCode('mailto:someone@example.org')).toMatchObject({ kind: 'link', host: 'someone@example.org' });
    expect(readCode('tel:+15551234567')).toMatchObject({ kind: 'link', href: 'tel:+15551234567' });
    for (const raw of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,<b>x</b>', 'intent://scan/#Intent;scheme=zxing;end', 'file:///etc/passwd', 'tg://resolve?domain=x']) {
      const reading = readCode(raw);
      expect(`${raw}: ${reading.kind}`).toBe(`${raw}: text`);
      expect(reading.kind === 'text' && reading.scheme).toBeTruthy();
    }
  });

  test('what deserves a second look about an address', () => {
    expect(readCode('https://bank.example@evil.example/')).toMatchObject({ host: 'evil.example', warnings: ['credentials'] });
    expect(readCode('https://аpple.com/')).toMatchObject({ warnings: ['punycode'] });
    expect(readCode('http://192.168.0.1/admin')).toMatchObject({ warnings: ['ip', 'insecure'] });
    expect(readCode('https://[::1]/')).toMatchObject({ warnings: ['ip'] });
  });

  test('Wi-Fi, with its escapes', () => {
    expect(readCode('WIFI:T:WPA;S:Home \\;Net;P:pa\\:ss\\\\w;H:true;;')).toEqual({
      kind: 'wifi',
      ssid: 'Home ;Net',
      password: 'pa:ss\\w',
      security: 'WPA',
      hidden: true,
    });
    expect(readCode('WIFI:S:Cafe;;')).toEqual({ kind: 'wifi', ssid: 'Cafe', password: '', security: 'nopass', hidden: false });
  });

  test('anything else is text', () => {
    expect(readCode('BEGIN:VCARD\nFN:Someone\nEND:VCARD')).toEqual({ kind: 'text', text: 'BEGIN:VCARD\nFN:Someone\nEND:VCARD' });
    expect(readCode('https://example.org/\nand more').kind).toBe('text');
  });
});

describe('what may open without being seen', () => {
  test('a plain web address, and nothing the card would warn about', () => {
    expect(opensUnseen(readCode('https://example.org/a'))).toBe(true);
    expect(opensUnseen(readCode('www.example.org'))).toBe(true);
    for (const raw of [
      'http://example.org/', 'https://xn--pple-43d.com/', 'https://bank.example@evil.example/', 'https://10.0.0.1/',
      'mailto:a@example.org', 'tel:+1555', 'javascript:alert(1)', 'WIFI:S:x;;', 'plain words',
    ]) {
      expect(`${raw}: ${opensUnseen(readCode(raw))}`).toBe(`${raw}: false`);
    }
  });
});

describe('jsQR without its table', () => {
  const PATH = new URL('../node_modules/jsqr/dist/jsQR.js', import.meta.url);
  const original = readFileSync(PATH, 'utf8');

  test('the browser decoder answers what every two-byte entry of the table did', () => {
    const start = original.indexOf('exports.shiftJISTable = {');
    const table = original.slice(start, original.indexOf('\n};\n', start));
    const exports: { shiftJISTable?: Record<number, number | undefined> } = {};
    new Function('exports', LOOKUP)(exports);
    let checked = 0;
    for (const match of table.matchAll(/0x([0-9A-F]+): 0x([0-9A-F]+)/g)) {
      const code = Number.parseInt(match[1] ?? '', 16);
      // Kanji mode only ever looks up two bytes.
      if (code < 0x100) continue;
      checked += 1;
      expect(`${match[1]} ${exports.shiftJISTable?.[code]?.toString(16)}`).toBe(
        `${match[1]} ${Number.parseInt(match[2] ?? '', 16).toString(16)}`
      );
    }
    expect(checked).toBeGreaterThan(6800);
  });

  // Made with the `qrcode` package: one in kanji mode, which is the mode the
  // table is for, and one ordinary address.
  const KANJI = ['#######..#.##.#######', '#.....#.##.#..#.....#', '#.###.#.##..#.#.###.#', '#.###.#..#.#..#.###.#', '#.###.#.#...#.#.###.#', '#.....#.#..##.#.....#', '#######.#.#.#.#######', '........#####........', '##.#..##.##...###.##.', '#####..#.#....#..#...', '#.##..##.##.##...#...', '#..#.#...###.....##.#', '.#..#.#.#...#.#.##..#', '........#..#...##.###', '#######.###..#.#.#.#.', '#.....#..#####.##.#.#', '#.###.#...##..#######', '#.###.#.##.#...#...##', '#.###.#...#.#...###.#', '#.....#.###..####.#..', '#######.##.##..##.#.#'];
  const URL_CODE = ['#######..#..#..#..#######', '#.....#.#..###.#..#.....#', '#.###.#.#####..#..#.###.#', '#.###.#..###..#...#.###.#', '#.###.#.#....####.#.###.#', '#.....#.##.#...#..#.....#', '#######.#.#.#.#.#.#######', '........##..#.#..........', '##.#..##..#..#.##.###.##.', '##..##....##......#.....#', '####..#..##.....#...#..##', '.#...#.##....#.##...#....', '.#.#####....##..###..#.##', '..#..#..#####....###.##.#', '#.#.###.##..#...#####.#.#', '.#####..#...#####...#..#.', '##..###.#.###.#########..', '........#......##...##..#', '#######.#.#..#.##.#.##.##', '#.....#...##..#.#...###..', '#.###.#....#.##.######.#.', '#.###.#.#.#..#.#...####..', '#.###.#..#....#....##.#.#', '#.....#.#...###.###..#...', '#######.##.#.#######...##'];

  /** The matrix as RGBA, four pixels a module and four modules of quiet zone. */
  function pixels(rows: string[]): { data: Uint8ClampedArray; width: number; height: number } {
    const scale = 4;
    const side = (rows.length + 8) * scale;
    const data = new Uint8ClampedArray(side * side * 4).fill(255);
    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell !== '#') return;
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const at = (((y + 4) * scale + dy) * side + (x + 4) * scale + dx) * 4;
            data[at] = data[at + 1] = data[at + 2] = 0;
          }
        }
      });
    });
    return { data, width: side, height: side };
  }

  test('the bundle as built still reads kanji and addresses', () => {
    const plugin = slimJsQR();
    const transform = plugin.transform as (this: unknown, code: string, id: string) => { code: string } | null;
    const built = transform.call({ error: (message: string) => { throw new Error(message); } }, original, PATH.pathname);
    expect(built).not.toBeNull();
    // What it was made for: the table is gone.
    expect(built!.code.length).toBeLessThan(original.length - 130_000);
    const module = { exports: {} as unknown };
    new Function('module', 'exports', built!.code)(module, module.exports);
    const jsQR = module.exports as (data: Uint8ClampedArray, w: number, h: number) => { data: string } | null;
    const kanji = pixels(KANJI);
    expect(jsQR(kanji.data, kanji.width, kanji.height)?.data).toBe('日本語');
    const url = pixels(URL_CODE);
    expect(jsQR(url.data, url.width, url.height)?.data).toBe('https://example.org/a?b=1');
  });

  test('a jsQR that moved its table fails the build instead of shipping it', () => {
    const plugin = slimJsQR();
    const transform = plugin.transform as (this: unknown, code: string, id: string) => unknown;
    expect(() =>
      transform.call({ error: (message: string) => { throw new Error(message); } }, 'module.exports = 1;', '/x/jsqr/dist/jsQR.js')
    ).toThrow(/Shift-JIS/);
  });
});
