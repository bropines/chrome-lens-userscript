import {
  ACCENTS,
  button as kitButton,
  checkbox as kitCheckbox,
  colorDot,
  colorPicker,
  combobox,
  getComboboxValue,
  getTilesValue,
  input as kitInput,
  isSwitchOn,
  optionTiles,
  schematic as kitSchematic,
  segmented,
  select as kitSelect,
  slider,
  splitSwatch,
  switchControl,
} from 'pinus-ui-kit';
import type { ButtonVariant } from 'pinus-ui-kit';
import { cacheStats } from '../cache.js';
import { hostFacts, panelCommands } from '../gm.js';
import { storedStats } from '../store.js';
import { onLocaleChange, t, useLanguage } from '../i18n/index.js';
import type { Key } from '../i18n/index.js';
import {
  DEFAULTS,
  FIELDS,
  TABS,
  formPatch,
  exportSettings,
  fieldChoices,
  fieldHint,
  fieldLabel,
  fieldMatches,
  getSettings,
  importSettings,
  saveSettings,
  settingsDiffer,
  shown,
} from '../settings.js';
import type { Field, FormValue, Tab } from '../settings.js';
import { hostOf, setSiteMode, siteRules } from '../sites.js';
import type { SiteMode } from '../sites.js';
import type { Settings } from '../types.js';
import { VERSION } from '../version.js';
import { moveButton, parseButtons, placeButton, serializeButtons, togglePinned } from './buttons.js';
import type { ButtonEntry, ButtonId } from './buttons.js';
import { iconNode } from './icons.js';
import type { IconName } from './icons.js';
import { PALETTES } from './kit.js';
import { isCompact } from './menu.js';
import { createPreview } from './preview.js';
import { applyLook, applyPopupOpacity, uiRoot } from './root.js';
import { SCHEMATIC_H, SCHEMATIC_W, hasSchematic, schematic } from './schematics.js';
import { chordFromEvent, formatChord, serializeChord } from './shortcuts.js';

/** What the window needs from the front end that opened it. */
export interface SettingsContext {
  onSaved(settings: Settings): void;
  /** What this site is set to, and a way to change it at once. */
  site(): SiteMode;
  setSite(mode: SiteMode): void;
}

const REPO = 'https://github.com/bropines/chrome-lens-userscript';

/** The icon each button of the row is drawn with, here and over the picture. */
export const BUTTON_ICONS: Record<ButtonId, IconName> = {
  translate: 'translate',
  search: 'search',
  ask: 'sparkles',
  area: 'area',
  objects: 'objects',
  text: 'text',
  qr: 'qr',
  copy: 'copy',
  edit: 'edit',
  settings: 'settings',
  menu: 'more',
};

let panel: HTMLDivElement | null = null;
/** Set while the window is open: ask it to close, minding unsaved changes. */
let requestClose: (() => void) | null = null;
let stopListening: (() => void) | null = null;
/** A shortcut field is waiting for keys, and Escape belongs to it. */
let recording = false;

/**
 * A live sample of the outline.
 *
 * The number on its own says nothing - the point of the outline is legibility
 * over the residue the server's inpainting leaves behind, so the preview draws
 * that residue and the text on top of it.
 */
