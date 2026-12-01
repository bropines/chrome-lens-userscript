import type { Target } from './detect.js';
import type { Corner, Rect } from './ui/geometry.js';

/**
 * Whether a picture is worth putting the button on unasked, and where on it.
 *
 * On hover the person points at a picture, and that is the whole question. A
 * pinned button points by itself, and "the most screen area among everything
 * over 50 pixels" put it wherever there was nothing better: on a share icon,
 * an avatar, a banner, a slide of a carousel that is not the one showing.
 *
 * All of this is guesswork about somebody else's markup, so it only decides
 * what is offered unasked. A tap on a picture still brings the button to it,
 * past the advert and the text tests, because a wrong refusal nobody can
 * overrule is worse than a button too many.
 */

// --- Adverts ----------------------------------------------------------------

/** Words that name an advert when they are a whole word of an id or a class. */
const AD_WORDS = new Set([
  'ad', 'ads', 'adv', 'advert', 'adverts', 'advertisement', 'advertising',
  'adsense', 'adsbygoogle', 'adbox', 'adslot', 'adunit', 'adfox', 'adriver',
  'sponsored', 'reklama', 'taboola', 'outbrain', 'mgid',
]);
/** Said next to one of those, it is about adverts rather than one: `no-ads`, `has-ad`. */
const ABOUT_WORDS = new Set(['no', 'non', 'not', 'has', 'with', 'without', 'hide', 'remove', 'after', 'before']);
const AD_PREFIX = /^(google_ads_|div-gpt-ad|yandex_rtb|adfox_|begun)/i;

/** Whether one id or class name says it is an advert's. Whole words only: `add`, `header` and `shadow` are not. */
export function namesAnAd(name: string): boolean {
  if (AD_PREFIX.test(name)) return true;
  const words = name
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  return words.some((word) => AD_WORDS.has(word)) && !words.some((word) => ABOUT_WORDS.has(word));
}

const AD_HOSTS = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'an.yandex.ru', 'yabs.yandex.ru',
  'adfox.ru', 'adriver.ru', 'taboola.com', 'outbrain.com', 'criteo.com', 'criteo.net', 'adnxs.com',
  'amazon-adsystem.com', 'mgid.com', 'exoclick.com', 'exosrv.com', 'juicyads.com', 'trafficjunky.net',
  'propellerads.com', 'adsterra.com', 'popads.net',
];

/** Whether an address belongs to an advertising network, subdomains included. */
export function isAdAddress(address: string): boolean {
  try {
    const host = new URL(address).hostname;
    return AD_HOSTS.some((known) => host === known || host.endsWith(`.${known}`));
  } catch {
    return false;
  }
}

const BANNERS = [
  [300, 250], [336, 280], [728, 90], [970, 90], [970, 250], [468, 60],
  [320, 50], [320, 100], [160, 600], [300, 600], [120, 600],
] as const;

/** An advertising unit's exact size, give or take a rounded pixel, or a strip no picture worth reading has. */
export function isBannerShape(width: number, height: number): boolean {
  if (height > 0 && width / height >= 3) return true;
  return BANNERS.some(([w, h]) => Math.abs(w - width) <= 1 && Math.abs(h - height) <= 1);
}

/**
 * Whether a link leaves the site. The last two labels of a host, or three when
 * the second is short (`co.uk`, `com.br`): not the public suffix list, and
 * only ever one half of a test.
 */
export function leavesSite(href: string, page: string): boolean {
  const site = (host: string): string => {
    const labels = host.split('.');
    const short = labels.length > 2 && (labels[labels.length - 2] ?? '').length <= 3;
    return labels.slice(short ? -3 : -2).join('.');
  };
  try {
    const to = new URL(href, page);
    if (!/^https?:$/.test(to.protocol)) return false;
    return site(to.hostname) !== site(new URL(page).hostname);
  } catch {
    return false;
  }
}

// --- Reading the page -------------------------------------------------------

