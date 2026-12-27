import { expect, test } from 'bun:test';
import { askSingle } from '../src/lens/translation.js';
import type { LensOptions, LensResult } from '../src/types.js';

const options = { targetLang: 'ru', sourceLang: '', ocrLang: '' } as LensOptions;
const first: LensResult = {
  contentLanguage: 'ja',
  blocks: [],
  ocr: [{ writingDirection: 0, geometry: null, lines: [{ text: '字', words: [], geometry: null }] }],
};
const translated = { ...first, blocks: [{ translation: 'знак' }] } as LensResult;

test('one retry uses the detected language without changing the original options', async () => {
  const calls: LensOptions[] = [];
  const result = await askSingle(options, async (request) => {
    calls.push(request);
    return calls.length === 1 ? first : translated;
  });
  expect(result).toBe(translated);
  expect(calls).toEqual([options, { ...options, sourceLang: 'ja', ocrLang: 'ja' }]);
  expect(options.sourceLang).toBe('');
});

test('no retry for translated, blank, unknown, same language, explicit source or exhausted budget', async () => {
  for (const response of [translated, { ...first, ocr: [] }, ...['', 'und', 'auto', 'RU-ru'].map(
    (contentLanguage) => ({ ...first, contentLanguage })
  )]) {
    let count = 0;
    await askSingle(options, async () => { count++; return response; });
    expect(count).toBe(1);
  }
  for (const sourceLang of ['en', '']) {
    let count = 0;
    await askSingle({ ...options, sourceLang }, async () => { count++; return first; }, () => !!sourceLang);
    expect(count).toBe(1);
  }
});

test('a failed or untranslated retry preserves OCR and never loops', async () => {
  for (const retry of [first, { ...first, ocr: [] }, null]) {
    let count = 0;
    const result = await askSingle({ ...options, ocrLang: 'en' }, async (request) => {
      expect(request.ocrLang).toBe('en');
      if (++count === 1) return first;
      if (!retry) throw new Error('offline');
      return retry;
    });
    expect(count).toBe(2);
    expect(result).toBe(first);
  }
});
