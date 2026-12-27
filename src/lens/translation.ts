import type { LensOptions, LensResult } from '../types.js';

/** Blank pictures are cacheable. OCR alone is useful for copying, but cannot satisfy a translation. */
export function ocrOnly(result: LensResult): boolean {
  return !result.blocks.length && result.ocr.some((paragraph) => paragraph.lines.length > 0);
}

/** Retry auto-detection once on the same encoded image. Never replace useful OCR with a failed retry. */
export async function askSingle(
  options: LensOptions,
  send: (options: LensOptions) => Promise<LensResult>,
  mayRetry?: () => boolean
): Promise<LensResult> {
  const first = await send(options);
  if (options.sourceLang || !ocrOnly(first)) return first;
  const language = first.contentLanguage.trim();
  if (!/^(?:[a-z]{2}|fil)(?:-[a-z0-9]+)*$/i.test(language)) return first;
  const base = (tag: string) => tag.toLowerCase().split('-')[0];
  if (base(language) === base(options.targetLang) || (mayRetry && !mayRetry())) return first;

  try {
    const second = await send({ ...options, sourceLang: language, ocrLang: options.ocrLang || language });
    return second.blocks.length ? second : first;
  } catch {
    return first;
  }
}