/** The parent across a shadow boundary. */
function parentOf(element: Element): Element | null {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

/** `contains`, across shadow boundaries. */
function holds(outer: Element, inner: Element): boolean {
  for (let node: Element | null = inner; node; node = parentOf(node)) if (node === outer) return true;
  return false;
}

/** How much larger than its picture a container may be and still be about that picture alone. */
const HUGS = 3;
/** A fixed or sticky element shorter than this share of the screen is a bar or a floating button. */
const BAR = 0.35;
/** Round pictures up to this size are portraits of people, not pictures of text. */
const AVATAR_PX = 250;

export interface Judgement {
  /** An advert, by its link, its address, or the container made for it. */
  ad: boolean;
  /** Part of the site itself: an avatar, something in a menu, a bar or a floating button. */
  furniture: boolean;
}

function judge(target: Target): Judgement {
  const { element } = target;
  const box = element.getBoundingClientRect();
  const area = box.width * box.height;
  const short = Math.min(box.width, box.height);
  let ad = isAdAddress(target.url);
  let furniture = false;

  if (short <= AVATAR_PX && Math.abs(box.width - box.height) <= 2) {
    const radius = window.getComputedStyle(element).borderTopLeftRadius;
    const size = Number.parseFloat(radius);
    furniture = radius.includes('%') ? size >= 45 : size >= short * 0.45;
  }

  for (
    let node: Element | null = element;
    node && node !== document.body && node !== document.documentElement;
    node = parentOf(node)
  ) {
    const around = node.getBoundingClientRect();
    // `<main class="with-sidebar-ads">` holds everything on the page. A slot
    // made for an advert is about the size of it.
    if (!ad && around.width * around.height <= area * HUGS) {
      ad =
        [node.id, ...node.classList].some((name) => name !== '' && namesAnAd(name)) ||
        node.hasAttribute('data-ad-slot') ||
        node.hasAttribute('data-ad-client') ||
        node.hasAttribute('data-google-query-id') ||
        /^(advertisement|реклама)$/i.test((node.getAttribute('aria-label') ?? '').trim());
    }
    if (!ad && node instanceof HTMLAnchorElement && node.href) {
      ad =
        node.relList.contains('sponsored') ||
        isAdAddress(node.href) ||
        (isBannerShape(box.width, box.height) && leavesSite(node.href, window.location.href));
    }
    if (!furniture) {
      const role = node.getAttribute('role');
      const position = window.getComputedStyle(node).position;
      furniture =
        node.tagName === 'NAV' || role === 'navigation' || role === 'toolbar' ||
        ((position === 'fixed' || position === 'sticky') &&
          (around.height < window.innerHeight * BAR ||
            // A layer drawn over the whole page that no pointer can touch: a
            // devtools highlighter, a snow effect. Outranked while anything
            // pointable is in view, which is no longer a given.
            (target.kind === 'canvas' && !target.pointable)));
    }
    if (ad && furniture) break;
  }
  return { ad, furniture };
}

/** Markup settles as a page loads, so a judgement is kept a moment, not for good. */
const JUDGED_MS = 2000;
const judged = new WeakMap<HTMLElement, Judgement & { url: string; at: number }>();

export function judgementOf(target: Target): Judgement {
  const now = Date.now();
  const known = judged.get(target.element);
  if (known && known.url === target.url && now - known.at < JUDGED_MS) return known;
  const fresh = { ...judge(target), url: target.url, at: now };
  judged.set(target.element, fresh);
  return fresh;
}

/** The stack at a point, topmost first, without what `ours` names and down through shadow roots. */
function stackAt(x: number, y: number, ours: (element: Element) => boolean): Element[] {
  const read = (root: DocumentOrShadowRoot, seen: Set<Element>): Element[] => {
    const out: Element[] = [];
    for (const element of root.elementsFromPoint(x, y)) {
      // A shadow root's answer goes on into the document it sits in.
      if (seen.has(element) || ours(element)) continue;
      seen.add(element);
      if (element.shadowRoot) out.push(...read(element.shadowRoot, seen));
      out.push(element);
    }
    return out;
  };
  return read(document, new Set());
}

/** Whether an element hides what is under it, rather than being a clear layer for clicks. */
function covers(element: Element): boolean {
  if (/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(element.tagName)) {
    return Number(window.getComputedStyle(element).opacity) > 0.5;
  }
  const style = window.getComputedStyle(element);
  if (Number(style.opacity) <= 0.5) return false;
  const colour = style.backgroundColor;
  if (colour === 'transparent') return false;
  // `rgba(0, 0, 0, 0)` or `color(srgb 0 0 0 / 0)`; without an alpha it is opaque.
  const alpha = (colour.startsWith('rgba') ? /,\s*([\d.]+)\)$/ : /\/\s*([\d.]+)\)$/).exec(colour);
  return Number(alpha?.[1] ?? 1) > 0.5;
}

