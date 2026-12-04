import { ACCENTS, PRESETS, applyAccent, applyPalette, button as kitButton, configureKit, isDarkPalette, mountKitStyles } from 'userscript-ui-kit';
import type { ButtonOptions, ButtonVariant } from 'userscript-ui-kit';
import { t } from '../i18n/index.js';
import { iconNode, isIconName } from './icons.js';
import type { IconName } from './icons.js';

/**
 * userscript-ui-kit, set up on our shadow root.
 *
 * The kit is shared with kemono-download-button and BetterFanbox. It draws
 * into the root `uiRoot` made, never a host of its own, and with our prefix,
 * so its classes are `lt-ui-*` and its tokens `--lt-*` - which do not collide
 * with anything of ours, since our own tokens have no prefix.
 *
 * **Its sheet goes in first.** Its reset is `:host *`, one class strong, the
 * same as most of our rules; whichever sheet comes later wins a tie, and ours
 * must, or `border-width: 0` from the reset takes the border off every control
 * of ours that is not a kit one. `mountKitStyles` appends, so it is called
 * before our sheet is adopted, and the kit writes its later CSS into the same
 * constructed sheet in place.
 *
 * The colours are the kit's too: our stylesheet's names (`--background`,
 * `--primary`, ...) are only aliases of its tokens, and `applyKitLook` picks
 * the theme, palette and accent.
 */
export function setUpKit(root: () => ShadowRoot, shadow: ShadowRoot): void {
  configureKit({
    prefix: 'lt',
    root,
    icons: (name, className) => (isIconName(name) ? iconNode(name, 16, className) : null),
    strings: {
      close: () => t('panel.close'),
      dismiss: () => t('toast.dismiss'),
      search: () => t('kit.search'),
      noResults: () => t('kit.noResults'),
      notifications: () => t('kit.notifications'),
      colorShade: () => t('kit.colorShade'),
      colorHue: () => t('kit.colorHue'),
      colorPick: () => t('kit.colorPick'),
      preview: () => t('kit.preview'),
    },
    // `placeHost` in root.ts already moves our host into a fullscreen element.
    followFullscreen: false,
  });
  mountKitStyles(shadow);
}

/** The kit's palettes we offer. Its own 'dark' preset is left out: 'dark' here is its zinc theme. */
export const PALETTES = PRESETS.filter((preset) => preset.id !== 'dark');

/**
 * Light or dark, a palette, and an accent, on the host.
 *
 * A theme is the kit's stylesheet keyed on `data-theme` ('system' follows the
 * OS); a palette is its tokens written inline through the CSSOM, which a page's
 * CSP does not govern, with `data-theme` still set to the side it is on. An
 * accent goes on last, over either - the kit orders its channels so an accent
 * always wins over a palette. `data-accent` stays as a marker for the one rule
 * of ours that cares whether there is one (the main button over a picture).
 */
export function applyKitLook(host: HTMLElement, theme: unknown, accent: unknown): void {
  const palette = PALETTES.find((preset) => preset.id === theme) ?? null;
  applyPalette(host, palette);
  const side = palette ? (isDarkPalette(palette) ? 'dark' : 'light') : theme === 'light' || theme === 'dark' ? theme : 'system';
  host.dataset['theme'] = side;
  // The host carries `all: initial !important`, which outranks a plain inline
  // colour-scheme; native scrollbars and form parts read it.
  if (side === 'system') host.style.removeProperty('color-scheme');
  else host.style.setProperty('color-scheme', side, 'important');
  const hex = typeof accent === 'string' ? ACCENTS[accent] : undefined;
  applyAccent(host, hex ?? null, side === 'light' ? '#71717a' : '#a1a1aa');
  if (hex) host.dataset['accent'] = String(accent);
  else delete host.dataset['accent'];
}

export interface UiButtonOptions {
  variant?: ButtonVariant;
  size?: 'sm' | 'icon' | 'default';
  icon?: IconName;
  /** Said by a screen reader and shown on hover, for a button that is only an icon. */
  name?: string;
  className?: string;
}

function common(options: UiButtonOptions): Omit<ButtonOptions, 'label'> {
  return {
    variant: options.variant ?? 'outline',
    size: options.size ?? 'default',
    ...(options.icon ? { icon: iconNode(options.icon, 16) } : {}),
    ...(options.name ? { ariaLabel: options.name, title: options.name } : {}),
    ...(options.className ? { className: options.className } : {}),
  };
}

/** A kit button with one of our icons. Words go in as text. */
export function uiButton(label: string, options: UiButtonOptions = {}): HTMLButtonElement {
  return kitButton({ label, ...common(options) });
}

/**
 * A kit button that is a real link, opened in a new tab with no opener and no
 * Referer - the one way of opening a tab no popup blocker or phone host gets
 * in the way of.
 */
export function uiLink(label: string, href: string, options: UiButtonOptions = {}): HTMLAnchorElement {
  const link = kitButton({ label, href, target: '_blank', ...common({ variant: 'default', ...options }) });
  link.rel = 'noopener noreferrer';
  return link;
}

/** Put a button's words back, keeping its icon: for labels that change ("Copied"). */
export function relabel(node: HTMLElement, label: string): void {
  const words = node.querySelector(':scope > span');
  if (words) words.textContent = label;
  else node.append(Object.assign(document.createElement('span'), { textContent: label }));
}
