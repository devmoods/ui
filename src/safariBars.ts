// The area behind the notch, and the toolbar, in Safari on iOS 26 and later.
//
// Safari fills them with the background color of a fixed element at that
// edge of the screen, like a header. It hit-tests the middle of the edge,
// 4px in, ignoring `pointer-events: none` and `inert`, and takes a fixed
// element that is at least 90% of the screen wide. With no background color,
// or one on an element of 10px or less, it takes the color from the pixels
// there. A see-through backdrop over the whole page does not count: Safari
// keeps the color it had, so the page is dimmed and the notch is not.
//
// While a popup dims the page, two bars that paint nothing give Safari the
// dimmed colors. They follow the backdrop as it fades and is swiped. Safari
// looks again only when a fixed element is added or removed, so the bars are
// put back in their place for each new color. Safari fades to each new color
// in 0.1s, so the steps do not show.
//
// The menu of ResponsiveSidebarAppLayout has bars of its own.

type Edge = 'top' | 'bottom';

const EDGES: Edge[] = ['top', 'bottom'];

interface Cover {
  /** The popup has closed. Its backdrop may still fade out. */
  closed: boolean;
}

/** What the bars show. Safari is left alone at an edge without a color. */
interface Shown extends Record<Edge, string | null> {
  parent: Element | null;
}

// Where Safari looks, in pixels from the edge.
const SAMPLE_INSET = 4;
// Safari takes no element that is narrower than this part of the screen, and
// one that is this tall too covers the whole page.
const MIN_SIZE = 0.9;
// How wide a popup at the edge must be to give that edge its own color. The
// top is filled from a drawer that covers most of a phone, like from the
// sidebar menu. Safari has one color for the whole width.
const MIN_POPUP_WIDTH: Record<Edge, number> = { top: 0.75, bottom: MIN_SIZE };
// Frames without change before the bars stop following the backdrop.
const STILL_FRAMES = 10;
const NOTHING: Shown = { top: null, bottom: null, parent: null };
// The bars of the sidebar menu.
const MENU_BAR = 'data-safari-bar';

/**
 * Only WebKit, the engine of Safari and of every browser on iOS, colors its
 * bars from fixed elements. Other browsers skip the work for the bars.
 */
export const isWebKit = () => navigator.vendor.startsWith('Apple');

function splitAlpha(color: string) {
  // The alpha is the 4th value of rgba() and hsla(), and comes after a
  // slash in other color functions, like `color(srgb 0 0 0.5 / 0.9)`.
  const legacy = /^(rgb|hsl)a\((.*),\s*([\d.]+)(%?)\s*\)$/.exec(color);
  if (legacy) {
    const alpha = Number(legacy[3]) / (legacy[4] ? 100 : 1);
    return { solid: `${legacy[1]}(${legacy[2]})`, alpha };
  }

  const modern = /^(.*?)\s*\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
  if (modern) {
    const alpha = Number(modern[2]) / (modern[3] ? 100 : 1);
    return { solid: `${modern[1]})`, alpha };
  }

  return { solid: color, alpha: !color || color === 'transparent' ? 0 : 1 };
}

const isVisible = (color: string) => splitAlpha(color).alpha > 0;

// A gradient or an image, without a color under it.
const isPicture = ({ backgroundColor, backgroundImage }: CSSStyleDeclaration) =>
  !isVisible(backgroundColor) && backgroundImage.includes('(');

/** `color`, with `opacity` times its own alpha, painted over `under`. */
function paintOver(color: string, opacity: number, under: string) {
  const { solid, alpha } = splitAlpha(color);
  const percent = Number((alpha * opacity * 100).toFixed(1));
  return `color-mix(in srgb, ${solid} ${percent}%, ${under})`;
}

/**
 * The color Safari shows for a fixed element with this background. It makes
 * a color that is at least 75% opaque solid, and blends a more see-through
 * one with the page. With no color, it shows the page.
 */
export function toSafariColor(background: string, page: string) {
  const { solid, alpha } = splitAlpha(background);
  if (alpha === 0) {
    return page;
  }
  return alpha >= 0.75 ? solid : paintOver(background, 1, page);
}

// The popups that dim the page, in the order they opened.
const covers = new Map<HTMLElement, Cover>();
// The elements Safari took the colors from before the first popup opened.
let sources: Record<Edge, Element | null> = { top: null, bottom: null };
let bars: Record<Edge, HTMLElement> | null = null;
let observer: MutationObserver | null = null;
let resizeObserver: ResizeObserver | null = null;
let shown = NOTHING;
let frame = 0;
let still = 0;

