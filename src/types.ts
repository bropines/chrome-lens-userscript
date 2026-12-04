/** Shared domain types. Everything crossing a module boundary is described here. */

/**
 * Bytes backed by a plain ArrayBuffer.
 *
 * TypeScript 5.7 split Uint8Array by its backing buffer, and the DOM's
 * BufferSource / BlobPart reject the SharedArrayBuffer-capable default. Every
 * buffer here comes from a fetch or an allocation, never shared memory.
 */
export type Bytes = Uint8Array<ArrayBuffer>;

/** A bounding box in normalized image coordinates, with rotation in degrees. */
export interface Geometry {
  /** Centre x, 0..1 of the image width. */
  cx: number;
  /** Centre y, 0..1 of the image height. */
  cy: number;
  /** Width, 0..1 of the image width. */
  w: number;
  /** Height, 0..1 of the image height. */
  h: number;
  /** Clockwise rotation in degrees, converted from the server's radians. */
  angle: number;
}

/** The inpainted patch the server produces to erase the source text. */
export interface BackgroundImage {
  /** WebP with alpha. */
  bytes: Bytes;
  /** Vertical padding as a fraction of the line height. */
  vPad: number;
  /** Horizontal padding, also a fraction of the line HEIGHT, not width. */
  hPad: number;
}

/** One line of translated text, ready to render. */
export interface TranslatedLine {
  /** `[start, end)` ranges into the paragraph translation, in UTF-16 code units. */
  words: Array<[number, number]>;
  /** Foreground colour as aRGB. */
  textColor: number;
  /** Background colour as aRGB. */
  bgColor: number;
  /** Borrowed from the detected line: the server sends none for translated text. */
  geometry: Geometry | null;
  background: BackgroundImage | null;
}

export interface TranslationBlock {
  /** The whole paragraph translation; lines index into this. */
  translation: string;
  /** The detected paragraph's box - the area reflowed text is laid out in. */
  geometry: Geometry | null;
  sourceLang: string;
  targetLang: string;
  writingDirection: WritingDirection;
  alignment: Alignment;
  lines: TranslatedLine[];
}

export interface OcrWord {
  text: string;
  separator: string;
  geometry: Geometry | null;
  /** Present only when the server classified the word as a formula. */
  type?: 'FORMULA';
  latex?: string;
}

export interface OcrLine {
  text: string;
  words: OcrWord[];
  geometry: Geometry | null;
}

export interface OcrParagraph {
  writingDirection: WritingDirection;
  geometry: Geometry | null;
  lines: OcrLine[];
}

/** A box in the picture's own proportions: 0..1 on both axes, unrotated. */
export interface NormalizedBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/** Something Lens recognised as a thing - what Chrome draws as a tappable dot. */
export interface DetectedObject {
  id: string;
  geometry: Geometry | null;
}

export interface LensResult {
  contentLanguage: string;
  ocr: OcrParagraph[];
  blocks: TranslationBlock[];
  /**
   * What a person changed by hand in the quick editor, by paragraph index.
   * Kept on the answer because the answer is what is cached and stored: an
   * edit then follows the picture under any address, and across reloads.
   */
  edits?: Edits;
}

/**
 * One paragraph as a person corrected it. Everything is optional, and an
 * absent field is the renderer's own choice.
 */
export interface BlockEdit {
  /** Replaces the translation; the paragraph is then set as one text area. */
  text?: string;
  /** Multiplies the size the renderer chose, 1 being unchanged. */
  scale?: number;
  /** `#rrggbb`, over the settings' colour and the server's. */
  color?: string;
  outline?: string;
  /** Where the text moves to, as a fraction of the picture's width and height. */
  dx?: number;
  dy?: number;
  /** The source is erased and nothing is written. */
  hidden?: boolean;
  /** The paragraph is left as the picture has it: not erased, not written. */
  original?: boolean;
}

/** Keyed by the paragraph's index in `blocks`. */
export type Edits = Record<number, BlockEdit>;

