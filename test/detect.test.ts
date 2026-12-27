import { expect, test } from 'bun:test';
import { isBigEnough, targetFromEvent } from '../src/detect.js';
import type { Target } from '../src/detect.js';

function picture(w: number, h: number, style = {}): Target {
  const element = {
    nodeType: 1, tagName: 'IMG', naturalWidth: w, naturalHeight: h, style,
    getBoundingClientRect: () => ({ width: 100, height: 100 }),
  } as unknown as HTMLElement;
  return { element, kind: 'img', pointable: true, url: 'picture' };
}

test('the threshold sees through padding, enlarged icons and letterboxing', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: { getComputedStyle: (el: HTMLElement) => el.style },
  });
  try {
    const icon = picture(20, 20);
    expect(isBigEnough(icon, 50)).toBe(false);
    expect(isBigEnough(icon, 20)).toBe(true);
    expect(isBigEnough(picture(512, 512, { paddingLeft: '40px', paddingRight: '40px' }), 50)).toBe(false);
    expect(isBigEnough(picture(400, 80, { objectFit: 'contain' }), 50)).toBe(false);
    expect(isBigEnough(picture(400, 80, { objectFit: 'cover' }), 50)).toBe(true);
    expect(isBigEnough(picture(0, 0), 50)).toBe(true);
    const event = new Event('mouseover');
    event.composedPath = () => [icon.element, picture(200, 200).element];
    expect(targetFromEvent(event, 50, () => false)).toBeNull();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