/**
 * Dims the area behind the notch and the toolbar with the page, while
 * `backdrop` shows. Call it when the popup opens, before the page is made
 * inert: the header is found with a hit test. Call the function it returns
 * when the popup closes or unmounts. The bars stay until the backdrop has
 * faded out.
 */
export function dimSafariBars(backdrop: HTMLElement) {
  // jsdom has no hit test, and no layout to look at.
  if (!isWebKit() || !document.elementsFromPoint) {
    return;
  }

  if (covers.size === 0) {
    sources = {
      top: findSource('top', backdrop),
      bottom: findSource('bottom', backdrop),
    };
    observe();
  }

  const cover: Cover = { closed: false };
  covers.set(backdrop, cover);
  observer?.observe(backdrop, { attributes: true });
  start();

  return () => {
    cover.closed = true;
    start();
  };
}

// The element with the color Safari shows at this edge, if any.
function findSource(edge: Edge, backdrop: HTMLElement) {
  // The bars of an open sidebar menu. Their color is also right after the
  // menu has closed: they fade to the color of the header.
  const menuBar = document.querySelector(
    `[${MENU_BAR}="${edge}"][data-visible]`,
  );
  if (menuBar) {
    return menuBar;
  }

  const x = window.innerWidth / 2;
  const y = edge === 'top' ? SAMPLE_INSET : window.innerHeight - SAMPLE_INSET;
  // Look past the popup. One that mounts open is on the page already.
  const portal = backdrop.parentElement;
  const hit = document
    .elementsFromPoint(x, y)
    .find((element) => !portal?.contains(element) && isPainted(element));
  if (hit && isFixed(hit)) {
    return hit;
  }

  return findNoninteractive(y, portal);
}

// Has a background of its own that is wide enough for Safari, so not a logo.
function isPainted(element: Element) {
  const style = getComputedStyle(element);
  return (
    (isVisible(style.backgroundColor) || isPicture(style)) &&
    element.getBoundingClientRect().width >= window.innerWidth * MIN_SIZE
  );
}

function isFixed(element: Element) {
  let ancestor: Element | null = element;
  while (
    ancestor &&
    !['fixed', 'sticky'].includes(getComputedStyle(ancestor).position)
  ) {
    ancestor = ancestor.parentElement;
  }
  return ancestor !== null;
}

// The hit test of the page misses a header with `pointer-events: none`, but
// the one of Safari does not. This looks at every element, so only when the
// hit test found nothing, once for each time a popup opens.
function findNoninteractive(y: number, portal: Element | null) {
  let found: Element | null = null;

  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element);
    if (style.pointerEvents !== 'none' || !isVisible(style.backgroundColor)) {
      continue;
    }

    const { top, bottom, height } = element.getBoundingClientRect();
    if (
      top <= y &&
      bottom >= y &&
      // Not a layer over or under the whole page.
      height < window.innerHeight * MIN_SIZE &&
      isPainted(element) &&
      isFixed(element) &&
      !portal?.contains(element) &&
      element.checkVisibility?.({
        opacityProperty: true,
        visibilityProperty: true,
      })
    ) {
      // The last one is on top.
      found = element;
    }
  }

  return found;
}

// What can change the colors while the backdrop is still.
function observe() {
  observer = new MutationObserver(start);
  resizeObserver = new ResizeObserver(start);

  for (const edge of EDGES) {
    const source = sources[edge];
    if (source) {
      // Its size is 0 when it is removed or hidden.
      resizeObserver.observe(source);
    }

    // The header can get a new color from any element it is in, and a theme
    // switch changes `html`.
    let element: Element | null = source ?? document.body;
    for (; element; element = element.parentElement) {
      observer.observe(element, { attributes: true });
    }
  }

  // A sheet and a drawer can get narrower than the screen.
  window.addEventListener('resize', start);
}

function start() {
  still = 0;
  frame ||= requestAnimationFrame(update);
}

function stop() {
  observer?.disconnect();
  observer = null;
  resizeObserver?.disconnect();
  resizeObserver = null;
  window.removeEventListener('resize', start);

  sources = { top: null, bottom: null };
  show(NOTHING);
}

function show(next: Shown) {
  if (
    next.top === shown.top &&
    next.bottom === shown.bottom &&
    next.parent === shown.parent
  ) {
    return;
  }

  bars ??= { top: createBar('top'), bottom: createBar('bottom') };
  for (const edge of EDGES) {
    const color = next[edge];
    if (color) {
      bars[edge].style.backgroundColor = color;
      // Also when it is there already, so Safari looks again.
      next.parent?.append(bars[edge]);
    } else {
      bars[edge].remove();
    }
  }

  shown = next;
  still = 0;
}

