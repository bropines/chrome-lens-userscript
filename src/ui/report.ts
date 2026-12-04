import { t } from '../i18n/index.js';
import { relabel, uiButton } from './kit.js';
import { uiRoot } from './root.js';

/**
 * A panel for text the user needs to get off the phone.
 *
 * Selecting text out of a shadow root on a touch screen is a fight, so the
 * report comes with a button that copies the whole thing.
 */

let panel: HTMLDivElement | null = null;
let body: HTMLPreElement | null = null;
let onSettings: (() => void) | null = null;

/**
 * What the report's Settings button does.
 *
 * Registered rather than imported so this module stays a panel and not a menu.
 * It matters because the report is reachable when nothing else is: if the
 * button never appeared, the gear did not either, and settings would otherwise
 * be out of reach on the one device where that happens.
 */
export function onReportSettings(open: () => void): void {
  onSettings = open;
}

export function closeReport(): void {
  panel?.remove();
  panel = null;
  body = null;
}

export function openReport(text: string): void {
  if (body) {
    body.textContent = text;
    return;
  }

  const backdrop = document.createElement('div');
  backdrop.className = 'lt-panel-backdrop';
  // Built node by node, and every word as text: a translation is a file from
  // the network, and nothing in it is allowed to be an element.
  const dialog = document.createElement('div');
  dialog.className = 'lt-panel lt-panel-report';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-label', t('report.aria'));
  const head = document.createElement('header');
  head.className = 'lt-panel-head';
  const title = document.createElement('strong');
  title.textContent = t('report.title');
  const acting = (node: HTMLElement, act: string): HTMLElement => {
    node.dataset['act'] = act;
    return node;
  };
  head.append(title, acting(uiButton('', { variant: 'ghost', size: 'icon', icon: 'close', name: t('report.close') }), 'close'));
  const pre = document.createElement('pre');
  pre.className = 'lt-report';
  const foot = document.createElement('footer');
  foot.className = 'lt-panel-foot';
  const spacer = document.createElement('span');
  spacer.className = 'lt-spacer';
  foot.append(
    acting(uiButton(t('report.settings'), { variant: 'ghost' }), 'settings'),
    spacer,
    acting(uiButton(t('report.copy'), { variant: 'ghost', icon: 'copy' }), 'copy'),
    acting(uiButton(t('report.close'), { variant: 'default' }), 'close')
  );
  dialog.append(head, pre, foot);
  backdrop.appendChild(dialog);
  panel = backdrop;
  body = pre;
  body.textContent = text;

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) return closeReport();
    // An icon inside a button is what the click lands on, not the button.
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!target) return undefined;

    const action = target.dataset['act'];
    if (action === 'close') return closeReport();
    if (action === 'settings') {
      closeReport();
      onSettings?.();
      return undefined;
    }
    if (action === 'copy' && body) {
      const report = body.textContent ?? '';
      // The clipboard API needs a secure context and a permission the page may
      // not have; a selection is something the user can always act on.
      void navigator.clipboard?.writeText(report).then(
        () => {
          relabel(target, t('report.copied'));
          window.setTimeout(() => relabel(target, t('report.copy')), 1500);
        },
        () => {
          const range = document.createRange();
          range.selectNodeContents(body as Node);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
          relabel(target, t('report.selected'));
        }
      );
    }
    return undefined;
  });

  uiRoot().appendChild(backdrop);
}