/**
 * Whether a picture can be seen where layout says it is.
 *
 * A rectangle on screen is not a picture on screen: a closed menu, the next
 * slide of a carousel and everything behind a dialog all have one. Asked at
 * five points; two that show it are enough, since a caption or a play button
 * over the middle is ordinary. A picture no pointer can reach is in no stack,
 * so for that only its own style can be asked.
 */
export function isShowing(target: Target, part: Rect, ours: (element: Element) => boolean): boolean {
  const { element } = target;
  // Older browsers lack it, and the options are ignored where they are unknown.
  if (
    typeof element.checkVisibility === 'function' &&
    !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  ) {
    return false;
  }
  if (!target.pointable) return true;

  let clear = 0;
  for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const) {
    const stack = stackAt(part.left + part.width * fx, part.top + part.height * fy, ours);
    const at = stack.indexOf(element);
    if (at < 0) continue;
    // What is inside it is part of it: a background's own text and buttons.
    if (stack.slice(0, at).some((above) => !holds(element, above) && covers(above))) continue;
    clear += 1;
    if (clear === 2) return true;
  }
  return false;
}

// --- Where on the picture ----------------------------------------------------

const CONTROLS =
  'a[href],button,input,select,textarea,summary,label,[role="button"],[role="link"],[role="menuitem"],' +
  '[role="tab"],[role="checkbox"],[role="switch"],[role="slider"],[onclick],[contenteditable="true"]';

/** A clickable thing up to this size is a control even if only its cursor says so. */
const SMALL_CONTROL_PX = 100;
/**
 * A control larger than this share of the picture's visible part is the
 * picture's own: a card's stretched link, the tap zones of a reader. Staying
 * off those would leave nowhere to be.
 */
const OWN_SHARE = 0.25;

/** Whether the row, put at `row`, would lie over one of the site's own controls or bars. */
export function wouldCover(
  row: Rect,
  target: Target,
  part: Rect,
  ours: (element: Element) => boolean
): boolean {
  const limit = part.width * part.height * OWN_SHARE;
  const seen = new Map<Element, boolean>();
  const inTheWay = (element: Element): boolean => {
    const known = seen.get(element);
    if (known !== undefined) return known;
    const box = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    const control =
      element.matches(CONTROLS) ||
      (style.cursor === 'pointer' && box.width <= SMALL_CONTROL_PX && box.height <= SMALL_CONTROL_PX);
    const bar =
      (style.position === 'fixed' || style.position === 'sticky') &&
      box.height < window.innerHeight * BAR;
    const answer = bar || (control && box.width * box.height <= limit);
    seen.set(element, answer);
    return answer;
  };

  for (const fx of [0.1, 0.5, 0.9]) {
    for (const fy of [0.15, 0.85]) {
      const top = stackAt(row.left + row.width * fx, row.top + row.height * fy, ours)[0];
      // What holds the picture - the link round it, the card - is not in the way.
      for (let node: Element | null = top ?? null; node && !holds(node, target.element); node = parentOf(node)) {
        if (inTheWay(node)) return true;
      }
    }
  }
  return false;
}

/** A corner to hang the row from, and how far along the picture's height from it, 0..1. */
export interface Spot {
  corner: Corner;
  along: number;
}

/**
 * Where to try, in order: the corner that was asked for, the one across from
 * it, the two at the other end, then down the side that was asked for.
 */
export function spotsFrom(corner: Corner): Spot[] {
  const across = (c: Corner): Corner => `${c[0]}${c[1] === 'l' ? 'r' : 'l'}` as Corner;
  const opposite = (c: Corner): Corner => `${c[0] === 't' ? 'b' : 't'}${c[1]}` as Corner;
  return [
    ...[corner, across(corner), opposite(corner), opposite(across(corner))].map((c) => ({ corner: c, along: 0 })),
    ...[0.25, 0.5, 0.75].map((along) => ({ corner, along })),
  ];
}

/** The rectangle to hang the row in for a spot: the picture's, less what is skipped. */
export function anchorFor(spot: Spot, part: Rect): Rect {
  const skipped = part.height * spot.along;
  // Named one by one: a DOMRect keeps these on its prototype, where a spread
  // finds none of them, and the row went to NaN - the left edge of the page.
  return {
    left: part.left,
    width: part.width,
    top: spot.corner[0] === 't' ? part.top + skipped : part.top,
    height: part.height - skipped,
  };
}