function drawOutlinePreview(canvas: HTMLCanvasElement, scale: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height } = canvas;
  const size = 22;
  ctx.clearRect(0, 0, width, height);

  // Both polarities, because the answer differs: a dark bubble means light text
  // outlined in dark, and an outline tuned on a white page can swallow the text
  // whole on a black one.
  const halves = [
    { x: 0, bg: '#f2f0ea', fg: '#141414', label: 'light' },
    { x: width / 2, bg: '#141414', fg: '#f4f4f4', label: 'dark' },
  ];

  for (const half of halves) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(half.x, 0, width / 2, height);
    ctx.clip();

    ctx.fillStyle = half.bg;
    ctx.fillRect(half.x, 0, width / 2, height);

    // Stand-in for leftover glyph edges: what the outline has to survive.
    ctx.strokeStyle = half.fg;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i += 1) {
      const x = half.x + 6 + ((i * 41) % (width / 2 - 14));
      const y = 8 + ((i * 29) % (height - 18));
      ctx.strokeRect(x, y, 9, 13);
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 4);
      ctx.lineTo(x + 7, y + 10);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.font = `${size}px system-ui, -apple-system, sans-serif`;
    ctx.textBaseline = 'middle';
    // A sample of a script, not a message: it is the same in every language.
    const sample = half.label === 'light' ? 'Пример текста' : 'sample text';
    const x = half.x + (width / 2 - ctx.measureText(sample).width) / 2;
    const y = height / 2;

    // Same stroke the renderer uses, so the sample is the real thing.
    const outline = size * 0.02 * 2 * scale;
    if (outline > 0) {
      ctx.strokeStyle = half.bg;
      ctx.lineWidth = outline * 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;
      ctx.strokeText(sample, x, y);
    }
    ctx.fillStyle = half.fg;
    ctx.fillText(sample, x, y);
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(128,128,128,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(className: string, text: string, act?: string): HTMLButtonElement {
  const element = el('button', className, text);
  element.type = 'button';
  if (act) element.dataset['act'] = act;
  return element;
}

interface ActionOptions {
  variant?: ButtonVariant;
  act?: string;
  icon?: IconName;
  size?: 'sm' | 'icon' | 'default';
  /** Said by a screen reader and shown on hover, for a button that is only an icon. */
  name?: string;
  className?: string;
}

/** A kit button, carrying the `data-act` the window's one click listener reads. */
function action(label: string, options: ActionOptions = {}): HTMLButtonElement {
  const node = kitButton({
    label,
    variant: options.variant ?? 'outline',
    size: options.size ?? 'default',
    ...(options.icon ? { icon: iconNode(options.icon, 16) } : {}),
    ...(options.name ? { ariaLabel: options.name, title: options.name } : {}),
    ...(options.className ? { className: options.className } : {}),
  });
  if (options.act) node.dataset['act'] = options.act;
  return node;
}

/**
 * Tell the form a value was changed by something other than typing in it.
 *
 * Both events: `input` is what marks the form dirty and redraws the preview,
 * `change` is what the few fields that redraw the window (the interface, the
 * language) listen for. A switch, the tiles and the language list are buttons,
 * which fire neither by themselves.
 */
const changed = (control: HTMLElement): void => {
  control.dispatchEvent(new Event('input', { bubbles: true }));
  control.dispatchEvent(new Event('change', { bubbles: true }));
};

/** Our schematic tones keep their own classes, so the theme colours them as before. */
const toneClass = (tone: string): string => `lt-sch-${tone}`;

/** A choice as tiles, with a small picture of each where there is one. */
function buildTiles(field: Field, settings: Settings): HTMLElement {
  const pictured = hasSchematic(field.key);
  const group = optionTiles({
    ariaLabel: fieldLabel(field),
    value: String(settings[field.key]),
    key: field.key,
    minWidth: pictured ? 104 : 128,
    ...(pictured ? { sampleHeight: 40 } : {}),
    options: fieldChoices(field).map(([value, label]) => ({
      value,
      label,
      ...(pictured
        ? {
            preview: () =>
              kitSchematic(schematic(field.key, value), { width: SCHEMATIC_W, height: SCHEMATIC_H, toneClass }),
          }
        : {}),
    })),
    onChange: () => changed(group),
  });
  return group;
}

/**
 * More than this many choices and tiles stop being a glance; a list it is.
 * Languages are a list with a search whatever their number.
 */
const MOST_TILES = 4;

function buildChoice(field: Field, settings: Settings): HTMLElement {
  const value = String(settings[field.key]);
  if (field.choices) {
    const list = combobox({
      ariaLabel: fieldLabel(field),
      value,
      key: field.key,
      options: field.choices().map(([code, label]) => ({ value: code, label, keywords: code })),
      onChange: () => changed(list),
    });
    return list;
  }
  if (hasSchematic(field.key) || (field.options?.length ?? 0) <= MOST_TILES) return buildTiles(field, settings);
  const select = kitSelect({
    value,
    ariaLabel: fieldLabel(field),
    options: fieldChoices(field).map(([option, label]) => ({ value: option, label })),
  });
  select.dataset['key'] = field.key;
  return select;
}

function readout(field: Field, value: number): string {
  if (field.unit === 'px') return `${value} px`;
  if (field.unit === '%') return `${Math.round(value * 100)}%`;
  if (field.unit === 'pct') return `${Math.round(value)}%`;
  // Two decimals only where the step asks for them; 1.25x must not read 1.3x.
  return `${value.toFixed((field.step ?? 1) < 0.1 ? 2 : 1)}x`;
}

/** Examples use their shorter side, just like the detector. No network or Lens requests. */
function sizeExamples(grid: HTMLElement): HTMLElement {
  const panel = el('div', 'lt-size-examples lt-row-wide lt-extra');
  const sizes = [20, 64, 160, 360, 1080];
  const table = el('table');
  const head = table.createTHead().insertRow();
  head.appendChild(el('th'));
  for (const size of sizes) {
    const cell = el('th');
    cell.append(el('span', 'lt-size-art'), String(size));
    head.appendChild(cell);
  }
  const rows = table.createTBody();
  const updates = (['hover', 'pin', 'auto'] as const).map((mode) => {
    const row = rows.insertRow();
    const label = el('th', undefined, t(`sizes.${mode}`));
    label.scope = 'row';
    row.appendChild(label);
    const cells = sizes.map(() => row.insertCell());
    return (minimum: number): void => {
      cells.forEach((cell, index) => {
        const pass = sizes[index]! >= minimum;
        cell.classList.toggle('lt-pass', pass);
        cell.textContent = pass ? '✓' : '×';
      });
    };
  });
  const read = (key: string): number =>
    grid.querySelector<HTMLInputElement>(`[data-key="${key}"]`)!.valueAsNumber;
  const refresh = (): void => {
    const min = read('minImageSize');
    updates[0]!(min);
    updates[1]!(Math.max(min, read('pinMinPx')));
    updates[2]!(Math.max(min, read('autoMinPx')));
  };
  grid.addEventListener('input', refresh);
  grid.addEventListener('change', refresh);
  refresh();
  table.createCaption().textContent = t('sizes.title');
  panel.appendChild(table);
  return panel;
}

function buildRange(field: Field, settings: Settings): HTMLElement[] {
  const wantsPreview = field.key === 'outlineScale';
  // The panel is a popup too, so moving this slider shows the result on the
  // very surface being looked at. Nothing is kept until Save.
  const livePopup = field.key === 'popupOpacity';
  const preview = el('canvas', 'lt-preview');
  preview.width = 460;
  preview.height = 64;
  const react = (number: number): void => {
    if (wantsPreview) drawOutlinePreview(preview, number);
    if (livePopup) applyPopupOpacity(number);
  };

  const holder = slider({
    value: Number(settings[field.key]),
    ...(field.min !== undefined ? { min: field.min } : {}),
    ...(field.max !== undefined ? { max: field.max } : {}),
    ...(field.step !== undefined ? { step: field.step } : {}),
    ariaLabel: fieldLabel(field),
    showValue: (number) => readout(field, number),
    className: 'lt-slider',
    onInput: react,
  });
  // The key is on the range itself, whose `.value` is the value, as on every
  // other control the form reads.
  const range = holder.querySelector('input');
  if (range) range.dataset['key'] = field.key;
  react(Number(settings[field.key]));
  return wantsPreview ? [holder, preview] : [holder];
}

/** Bright colours that read on most pictures, offered beside the picker. */
const SWATCHES = ['#ffffff', '#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];

/**
 * A colour, or nothing.
 *
 * Empty is the default here: it means "use what Lens sampled", and no picker
 * can show it. So the value lives in a text field that can be blank, and the
 * picker beside it - the kit's, in the window's own theme rather than the
 * system's white dialog - is only a way of filling it in.
 */
function buildColor(field: Field, settings: Settings): HTMLElement[] {
  const text = kitInput({ value: String(settings[field.key]), placeholder: t('color.auto'), className: 'lt-color-text' });
  text.dataset['key'] = field.key;
  text.maxLength = 7;
  text.spellcheck = false;

  const valid = (): string | null => (/^#[0-9a-f]{6}$/i.test(text.value.trim()) ? text.value.trim() : null);
  const picker = colorPicker({
    value: valid() ?? '#ffffff',
    ariaLabel: t('color.pick'),
    swatches: SWATCHES,
    className: 'lt-color-pick',
    onInput: (hex) => {
      text.value = hex;
      picker.classList.remove('lt-unset');
      text.dispatchEvent(new Event('input', { bubbles: true }));
    },
  });
  // A picker always shows some colour; faded, it is not the answer.
  picker.classList.toggle('lt-unset', valid() === null);
  text.addEventListener('input', () => picker.classList.toggle('lt-unset', valid() === null));

  const holder = el('span', 'lt-color');
  holder.append(picker, text);
  return [holder];
}

/**
 * A field that is filled in by pressing the keys themselves.
 *
 * Typing "Alt+Shift+KeyT" is nobody's idea of setting a shortcut. The value is
 * kept in a hidden input as the stored spelling, and the button shows it the
 * way it reads; pressing the button listens for one chord, Escape gives up and
 * Backspace clears.
 */
function buildChord(field: Field, settings: Settings): HTMLElement[] {
  const value = el('input');
  value.type = 'hidden';
  value.value = String(settings[field.key]);
  value.dataset['key'] = field.key;

  const record = action('', { className: 'lt-chord' });
  const clear = action('', { variant: 'ghost', size: 'icon', icon: 'close', name: t('chord.clear') });

  let listening = false;
  const show = (): void => {
    record.textContent = listening ? t('chord.record') : formatChord(value.value) || t('chord.none');
    record.classList.toggle('lt-recording', listening);
    clear.hidden = !value.value;
  };
  const stop = (): void => {
    listening = false;
    recording = false;
    show();
  };
  const set = (next: string): void => {
    value.value = next;
    stop();
    changed(value);
  };

  record.addEventListener('click', () => {
    listening = !listening;
    recording = listening;
    show();
  });
  record.addEventListener('blur', () => {
    if (listening) stop();
  });
  record.addEventListener('keydown', (event) => {
    if (!listening) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') return stop();
    if (event.key === 'Backspace' || event.key === 'Delete') return set('');
    const chord = chordFromEvent(event);
    if (chord) set(serializeChord(chord));
    return undefined;
  });
  clear.addEventListener('click', () => set(''));
  show();

  const holder = el('span', 'lt-chord-row');
  holder.append(value, record, clear);
  return [holder];
}

/**
 * The buttons over a picture, as a list to tick and to put in order.
 *
 * Dragging is by pointer events, so a mouse, a finger and a stylus are one
 * code path; the arrows beside each row are the same operation for a keyboard
 * and for anyone who would rather not drag on a phone. Both go through the
 * reducers in ./buttons.ts and write the result into one hidden input.
 */
function buildButtons(field: Field, settings: Settings): HTMLElement[] {
  const value = el('input');
  value.type = 'hidden';
  value.value = String(settings[field.key]);
  value.dataset['key'] = field.key;

  let entries: ButtonEntry[] = parseButtons(value.value);
  const list = el('ul', 'lt-order');
  const rows = new Map<ButtonId, HTMLLIElement>();

  const commit = (next: ButtonEntry[], focus?: { id: ButtonId; act: string }): void => {
    entries = next;
    value.value = serializeButtons(entries);
    // Moved, not rebuilt: a row being dragged holds the pointer capture, and a
    // row whose arrow was just pressed holds the focus.
    for (const entry of entries) {
      const row = rows.get(entry.id);
      if (row) list.appendChild(row);
    }
    if (focus) rows.get(focus.id)?.querySelector<HTMLElement>(`[data-move="${focus.act}"]`)?.focus();
    changed(value);
  };

  for (const entry of entries) {
    const name = t(`act.${entry.id}` as Key);
    const row = el('li', 'lt-order-item');
    row.dataset['button'] = entry.id;

    const grip = el('span', 'lt-grip');
    grip.replaceChildren(iconNode('grip', 16));
    grip.title = t('buttons.drag');

    const pin = kitCheckbox({
      checked: entry.pinned,
      ariaLabel: t('buttons.pin', { name }),
      onChange: () => commit(togglePinned(entries, entry.id)),
    });

    const label = el('span', 'lt-order-name');
    label.replaceChildren(iconNode(BUTTON_ICONS[entry.id], 16));
    label.append(name);

    const up = action('', { variant: 'ghost', size: 'icon', icon: 'up', name: t('buttons.up', { name }) });
    up.dataset['move'] = 'up';
    up.addEventListener('click', () => commit(moveButton(entries, entry.id, -1), { id: entry.id, act: 'up' }));
    const down = action('', { variant: 'ghost', size: 'icon', icon: 'down', name: t('buttons.down', { name }) });
    down.dataset['move'] = 'down';
    down.addEventListener('click', () => commit(moveButton(entries, entry.id, 1), { id: entry.id, act: 'down' }));

    let dragging = false;
    grip.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragging = true;
      row.classList.add('lt-dragging');
      try {
        grip.setPointerCapture(event.pointerId);
      } catch {
        // A pointer that is already gone; the moves will simply not come.
      }
    });
    grip.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      // The place the pointer is over, by the rows as they lie right now.
      const items = [...list.children] as HTMLElement[];
      let index = items.length;
      for (const [at, item] of items.entries()) {
        const box = item.getBoundingClientRect();
        if (event.clientY < box.top + box.height / 2) {
          index = at;
          break;
        }
      }
      const current = entries.findIndex((candidate) => candidate.id === entry.id);
      // `index` counts this row too; past itself, the slot is one earlier.
      const target = index > current ? index - 1 : index;
      if (target !== current) commit(placeButton(entries, entry.id, target));
    });
    const drop = (): void => {
      dragging = false;
      row.classList.remove('lt-dragging');
    };
    grip.addEventListener('pointerup', drop);
    grip.addEventListener('pointercancel', drop);

    const moves = el('span', 'lt-order-moves');
    moves.append(up, down);
    row.append(grip, pin, label, moves);
    rows.set(entry.id, row);
    list.appendChild(row);
  }

  return [value, list];
}

