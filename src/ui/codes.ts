/**
 * What a scanned code says, as a card along the bottom of the screen.
 *
 * Everything in it is somebody else's text, so it goes in as `textContent`
 * and nothing acts on it unasked. An address is opened by a real anchor the
 * person presses - the one way of opening a tab no phone host or popup blocker
 * gets in the way of - and only for the schemes `readCode` allows; the rest is
 * shown whole and copied.
 */

import type { Found, Reading } from '../qr.js';
import { readCode } from '../qr.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';

export interface CodeActions {
  copy(text: string): Promise<boolean>;
  close(): void;
}

/** More than this many codes in one picture is a sheet of them; the first few are enough. */
const MOST = 4;

function line(className: string, text: string): HTMLDivElement {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = text;
  return element;
}

function copyButton(label: string, text: string, actions: CodeActions, shown: HTMLElement, primary = false): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = primary ? 'lt-btn lt-primary' : 'lt-btn';
  const reset = (words: string): void => {
    button.innerHTML = icon('copy', 16);
    button.append(words);
  };
  reset(label);
  let timer = 0;
  button.addEventListener('click', () => {
    void actions.copy(text).then((done) => {
      window.clearTimeout(timer);
      if (done) {
        reset(t('qr.copied'));
        timer = window.setTimeout(() => reset(label), 1500);
        return;
      }
      // Leave it selected, so a long press or Ctrl+C still gets it.
      reset(t('qr.copyFailed'));
      const range = document.createRange();
      range.selectNodeContents(shown);
      const selection = shown.ownerDocument.defaultView?.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
  });
  return button;
}

function card(reading: Reading, raw: string, actions: CodeActions): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'lt-code';
  const buttons = document.createElement('div');
  buttons.className = 'lt-code-actions';

  if (reading.kind === 'link') {
    box.appendChild(line('lt-code-host', reading.host));
    const full = line('lt-code-text', reading.href);
    box.appendChild(full);
    for (const warning of reading.warnings) box.appendChild(line('lt-code-warn', t(`qr.warn.${warning}`)));
    const open = document.createElement('a');
    open.className = 'lt-btn lt-primary';
    open.href = reading.href;
    open.target = '_blank';
    // No opener to reach back through, and no Referer naming the page.
    open.rel = 'noopener noreferrer';
    open.innerHTML = icon('external', 16);
    open.append(t('qr.open'));
    open.addEventListener('click', () => actions.close());
    buttons.append(open, copyButton(t('qr.copy'), reading.href, actions, full));
  } else if (reading.kind === 'wifi') {
    const name = line('lt-code-host', t('qr.wifi', { name: reading.ssid }));
    box.appendChild(name);
    if (reading.password) {
      const secret = line('lt-code-text', t('qr.password', { password: reading.password }));
      box.appendChild(secret);
      buttons.appendChild(copyButton(t('qr.copyPassword'), reading.password, actions, secret, true));
    }
    buttons.appendChild(copyButton(t('qr.copyName'), reading.ssid, actions, name));
  } else {
    const text = line('lt-code-text lt-code-long', raw);
    box.appendChild(text);
    if (reading.scheme) box.appendChild(line('lt-code-warn', t('qr.notOpened', { scheme: reading.scheme })));
    buttons.appendChild(copyButton(t('qr.copy'), raw, actions, text, true));
  }
  box.appendChild(buttons);
  return box;
}

/** Fill `box` with a card per code and a way to close them. */
export function fillCodes(box: HTMLElement, found: readonly Found[], actions: CodeActions): void {
  box.textContent = '';
  const list = document.createElement('div');
  list.className = 'lt-codes-list';
  for (const code of found.slice(0, MOST)) list.appendChild(card(readCode(code.text), code.text, actions));
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lt-btn lt-ghost lt-square lt-codes-close';
  close.setAttribute('aria-label', t('toast.dismiss'));
  close.innerHTML = icon('close', 16);
  close.addEventListener('click', () => actions.close());
  box.append(list, close);
}