const isShown = (element: HTMLElement) => {
  const { display, visibility } = getComputedStyle(element);
  return element.isConnected && display !== 'none' && visibility !== 'hidden';
};

function update() {
  frame = 0;
  for (const [backdrop, cover] of covers) {
    // A popup that opens is hidden for a moment too, so only after it closed.
    if (cover.closed && !isShown(backdrop)) {
      covers.delete(backdrop);
    }
  }
  if (covers.size === 0) {
    stop();
    return;
  }

  // Stays until the backdrop is hidden, not just faded out. Until then it
  // covers the header where Safari looks.
  const visible = [...covers.keys()].filter(isShown);
  show({
    top: getColor('top', visible),
    bottom: getColor('bottom', visible),
    // In the same place as the last popup, as that can be in the top layer.
    parent: visible.at(-1)?.parentElement ?? null,
  });

  // Goes on while a transition runs, else stops after a few frames without
  // change, like while a finger rests on a sheet. A new move starts it again.
  still += 1;
  const running = visible.some((element) => element.getAnimations().length > 0);
  if (running || still < STILL_FRAMES) {
    frame = requestAnimationFrame(update);
  }
}

// What Safari would show at this edge if it saw the popups. Null when no
// popup changes it, like one with a see-through backdrop, and when the color
// is not known.
function getColor(edge: Edge, backdrops: HTMLElement[]) {
  const source = sources[edge];
  const page = getPageColor();
  let color = page;
  let changed = false;

  if (source && hasColor(source)) {
    const style = getComputedStyle(source);
    // Safari takes the color from the pixels, and a page can not read them.
    if (isPicture(style)) {
      return null;
    }
    color = toSafariColor(style.backgroundColor, page);
  }

  for (const backdrop of backdrops) {
    const { backgroundColor, opacity } = getComputedStyle(backdrop);
    // The popup is on top of the dimmed page, and can be see-through too.
    for (const fill of [backgroundColor, getPopupColor(edge, backdrop)]) {
      if (isVisible(fill)) {
        color = paintOver(fill, Number(opacity), color);
        changed = true;
      }
    }
  }
  return changed ? color : null;
}

// The header can be removed or hidden under the popup. Then Safari shows the
// page. The bar of a menu that has closed is hidden, but has the color of the
// header.
const hasColor = (source: Element) =>
  source.isConnected &&
  (source.hasAttribute(MENU_BAR) || source.getBoundingClientRect().height > 0);

function getPageColor() {
  const color = [document.documentElement, document.body]
    .map((element) => getComputedStyle(element).backgroundColor)
    .find(isVisible);
  return color ?? 'var(--colors-surface)';
}

// The color of a popup that covers this edge, like a drawer at the top and
// a sheet at the bottom. Transparent when it does not.
function getPopupColor(edge: Edge, backdrop: HTMLElement) {
  // Ariakit puts the id of the popup on its backdrop.
  const popup = document.getElementById(backdrop.dataset.backdrop ?? '');
  if (!popup) {
    return 'transparent';
  }
  // A sheet moves when the on-screen keyboard opens and closes.
  observer?.observe(popup, { attributeFilter: ['class', 'style'] });

  // Where it is without `transform`, so not where it slides or is swiped.
  // The Picker has it in a wrapper that is placed on the screen.
  let top = 0;
  for (
    let element: Element | null = popup;
    element instanceof HTMLElement;
    element = element.offsetParent
  ) {
    top += element.offsetTop;
  }

  // Sizes are rounded to whole pixels.
  const atEdge =
    edge === 'top'
      ? top < 1
      : top + popup.offsetHeight > window.innerHeight - 1;
  return atEdge &&
    popup.offsetWidth >= window.innerWidth * MIN_POPUP_WIDTH[edge]
    ? getComputedStyle(popup).backgroundColor
    : 'transparent';
}

// Full width, 24px tall and over the point where Safari looks. The
// background is clipped to an empty content box, so it paints nothing.
function createBar(edge: Edge) {
  const bar = document.createElement('div');
  bar.setAttribute('data-safari-dim', edge);
  bar.setAttribute('aria-hidden', 'true');
  Object.assign(bar.style, {
    position: 'fixed',
    [edge]: '-8px',
    left: '0',
    right: '0',
    height: '0',
    padding: '12px 0',
    backgroundClip: 'content-box',
    pointerEvents: 'none',
    // Over the popup too. A drawer is where Safari looks.
    zIndex: '2147483647',
  });
  return bar;
}