export const WritingDirection = {
  LeftToRight: 0,
  RightToLeft: 1,
  TopToBottom: 2,
} as const;
export type WritingDirection = (typeof WritingDirection)[keyof typeof WritingDirection];

export const Alignment = {
  Left: 0,
  Right: 1,
  Center: 2,
} as const;
export type Alignment = (typeof Alignment)[keyof typeof Alignment];

export type VerticalTextMode = 'auto' | 'keep' | 'horizontal';
/** Whether a horizontal paragraph is laid out again: never, when it is a bubble that needs it, always. */
export type ReflowMode = 'off' | 'auto' | 'on';
export type HotkeyModifier = 'alt' | 'ctrl' | 'shift' | 'none';
export type ButtonMode = 'auto' | 'hover' | 'pinned';
export type PeekKey = 'off' | 'backquote' | 'shift' | 'control';
export type UiMode = 'simple' | 'pro';
/** Light or dark for our own surfaces; 'auto' follows the system. */
/**
 * The look of menus and panels: the system's light or dark, either one fixed,
 * or one of userscript-ui-kit's palettes by its id.
 */
export type UiTheme =
  | 'auto'
  | 'light'
  | 'dark'
  | 'midnight'
  | 'dim'
  | 'nord'
  | 'dusk'
  | 'forest'
  | 'rose'
  | 'coffee'
  | 'sepia'
  | 'paper';
/** The colour of the primary controls: the theme's own, or one of the kit's accents. */
export type UiAccent = 'zinc' | 'blue' | 'cyan' | 'green' | 'yellow' | 'orange' | 'red' | 'pink' | 'violet';
/** What the main button does when pressed. */
export type MainAction = 'translate' | 'search' | 'ask' | 'area' | 'menu';
/** What holding it down does; 'peek' shows the original while held. */
export type LongPressAction = 'peek' | MainAction | 'none';
export type ButtonSize = 's' | 'm' | 'l';
/** Which corner of the picture the controls hang from. */
export type ButtonCorner = 'tr' | 'tl' | 'br' | 'bl';

/**
 * What is asked of Lens, and what is sent to ask it.
 *
 * The upload settings belong here rather than with the drawing: they decide
 * what the server is shown, and the renderer works from the decoded image and
 * never from the JPEG.
 */
export interface LensOptions {
  targetLang: string;
  sourceLang: string;
  ocrLang: string;
  region: string;
  timeZone: string;
  apiKey: string;
  timeoutMs: number;
  maxArea: number;
  maxSide: number;
  jpegQuality: number;
  /**
   * Cut a long strip into overlapping tiles and ask about each.
   *
   * A webtoon page of 800x12000 is bound by `maxSide`, not by the area: it
   * goes up 107 pixels wide and its text is dots. 'auto' tiles only such a
   * picture (see lens/tiles.ts); 'off' always sends one upload, as Chromium
   * does. Left out, it is 'auto'. It is asked of Lens rather than drawn, so it
   * lives here - and it is part of what an answer is cached under.
   */
  tileLongImages?: 'auto' | 'off';
}

/**
 * How the answer is drawn.
 *
 * Every field here changes the picture, and nothing outside it does - which is
 * what lets the render cache key itself on this type exhaustively instead of
 * naming the settings that do not matter and hoping none is forgotten.
 */