function buildField(field: Field, settings: Settings): HTMLElement {
  // The row is not a <label>. It was, and a label's activation goes to its
  // first labelable descendant - which was the reset button beside the name,
  // so clicking a name or a hint reset the field and a checkbox never toggled.
  // The name is a <label for> of the control alone; a row holding several
  // buttons has no one control to name, so there it is only text.
  // Tiles are a radio group, which a <label for> cannot name: the group is
  // named by the text instead (aria-labelledby).
  const tiles = field.type === 'select' && !field.choices && (hasSchematic(field.key) || (field.options?.length ?? 0) <= MOST_TILES);
  const compound = field.type === 'buttons' || field.type === 'chord' || tiles;
  const row = el('div', 'lt-row');
  row.dataset['field'] = field.key;
  if (field.wide) row.classList.add('lt-row-wide');
  const id = `lt-field-${field.key}`;

  const label = el('span', 'lt-label');
  if (compound) {
    label.textContent = fieldLabel(field);
    label.id = `${id}-name`;
  }
  else {
    const name = el('label', 'lt-label-text', fieldLabel(field));
    name.htmlFor = id;
    label.appendChild(name);
  }
  const reset = button('lt-reset', '');
  reset.replaceChildren(iconNode('undo', 14));
  reset.dataset['reset'] = field.key;
  reset.title = t('panel.resetField');
  reset.setAttribute('aria-label', `${t('panel.resetField')}: ${fieldLabel(field)}`);
  reset.hidden = true;
  label.appendChild(reset);
  row.appendChild(label);

  if (field.type === 'range') row.append(...buildRange(field, settings));
  else if (field.type === 'color') row.append(...buildColor(field, settings));
  else if (field.type === 'chord') row.append(...buildChord(field, settings));
  else if (field.type === 'buttons') row.append(...buildButtons(field, settings));
  else if (field.type === 'select') {
    const choice = buildChoice(field, settings);
    if (tiles) {
      // Tiles want the width of the row, under the name rather than beside it.
      row.classList.add('lt-row-wide', 'lt-row-tiles');
      choice.setAttribute('aria-labelledby', label.id);
    }
    row.appendChild(choice);
  } else if (field.type === 'checkbox') {
    const toggle = switchControl({
      checked: Boolean(settings[field.key]),
      key: field.key,
      onChange: () => changed(toggle),
    });
    row.classList.add('lt-row-check');
    row.appendChild(toggle);
  } else {
    const control = kitInput({
      type: field.type === 'number' ? 'number' : 'text',
      // Bytes are stored, megabytes are shown: nobody wants to type 33554432.
      value: shown(field, settings[field.key]),
      ...(field.step !== undefined ? { step: field.step } : {}),
      ...(field.min !== undefined ? { min: field.min } : {}),
      ...(field.max !== undefined ? { max: field.max } : {}),
    });
    control.dataset['key'] = field.key;
    row.appendChild(control);
  }

  const control = compound && !tiles ? null : row.querySelector<HTMLElement>(`[data-key="${field.key}"]`);
  if (control) control.id = id;

  const hint = fieldHint(field);
  if (hint) {
    const note = el('span', 'lt-hint', hint);
    // Described by, not labelled by: the name stays short when read out.
    note.id = `${id}-hint`;
    control?.setAttribute('aria-describedby', note.id);
    row.appendChild(note);
  }
  return row;
}

