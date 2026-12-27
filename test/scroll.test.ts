import { expect, test } from 'bun:test';
import { scrollWheel } from '../src/ui/scroll.js';

function surface() {
  return { scrollTop: 100, scrollHeight: 600, clientHeight: 200, parentElement: null };
}

function wheel(target: object, options: Partial<WheelEvent> = {}): boolean {
  let prevented = false;
  const event = {
    target, deltaY: 40, deltaMode: 0, cancelable: true,
    preventDefault: () => { prevented = true; },
    ...options,
  };
  scrollWheel(event as WheelEvent);
  return prevented;
}

test('the list scrolls from the search or an option, even after page cancellation', () => {
  const list = surface();
  const popup = { querySelector: () => list };
  const child = { closest: () => popup };
  expect(wheel(child)).toBe(true);
  expect(list.scrollTop).toBe(140);
  expect(wheel(child, { defaultPrevented: true, deltaY: -10 })).toBe(true);
  expect(list.scrollTop).toBe(130);
  expect(wheel(child, { deltaMode: 2, deltaY: 1 })).toBe(true);
  expect(list.scrollTop).toBe(330);
});

test('leave zoom, horizontal gestures, non-cancellable events and short lists alone', () => {
  const list = surface();
  const child = { closest: () => ({ querySelector: () => list }) };
  for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { deltaY: 0 }, { cancelable: false }]) {
    expect(wheel(child, options)).toBe(false);
  }
  list.scrollHeight = list.clientHeight;
  expect(wheel(child)).toBe(false);
  expect(list.scrollTop).toBe(100);
});

test('other panels keep native scrolling unless the page disabled it', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'getComputedStyle');
  Object.defineProperty(globalThis, 'getComputedStyle', {
    configurable: true, value: () => ({ overflowY: 'auto', lineHeight: '18px' }),
  });
  try {
    const parent = surface();
    const child = { closest: () => null, scrollHeight: 20, clientHeight: 20, parentElement: parent };
    expect(wheel(child)).toBe(false);
    expect(parent.scrollTop).toBe(100);
    expect(wheel(child, { defaultPrevented: true, deltaMode: 1, deltaY: 3 })).toBe(true);
    expect(parent.scrollTop).toBe(154);
  } finally {
    if (saved) Object.defineProperty(globalThis, 'getComputedStyle', saved);
    else Reflect.deleteProperty(globalThis, 'getComputedStyle');
  }
});