export interface RenderOptions {
  fontFamily: string;
  /** CSS font weight, 100..900. 400 is what every build before this drew. */
  fontWeight: number;
  /**
   * Colours to draw with instead of the ones Lens reports, as `#rrggbb`.
   * Empty follows the server, which is what Chromium does: it samples the
   * source text and its background, and is usually right.
   */
  textColor: string;
  outlineColor: string;
  /** The flat colour behind text where no inpainted patch is used. */
  fillColor: string;
  drawBackground: boolean;
  /**
   * Multiplier on the padding of the server's inpainted patch.
   *
   * 1 is Chromium's formula exactly, and the formula itself is not up for
   * change (see AGENTS.md); this only scales its result, for a source whose
   * glyph edges show outside the patch.
   */
  patchPadding: number;
  verticalText: VerticalTextMode;
  /**
   * Smallest size, in CSS pixels as displayed, that translated text is allowed
   * to render at. Lens fits text to the original line box, which on a large
   * image shown small means single-digit pixels. 0 turns the floor off.
   */
  minReadablePx: number;
  /** Canvas is rendered at this multiple of the image's natural size. */
  supersample: number;
  /**
   * Longest side of the rendered canvas, in pixels, whatever the multiple
   * above asks for: a large photo at 3x is a bitmap of hundreds of megabytes.
   */
  maxCanvasSide: number;
  /** The readable-size floor manga mode raises `minReadablePx` to, in CSS px. */
  mangaMinPx: number;
  /**
   * Manga preset. Speech bubbles are round and the detected paragraph box hugs
   * the glyphs, so reflowed text is forced into a column far narrower than the
   * bubble actually is. This widens the layout area, raises the size floor and
   * always reflows vertical source text.
   */
  mangaMode: boolean;
  /** How much wider than the detected paragraph box to lay text out, in manga mode. */
  mangaBoxGrowth: number;
  /**
   * Multiplier on the outline Chromium draws behind translated text
   * (fontSize * 0.02 per offset). 0 removes it; higher values help when the
   * inpainting leaves a lot of the source showing through.
   */
  outlineScale: number;
  /**
   * How to erase the source text.
   *   'patch' - the server's inpainted patches, as Chromium does. Faithful, but
   *             it leaves the anti-aliased edges of the original glyphs behind.
   *   'hull'  - cover the convex hull of the line boxes with the line's
   *             background colour. Wipes the residue; only right where that
   *             colour is flat, which in a speech bubble it is.
   */
  eraseMode: 'patch' | 'hull';
  /** How far past the text's hull to extend the cover, as a fraction of line height. */
  hullPadding: number;
  /**
   * Lay a horizontal paragraph out again instead of keeping the server's lines.
   *
   * Chromium repeats the detected layout: one source line, one drawn line, at
   * the box the server reported for it. Faithful, and it leaves nothing to
   * adjust - the gap between two lines is the source's, so `lineSpacing` has
   * nothing to act on. Re-wrapping makes the paragraph one text area, which is
   * what a speech bubble actually is.
   *
   * A vertical column is re-wrapped regardless: horizontal text cannot occupy
   * a tall narrow box at all.
   *
   * 'auto' re-wraps only a paragraph that is a bubble's column - several short
   * lines stacked on one axis - and only when its translation cannot be set
   * line by line at a readable size. Everything else is left as Chromium has
   * it. This was a switch once; the renderer still takes `true` and `false`
   * for 'on' and 'off', from a caller that has not caught up.
   */
  reflowHorizontal: ReflowMode;
  /**
   * Wrap re-set text to the bubble's own outline, read from the picture.
   *
   * A bubble is round and a paragraph box is not: a rectangle that stays
   * inside the bubble wastes its middle, and one that uses the middle crosses
   * the outline at the corners. Off, re-wrapped text gets the rectangle - for
   * a page whose bubbles are textured or open, where the outline is misread,
   * and for anyone who wants the same layout whatever is in the picture.
   */
  bubbleShape: boolean;
  /**
   * Let the readable-size floor give way rather than the layout.
   *
   * The floor raises text past what its box can hold, and a re-wrapped
   * paragraph that outgrows its room is one written across the next bubble.
   * With this on, the size yields until the paragraph fits the space between
   * its neighbours - which is also why that space is measured against them
   * rather than guessed at with a fixed multiple.
   */
  fitToBox: boolean;
  /**
   * Never draw re-wrapped text below the readable-size floor.
   *
   * By default the room wins: on a tight bubble the size goes under the floor
   * rather than the text over the neighbour, and raising the minimum there
   * does nothing. With this on the floor is a floor. Both steps that shrink
   * stop at it, `fitToBox` included, and what is still too big spills past
   * its room, kept inside the picture. Left out, it is off.
   */
  keepMinSize?: boolean;
  /**
   * Line spacing as a multiple of the font size, for reflowed paragraphs.
   *
   * It only reaches text that was re-wrapped - a vertical column set
   * horizontally, or manga mode. Everywhere else each line is placed at the box
   * the server reported for it, and there is no spacing to set.
   */
  lineSpacing: number;
  /**
   * Override the alignment the server reports. 'auto' follows it, which is what
   * Chromium does; the rest force a side, which is usually what you want once
   * the text has been reflowed into a different shape than the source.
   */
  textAlign: 'auto' | 'left' | 'center' | 'right';
}