/**
 * What a control reads as right now. Most are inputs whose `.value` is the
 * value; a switch, the tiles and the language list are the kit's buttons and
 * say it in their own way.
 */
function readControl(field: Field, control: HTMLElement): FormValue {
  const role = control.getAttribute('role');
  if (role === 'switch') return isSwitchOn(control);
  if (role === 'radiogroup') return getTilesValue(control);
  if (control.classList.contains('lt-ui-combobox')) return getComboboxValue(control);
  const input = control as HTMLInputElement;
  return field.type === 'checkbox' ? input.checked : input.value;
}

/** Every control's reading at the moment it was drawn, to tell an edit from a look. */
type Baseline = WeakMap<Element, FormValue>;

function controlsOf(root: HTMLElement): Array<readonly [Field, HTMLElement]> {
  const found: Array<readonly [Field, HTMLElement]> = [];
  for (const field of FIELDS) {
    const control = root.querySelector<HTMLElement>(`[data-key="${field.key}"]`);
    if (control) found.push([field, control]);
  }
  return found;
}

/** Remember how every control reads now, after the browser has had its say (a slider snaps). */
function recordBaseline(root: HTMLElement, baseline: Baseline): void {
  for (const [field, control] of controlsOf(root)) baseline.set(control, readControl(field, control));
}

/** The fields that were edited since the form was drawn, and only those. */
function collect(root: HTMLElement, baseline: Baseline): Partial<Settings> {
  return formPatch(
    controlsOf(root).map(([field, input]) => {
      const now = readControl(field, input);
      return [field, now, baseline.get(input) ?? now] as const;
    })
  );
}

/**
 * Take the window down.
 *
 * `revert` puts back what the window was previewing live - the popup's
 * opacity and the interface language - as stored, which after a save is the
 * new value and after a cancel the old one. The one caller that passes false
 * is the redraw for a language that has just arrived: that close is the window
 * reopening in the language picked in it, and reverting there would undo the
 * very choice being drawn.
 */
function closeNow(revert = true): void {
  stopListening?.();
  stopListening = null;
  requestClose = null;
  recording = false;
  panel?.remove();
  panel = null;
  if (!revert) return;
  // A slider moved and then cancelled leaves its preview behind otherwise;
  // after a save this is the new value, so it is right either way.
  applyPopupOpacity(getSettings().popupOpacity);
  applyLook(getSettings().uiTheme, getSettings().uiAccent);
  useLanguage(getSettings().language);
}

/** Close the window whatever is in it. Unsaved changes are dropped. */
export function closeSettings(): void {
  closeNow();
}

interface Restore {
  draft: Settings;
  tab: Tab;
}