/** What is remembered of Lens's answers, and for how long. */
export interface CacheOptions {
  /**
   * Keep Lens's answers across reloads, keyed by what the picture *is*.
   *
   * The in-memory cache dies with the page, so reopening a chapter asked the
   * same questions again. Only the answer is kept; the picture is drawn again
   * locally, which costs milliseconds and no bytes at all.
   */
  persistCache: boolean;
  /**
   * How much of Lens's answers to keep in memory, in bytes. Weighed by the
   * inpainted patches, which dominate. 0 disables caching.
   */
  cacheBytes: number;
  /**
   * How much to keep across reloads, in bytes. A separate allowance from the
   * one in memory; left out, it is the same size.
   */
  storeBytes?: number;
}

/**
 * Everything the engine needs, and nothing it does not.
 *
 * The split is the public surface: a host embedding this asks Lens and draws
 * the answer with these, while `AppSettings` below is this userscript's own
 * business - a different front end has its own button, its own hotkey and its
 * own idea of what counts as an image, and should not have to invent values
 * for ours in order to translate a picture.
 */
export interface EngineOptions extends LensOptions, RenderOptions, CacheOptions {}

/** How this userscript behaves. No engine module may read any of these. */
export interface AppSettings {
  enabled: boolean;
  showButton: boolean;
  /**
   * Whether the buttons come up over a video and over what sits on one. Off by
   * default: a player is hovered constantly on the way to its controls, and a
   * frame of a video is rarely what anyone came to translate. The shortcuts
   * still reach it.
   */
  videoButton: boolean;
  /**
   * Translate pictures as they come into view, on every site where the rule
   * is the default. A site set to auto-translate does it regardless; a site
   * switched off never does.
   */
  autoTranslate: boolean;
  /** How much of a picture must be on screen, 0..1 of whichever is smaller: the picture or the viewport. */
  autoVisible: number;
  /** The picture's shorter displayed side, in CSS pixels, below which it is left alone. */
  autoMinPx: number;
  /** Look at the pixels first and leave alone what has nothing like text in it. */
  autoTextCheck: boolean;
  /** Requests to Lens per minute that translating as you scroll may make; answers kept from before are free. */
  autoPerMinute: number;
  /**
   * When the translate button is on screen.
   *   'auto'   - pinned on a touch screen, on hover everywhere else.
   *   'hover'  - only while the cursor is over an image.
   *   'pinned' - always, over whichever image fills most of the viewport.
   */
  buttonMode: ButtonMode;
  /**
   * The four below are about the pinned button, which picks its picture itself
   * (see offer.ts): the shorter displayed side it settles for, in CSS pixels,
   */
  pinMinPx: number;
  /** whether it stays off adverts, which batches and automatic translation then skip too, */
  skipAds: boolean;
  /** whether it looks at the pixels first and passes by what has nothing like text in it, */
  buttonTextCheck: boolean;
  /** and whether it moves to another corner rather than cover the site's own controls. */
  dodgeControls: boolean;
  /** Whether the row gains the scan button over a picture found to hold a QR code. */
  qrHint: boolean;
  /** Whether a scanned plain web address is opened at once rather than shown. */
  qrOpen: boolean;
  hotkey: HotkeyModifier;
  /**
   * Key chords, one per action, written as `Alt+Shift+KeyT` (see
   * ui/shortcuts.ts); empty is unbound.
   *
   * Settings rather than fixed bindings because a chord nobody asked for is
   * exactly what a page's own shortcuts collide with, and Option+Shift+T types
   * a character on a Mac. Only translate-all is bound out of the box, as it
   * always was.
   */
  keyTranslateAll: string;
  keyTranslate: string;
  keySearch: string;
  keyAsk: string;
  keyArea: string;
  keyCopy: string;
  keyUndoAll: string;
  /**
   * A key that, while held, shows the original under every translation.
   * Holding the button down does the same for one picture and needs no key.
   */
  peekKey: PeekKey;
  /** Smallest rendered box, in CSS pixels, that counts as a picture. */
  minImageSize: number;
  renderMode: RenderMode;
  /**
   * How much of the script is put in front of the person using it.
   *   'simple' - translate, search, ask, copy; a handful of settings.
   *   'pro'    - also a region, Lens's detected objects, picking words out of
   *              the recognised text, and every setting there is.
   * Nothing is switched off by 'simple'; it only decides what is shown.
   */
  uiMode: UiMode;
  /** The question the "ask AI" field starts out with. May be empty. */
  aiPrompt: string;
  /**
   * Run inside iframes. A frame sleeps until it is big enough to be a page and
   * holds a picture (see frame.ts); off, a frame does nothing at all.
   */
  frames: boolean;
  /**
   * When the browser translates the page (Chrome's translate bar, and any
   * browser that marks the page's language), translate its pictures too, into
   * the same language; "Show original" takes them down.
   */
  followPageTranslation: boolean;
  /**
   * Opacity of the backgrounds of the menu, panels, messages and tool bar, in
   * percent (40..100). The text on them is never faded.
   */
  popupOpacity: number;
  /** Light or dark menus and panels; never the controls over a picture. */
  uiTheme: UiTheme;
  /** The colour of switches, primary buttons, focus rings and the main button. */
  uiAccent: UiAccent;
  /** Interface language: 'auto' follows the browser, otherwise a locale code. */
  language: string;
  /** Opacity of a finished translation over its picture, in percent. */
  coverOpacity: number;
  /**
   * The controls over a picture: every button in order, the ones shown in the
   * row marked with a trailing `*` (see ui/buttons.ts).
   */
  buttons: string;
  mainAction: MainAction;
  longPressAction: LongPressAction;
  /** The main button does whatever was last chosen from the menu. */
  repeatLast: boolean;
  buttonSize: ButtonSize;
  buttonCorner: ButtonCorner;
  /** Opacity of the controls while the cursor is not on them, in percent. */
  idleOpacity: number;
  /** How long the controls stay after the cursor leaves the picture, in ms. */
  hideDelayMs: number;
  /** How long the cursor lingers before the secondary buttons join the main one. */
  extrasDelayMs: number;
  buttonLabels: boolean;
  /** How long a press has to last to count as a hold, in ms. */
  holdMs: number;
  /** Pictures translated at once by a batch or by auto-translate. */
  concurrency: number;
  /** Start the "ask AI" field from the last question asked, not the default. */
  rememberQuestion: boolean;
  /** Language of the results page; empty follows the translation target. */
  searchLang: string;
  searchTheme: 'auto' | 'light' | 'dark';
  /** Open results behind the current tab, where the host can. */
  backgroundTabs: boolean;
}

export interface Settings extends EngineOptions, AppSettings {}

/** An image encoded and sized the way Chromium would send it. */
export interface PreparedImage {
  imageBytes: Bytes;
  /** Size of the uploaded bytes, after Chromium's downscale rule. */
  width: number;
  height: number;
  /**
   * The decoded pixels, at natural size. Reused for rendering so a
   * cross-origin image that tainted the element's own canvas still works.
   */
  source: CanvasImageSource;
  sourceWidth: number;
  sourceHeight: number;
  /** Frees the source when it is an ImageBitmap. */
  release(): void;
}

export type RenderMode = 'canvas' | 'overlay';