export function openSettings(context: SettingsContext, restore?: Restore): void {
  if (panel) {
    // The gear is a toggle; a second press asks to close, as Escape would.
    requestClose?.();
    return;
  }

  const backdrop = el('div', 'lt-panel-backdrop');
  panel = backdrop;
  const dialog = el('div', 'lt-panel lt-settings');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-label', t('panel.aria'));

  const head = el('header', 'lt-panel-head');
  const search = kitInput({ type: 'search', className: 'lt-search' });
  search.placeholder = t('panel.search');
  search.setAttribute('aria-label', t('panel.search'));
  const x = action('', { variant: 'ghost', size: 'icon', icon: 'close', name: t('panel.close'), act: 'cancel' });
  head.append(el('strong', undefined, t('panel.title')), search, x);

  const tabs = el('nav', 'lt-tabs');
  tabs.setAttribute('role', 'tablist');
  const body = el('div', 'lt-panel-body');
  const main = el('div', 'lt-settings-main');
  main.append(tabs, body);

  const foot = el('footer', 'lt-panel-foot');
  const guard = el('span', 'lt-guard', t('panel.unsaved'));
  guard.hidden = true;
  const discard = action(t('panel.discard'), { variant: 'ghost', act: 'discard' });
  discard.hidden = true;
  const keep = action(t('panel.keepEditing'), { act: 'keep' });
  keep.hidden = true;
  const cancel = action(t('panel.cancel'), { variant: 'ghost', act: 'cancel' });
  const save = action(t('panel.save'), { variant: 'default', act: 'save' });
  foot.append(guard, el('span', 'lt-spacer'), discard, keep, cancel, save);

  dialog.append(head, main, foot);
  backdrop.appendChild(dialog);

  /** Every value as the form has it now, on screen or not. */
  let draft: Settings = restore?.draft ?? getSettings();
  let active: Tab = restore?.tab ?? 'general';
  /** Said once under the backup buttons: what an import took and what it left. */
  let importNote = '';

  /**
   * How each control read when it was drawn. A field is in the form's answer
   * only when its control reads differently now; otherwise the value it was
   * drawn from stands, exactly as stored, however the control showed it.
   */
  const baseline: Baseline = new WeakMap();
  const current = (): Settings => ({ ...draft, ...collect(backdrop, baseline) });
  const isDirty = (): boolean => settingsDiffer(current(), getSettings());

  /**
   * The sample translation on the Appearance tab. One for the life of the
   * window, put back into the pane each time `fill` rebuilds it, so a reset
   * does not blank the picture and wait for it to come back.
   */
  const preview = createPreview();
  const refreshPreview = (delay?: number): void => preview.schedule(current, delay);

  const setGuard = (on: boolean): void => {
    guard.hidden = !on;
    discard.hidden = !on;
    keep.hidden = !on;
    cancel.hidden = on;
  };

  /**
   * The reset button of each field, shown only where there is something to
   * reset. Compared as coerced values, so "1.0" in a number field is still the
   * default 1.
   */
  const markChanged = (): void => {
    const now = current();
    for (const reset of body.querySelectorAll<HTMLElement>('[data-reset]')) {
      const key = reset.dataset['reset'] as keyof Settings;
      reset.hidden = now[key] === DEFAULTS[key];
    }
    for (const pane of body.querySelectorAll<HTMLElement>('[data-pane]')) {
      const tabReset = pane.querySelector<HTMLElement>('[data-act="reset-tab"]');
      if (tabReset) tabReset.hidden = !pane.querySelector('[data-reset]:not([hidden])');
    }
  };

  /**
   * Show one tab, or - while something is typed in the search box - every
   * field that answers it, under the name of the tab it lives on.
   */
  const applyFilter = (): void => {
    const query = search.value.trim();
    let any = false;
    for (const pane of body.querySelectorAll<HTMLElement>('[data-pane]')) {
      let matches = 0;
      for (const row of pane.querySelectorAll<HTMLElement>('[data-field]')) {
        const field = FIELDS.find((candidate) => candidate.key === row.dataset['field']);
        const hit = !query || (field !== undefined && fieldMatches(field, query));
        row.hidden = !hit;
        if (hit) matches += 1;
      }
      for (const extra of pane.querySelectorAll<HTMLElement>('.lt-extra')) extra.hidden = Boolean(query);
      pane.hidden = query ? matches === 0 : pane.dataset['pane'] !== active;
      if (!pane.hidden) any = true;
    }
    dialog.classList.toggle('lt-searching', Boolean(query));
    for (const tab of tabs.querySelectorAll<HTMLElement>('[data-tab]')) {
      tab.setAttribute('aria-selected', String(!query && tab.dataset['tab'] === active));
    }
    const empty = body.querySelector<HTMLElement>('.lt-empty');
    if (empty) {
      empty.hidden = any;
      empty.textContent = t('panel.noMatches', { query });
    }
  };

  const show = (tab: Tab): void => {
    active = tab;
    search.value = '';
    applyFilter();
    body.scrollTop = 0;
    // Drawn when it is first looked at, not before; see ./preview.ts.
    refreshPreview(0);
    tabs
      .querySelector<HTMLElement>(`[data-tab="${tab}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  /**
   * The General tab, which is the one most people only ever see.
   *
   * It used to be four fields and a wall of identical buttons, three of which
   * were toggles that did not say which way they were set. Now what is true
   * right now comes first, as switches and a three-way choice for this site,
   * each saying what it means; then the interface, as two cards; then the rest.
   *
   * Everything on it is still a field drawn by `buildField` where it can be,
   * so search, reset and Save treat it like any other tab. The two exceptions
   * are the site, which is not a setting and applies at once as it always has,
   * and the interface cards, which edit a hidden select that holds the value.
   */
  const fieldOf = (key: keyof Settings): Field => FIELDS.find((field) => field.key === key)!;
  const GENERAL_OWN = new Set<keyof Settings>(['enabled', 'autoTranslate', 'uiMode', 'language', 'popupOpacity', 'uiTheme', 'uiAccent']);
  let syncSiteNow: () => void = () => {};

  const buildSiteNow = (): HTMLElement => {
    const row = el('div', 'lt-row lt-row-wide lt-extra lt-site-now');
    row.appendChild(el('span', 'lt-label', t('general.site', { host: hostOf() })));
    const hint = el('span', 'lt-hint');
    // Three modes of one thing, so a segmented control, not tiles: tiles are
    // for choices that each need a picture or a line of their own. Not a
    // setting either - no data-key, so Save never reads it; a choice applies
    // at once, as it always has.
    const group = segmented({
      ariaLabel: t('general.site', { host: hostOf() }),
      value: context.site(),
      fullWidth: true,
      className: 'lt-site-modes',
      options: (['off', 'default', 'auto'] as const).map((mode) => ({ value: mode, label: t(`general.site.${mode}`) })),
      onChange: (value) => {
        const mode = value as SiteMode;
        context.setSite(mode);
        syncSiteNow();
        redrawSites();
      },
    });
    syncSiteNow = (): void => {
      const now = context.site();
      hint.textContent =
        now === 'off'
          ? t('general.site.hint.off')
          : now === 'auto'
            ? t('general.site.hint.auto')
            : current().autoTranslate
              ? t('general.site.hint.defaultAuto')
              : t('general.site.hint.default');
    };
    row.append(group, hint);
    return row;
  };

  /** A tile's picture that is one of our icons, in the tile's own colour. */
  const glyphTile = (name: IconName): HTMLElement => {
    const holder = el('span', 'lt-tile-glyph');
    holder.appendChild(iconNode(name, 20));
    return holder;
  };

  /**
   * The two interfaces as tiles, each saying what it is. Choosing one redraws
   * the window at once (the change listener), from what is in the form.
   */
  const buildModes = (values: Settings): HTMLElement => {
    const field = fieldOf('uiMode');
    const row = el('div', 'lt-row lt-row-wide lt-row-tiles lt-modes-row');
    row.dataset['field'] = field.key;
    row.appendChild(el('span', 'lt-label', fieldLabel(field)));
    const group = optionTiles({
      ariaLabel: fieldLabel(field),
      value: values.uiMode,
      key: field.key,
      minWidth: 160,
      sampleHeight: 28,
      className: 'lt-modes',
      options: (
        [
          ['simple', 'translate'],
          ['pro', 'layers'],
        ] as const
      ).map(([mode, name]) => ({
        value: mode,
        label: t(`general.${mode}.title`),
        hint: t(`general.${mode}.desc`),
        preview: () => glyphTile(name),
      })),
      onChange: () => changed(group),
    });
    row.appendChild(group);
    return row;
  };

  /** What each accent looks like, for its tile: the kit's own. 'zinc' is the theme's, with no colour of its own. */
  const TINTS: Record<string, string | null> = { zinc: null, ...ACCENTS };
  /** Each theme as two colours: its page and, for a palette, its accent. */
  const THEMES: Record<string, readonly [string, string]> = {
    auto: ['#ffffff', '#09090b'],
    light: ['#ffffff', '#f4f4f5'],
    dark: ['#27272a', '#09090b'],
    ...Object.fromEntries(PALETTES.map((palette) => [palette.id, [palette.surface, palette.accent] as const])),
  };

  /**
   * The theme and the tint as tiles. A choice is shown on this very window at
   * once; Save keeps it and closing puts back what was saved, as the opacity
   * slider does.
   */
  const buildLook = (values: Settings): HTMLElement => {
    const card = el('div', 'lt-card lt-look');
    const live = { theme: values.uiTheme as string, accent: values.uiAccent as string };
    const show = (): void => applyLook(live.theme, live.accent);
    const row = (field: Field, value: string, preview: (option: string) => HTMLElement, pick: (option: string) => void): HTMLElement => {
      const holder = el('div', 'lt-row lt-row-wide lt-row-tiles');
      holder.dataset['field'] = field.key;
      holder.appendChild(el('span', 'lt-label', fieldLabel(field)));
      const group = optionTiles({
        ariaLabel: fieldLabel(field),
        value,
        key: field.key,
        minWidth: 72,
        sampleHeight: 24,
        options: (field.options ?? []).map((option) => ({
          value: option,
          label: t(`set.${field.key}.opt.${option}` as Key),
          preview: () => preview(option),
        })),
        onChange: (option) => {
          pick(option);
          changed(group);
        },
      });
      holder.appendChild(group);
      return holder;
    };
    card.append(
      row(
        fieldOf('uiTheme'),
        values.uiTheme,
        (option) => {
          const [a, b] = THEMES[option] ?? ['#ffffff', '#09090b'];
          return splitSwatch(a, b);
        },
        (option) => {
          live.theme = option;
          show();
        }
      ),
      row(
        fieldOf('uiAccent'),
        values.uiAccent,
        (option) => {
          const dot = colorDot(TINTS[option] ?? null);
          // The theme's own primary, which a fixed colour would get wrong on
          // one theme or another.
          if (!TINTS[option]) dot.classList.add('lt-tint-neutral');
          return dot;
        },
        (option) => {
          live.accent = option;
          show();
        }
      )
    );
    // A reset or a redraw builds this again from the form's values, which is
    // also what the window should look like now.
    show();
    return card;
  };

  /** The commands worth a button here, each with what it looks like. */
  const QUICK: ReadonlyArray<readonly [string, IconName]> = [
    ['translateAll', 'images'],
    ['undoAll', 'undo'],
    ['clearCache', 'trash'],
    ['diagnostics', 'pulse'],
  ];

  const buildQuick = (): HTMLElement | null => {
    const commands = panelCommands();
    const found = QUICK.flatMap(([id, glyph]) => {
      const command = commands.find((candidate) => candidate.id === id);
      return command ? [[command, glyph] as const] : [];
    });
    if (!found.length) return null;
    const section = el('div', 'lt-extra');
    section.appendChild(el('div', 'lt-group', t('general.quick')));
    const grid = el('div', 'lt-quick');
    for (const [command, glyph] of found) {
      const quick = action(command.label, { icon: glyph, className: 'lt-quick-btn' });
      quick.dataset['command'] = command.id;
      if (command.id === 'clearCache') {
        const size = el('span', 'lt-quick-meta');
        const measure = (): void => {
          const memory = cacheStats();
          void storedStats().then(({ bytes }) => {
            size.textContent = t('general.cacheSize', { size: ((memory.bytes + bytes) / 1048576).toFixed(1) });
          });
        };
        measure();
        quick.appendChild(size);
        quick.addEventListener('click', () => {
          command.run();
          window.setTimeout(measure, 300);
        });
      } else {
        quick.addEventListener('click', () => {
          // Undoing a page is invisible from behind the window, and the report
          // takes the screen. Close first.
          closeNow();
          command.run();
        });
      }
      grid.appendChild(quick);
    }
    section.append(grid, el('div', 'lt-note', t('panel.actionsNote')));
    return section;
  };

  /**
   * How the script itself looks and speaks: the mode, the language, the
   * opacity, the theme and the accent. Its own tab in pro, so that it is not
   * mistaken for how a translation looks; in simple, which has no other tabs,
   * on General.
   */
  const buildInterface = (values: Settings): HTMLElement[] => {
    const grid = el('div', 'lt-grid');
    grid.append(buildField(fieldOf('language'), values), buildField(fieldOf('popupOpacity'), values));
    return [buildModes(values), grid, buildLook(values)];
  };

  const buildGeneral = (values: Settings, fields: readonly Field[], pro: boolean): HTMLElement[] => {
    const parts: HTMLElement[] = [];
    const status = el('div', 'lt-card lt-status');
    status.append(buildField(fieldOf('enabled'), values), buildSiteNow(), buildField(fieldOf('autoTranslate'), values));
    parts.push(status);
    if (!pro) parts.push(...buildInterface(values));

    // The simple interface has no other tabs, so what it keeps of them is here.
    const rest = fields.filter((field) => !GENERAL_OWN.has(field.key));
    if (rest.length) {
      parts.push(el('div', 'lt-group lt-extra', t('general.essentials')));
      const more = el('div', 'lt-grid');
      for (const field of rest) more.appendChild(buildField(field, values));
      parts.push(more);
    }
    const quick = buildQuick();
    if (quick) parts.push(quick);
    syncSiteNow();
    return parts;
  };

  const buildSites = (): HTMLElement => {
    const section = el('div', 'lt-extra lt-sites');
    const here = hostOf();
    const row = el('label', 'lt-row lt-row-wide');
    row.appendChild(el('span', 'lt-label', t('sites.current', { host: here })));
    const select = kitSelect({
      value: context.site(),
      className: 'lt-site-mode',
      options: (['default', 'off', 'auto'] as const).map((mode) => ({ value: mode, label: t(`sites.${mode}`) })),
    });
    select.addEventListener('change', () => {
      context.setSite(select.value as SiteMode);
      redrawSites();
    });
    row.appendChild(select);
    section.appendChild(row);

    section.appendChild(el('div', 'lt-group', t('sites.others')));
    const others = Object.entries(siteRules()).filter(([host]) => host !== here);
    if (!others.length) section.appendChild(el('div', 'lt-note', t('sites.none')));
    const list = el('ul', 'lt-site-list');
    for (const [host, mode] of others.sort(([a], [b]) => a.localeCompare(b))) {
      const item = el('li', 'lt-site');
      const remove = action('', { variant: 'ghost', size: 'icon', icon: 'close', name: t('sites.remove', { host }) });
      remove.addEventListener('click', () => {
        setSiteMode('default', host);
        redrawSites();
      });
      item.append(el('span', 'lt-site-host', host), el('span', 'lt-site-rule', t(`sites.${mode}`)), remove);
      list.appendChild(item);
    }
    section.append(list, el('div', 'lt-note', t('sites.note')));
    return section;
  };
  const redrawSites = (): void => {
    body.querySelector('.lt-sites')?.replaceWith(buildSites());
  };

  const link = (href: string, text: string): HTMLAnchorElement => {
    const anchor = el('a', 'lt-link', text);
    anchor.href = href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  };

  const buildAbout = (): HTMLElement => {
    const section = el('div', 'lt-extra lt-about');
    section.appendChild(el('div', 'lt-version', t('about.version', { version: VERSION })));

    section.appendChild(el('div', 'lt-group', t('about.links')));
    const links = el('div', 'lt-actions');
    links.append(
      link(REPO, t('about.repo')),
      link(`${REPO}/issues`, t('about.issues')),
      link(`${REPO}/blob/main/docs/lens-capabilities.md`, t('about.docs'))
    );
    section.appendChild(links);

    section.appendChild(el('div', 'lt-group', t('about.host')));
    // The same facts the diagnostics report opens with, for the same reason:
    // they are what a bug report needs and what nothing else can say.
    section.appendChild(el('pre', 'lt-report lt-facts', hostFacts().join('\n')));

    section.appendChild(el('div', 'lt-group', t('about.tools')));
    const tools = el('div', 'lt-actions');
    for (const command of panelCommands()) {
      if (command.id !== 'diagnostics' && command.id !== 'clearCache') continue;
      const tool = action(command.label);
      tool.dataset['command'] = command.id;
      tool.addEventListener('click', () => {
        // The report takes the screen; clearing the cache does not need it.
        if (command.id === 'diagnostics') closeNow();
        command.run();
      });
      tools.appendChild(tool);
    }
    section.appendChild(tools);

    section.appendChild(el('div', 'lt-group', t('about.backup')));
    const backup = el('div', 'lt-actions');
    const file = el('input', 'lt-import-file');
    file.type = 'file';
    file.accept = 'application/json,.json';
    file.hidden = true;
    file.addEventListener('change', () => {
      const chosen = file.files?.[0];
      if (!chosen) return;
      void chosen.text().then((text) => {
        let report = null;
        try {
          report = importSettings(JSON.parse(text) as unknown);
        } catch {
          report = null;
        }
        // The form as it stands, edits included: the redraw below is from this,
        // so a file that is refused does not take unsaved changes with it.
        const now = current();
        if (!report || !report.applied.length) importNote = t('about.importInvalid');
        else {
          importNote = t('about.importDone', { count: report.applied.length });
          const left = [...report.unknown, ...report.invalid];
          if (left.length) importNote += ` ${t('about.importIgnored', { keys: left.join(', ') })}`;
        }
        // Into the form, not the store: what was imported can be looked at,
        // and only Save keeps it - the same as anything typed by hand.
        fill(report?.applied.length ? { ...now, ...report.patch } : now);
      });
    });
    const importer = action(t('about.import'), { act: 'import' });
    importer.addEventListener('click', () => file.click());
    backup.append(
      action(t('about.export'), { act: 'export' }),
      importer,
      file,
      action(t('panel.resetAll'), { variant: 'ghost', act: 'reset' })
    );
    section.appendChild(backup);
    if (importNote) section.appendChild(el('div', 'lt-note lt-import-note', importNote));
    section.appendChild(el('div', 'lt-note', t('about.locale')));
    return section;
  };

  /**
   * Draw the window for a set of values.
   *
   * Every field is in the page at once, a tab being only which pane is shown:
   * that is what lets the search box look across all of them, and what lets
   * Save read the whole form without knowing which tab was open.
   *
   * The simple interface draws a handful of fields on one tab and leaves the
   * rest alone: `collect` only reads inputs that exist, so a setting that is
   * not on screen is not touched by Save. Switching the interface redraws at
   * once, from what is in the form rather than what was last saved, so nothing
   * typed is lost to having looked at the other list.
   */
  function fill(values: Settings): void {
    draft = values;
    const pro = values.uiMode === 'pro';
    const scroll = body.scrollTop;
    dialog.classList.toggle('lt-pro', pro);
    search.hidden = !pro;
    if (!pro) search.value = '';
    const shownTabs: Tab[] = pro ? [...TABS] : ['general', 'about'];
    if (!shownTabs.includes(active)) active = 'general';

    tabs.textContent = '';
    body.textContent = '';
    for (const tab of shownTabs) {
      const tabButton = button('lt-tab', t(`tab.${tab}`));
      tabButton.dataset['tab'] = tab;
      tabButton.setAttribute('role', 'tab');
      tabs.appendChild(tabButton);

      const pane = el('section', 'lt-pane');
      pane.dataset['pane'] = tab;
      const fields = FIELDS.filter((field) => (pro ? field.tab === tab : tab === 'general' && field.essential));

      const paneHead = el('div', 'lt-pane-head');
      paneHead.appendChild(el('h3', undefined, t(`tab.${tab}`)));
      if (fields.length) {
        const tabReset = action(t('panel.resetTab'), { variant: 'ghost', size: 'sm', act: 'reset-tab' });
        tabReset.hidden = true;
        paneHead.appendChild(tabReset);
      }
      pane.appendChild(paneHead);
      // Above the fields and stuck there, so it is in view from any of them.
      if (pro && tab === 'appearance') pane.appendChild(preview.element);

      if (tab === 'general') pane.append(...buildGeneral(values, fields, pro));
      else if (tab === 'interface') pane.append(...buildInterface(values));
      else if (fields.length) {
        const grid = el('div', 'lt-grid');
        for (const field of fields) grid.appendChild(buildField(field, values));
        if (tab === 'behaviour') grid.prepend(sizeExamples(grid));
        pane.appendChild(grid);
      }
      if (tab === 'sites') pane.appendChild(buildSites());
      if (tab === 'about') pane.appendChild(buildAbout());
      body.appendChild(pane);
    }
    const empty = el('div', 'lt-note lt-empty');
    empty.hidden = true;
    body.appendChild(empty);
    // Read back from the controls, not taken from `values`: a slider has
    // already snapped 0.92 to its step, and that is not an edit.
    recordBaseline(body, baseline);

    applyFilter();
    markChanged();
    body.scrollTop = scroll;
    refreshPreview(0);
  }
  fill(draft);

  const download = (): void => {
    const blob = new Blob([exportSettings(current(), VERSION)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = el('a');
    anchor.href = url;
    anchor.download = 'lens-translate-settings.json';
    // In the page, briefly: a click on an anchor that is in no document is not
    // a download in every browser.
    backdrop.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  requestClose = (): void => {
    if (guard.hidden && isDirty()) setGuard(true);
    else closeNow();
  };

  backdrop.addEventListener('input', (event) => {
    setGuard(false);
    markChanged();
    const target = event.target as HTMLElement;
    if (target === search) applyFilter();
    // Every edit asks; the preview itself knows which ones change the drawing.
    refreshPreview();
  });
  backdrop.addEventListener('change', (event) => {
    markChanged();
    const key = (event.target as HTMLElement).dataset['key'];
    // The interface switch changes which fields exist, so it redraws at once.
    if (key === 'uiMode') fill(current());
    // The language is shown, not just stored: a choice made in a list written
    // in the old language is checked by reading the new one. It arrives in a
    // moment (from the host's store, or GitHub the first time) and the window
    // redraws itself where it stands; Cancel puts the stored one back.
    if (key === 'language') useLanguage(current().language);
    // What "default" means for this site depends on it.
    if (key === 'autoTranslate') syncSiteNow();
    refreshPreview();
  });

  backdrop.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    // Clicking the backdrop closes; clicking inside the card must not.
    if (target === backdrop) return requestClose?.();

    const reset = target.closest<HTMLElement>('[data-reset]');
    if (reset) {
      event.preventDefault();
      const key = reset.dataset['reset'] as keyof Settings;
      fill({ ...current(), [key]: DEFAULTS[key] });
      return undefined;
    }
    const tab = target.closest<HTMLElement>('[data-tab]')?.dataset['tab'];
    if (tab) return show(tab as Tab);

    // An icon inside a button is what the click lands on, not the button.
    const actor = target.closest<HTMLElement>('[data-act]');
    const action = actor?.dataset['act'];
    if (action === 'cancel') return requestClose?.();
    if (action === 'discard') return closeNow();
    if (action === 'keep') return setGuard(false);
    if (action === 'export') return download();
    if (action === 'save') {
      const saved = saveSettings(current());
      closeNow();
      context.onSaved(saved);
    } else if (action === 'reset-tab') {
      const pane = actor?.closest<HTMLElement>('[data-pane]');
      const next: Record<string, unknown> = { ...current() };
      for (const row of pane?.querySelectorAll<HTMLElement>('[data-field]') ?? []) {
        const key = row.dataset['field'] as keyof Settings;
        next[key] = DEFAULTS[key];
      }
      fill(next as unknown as Settings);
    } else if (action === 'reset') {
      // Into the form like everything else here; Save is what makes it so. The
      // interface mode stays, or the window would fold up under the button.
      fill({ ...DEFAULTS, uiMode: current().uiMode });
    }
    return undefined;
  });

  // What is typed here is for these fields. A reader turns the page on an
  // arrow key or a space, and its listeners are further up the same path.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    backdrop.addEventListener(type, (event) => {
      if ((event as KeyboardEvent).key !== 'Escape') event.stopPropagation();
    });
  }

  const onKey = (event: KeyboardEvent): void => {
    // A shortcut being recorded takes its own Escape, as "never mind".
    if (event.key !== 'Escape' || recording || event.defaultPrevented) return;
    // One Escape closes one layer, across copies of the kit on the page (ours
    // and, say, Kemono's): one already handled is `defaultPrevented`, and so
    // is ours once handled.
    event.stopPropagation();
    event.preventDefault();
    // Escape from the question is "keep editing"; from the form, "close".
    if (!guard.hidden) setGuard(false);
    else requestClose?.();
  };
  document.addEventListener('keydown', onKey, true);

  // A language that arrives while the window is open redraws it where it
  // stands: same tab, same values, nothing typed lost.
  const unsubscribe = onLocaleChange(() => {
    if (panel !== backdrop) return;
    const state: Restore = { draft: current(), tab: active };
    closeNow(false);
    openSettings(context, state);
  });
  stopListening = (): void => {
    document.removeEventListener('keydown', onKey, true);
    unsubscribe();
    preview.dispose();
  };

  uiRoot().appendChild(backdrop);
  // Focus is where a phone's keyboard goes, and nobody asked for it yet.
  if (!isCompact()) body.querySelector<HTMLElement>('input:not([type=hidden]), button')?.focus();
}
