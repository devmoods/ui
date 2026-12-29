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

type Sources = Partial<Record<Edge, Element>>;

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
// The most elements to look at for a header that the hit test misses.
const MAX_SCAN = 1000;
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
  const legacy = /^(rgb|hsl)a\((.*),\s*([\d.]+(?:e[+-]?\d+)?)(%?)\s*\)$/i.exec(
    color,
  );
  if (legacy) {
    const alpha = Number(legacy[3]) / (legacy[4] ? 100 : 1);
    return { solid: `${legacy[1]}(${legacy[2]})`, alpha };
  }

  const modern = /^(.*?)\s*\/\s*([\d.]+(?:e[+-]?\d+)?)(%?)\s*\)$/i.exec(color);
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
// The elements Safari would take the colors from without the popups.
let sources: Sources = {};
let bars: Record<Edge, HTMLElement> | null = null;
let popupObserver: MutationObserver | null = null;
let pageObserver: MutationObserver | null = null;
let pageChanged = false;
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

  const isFirst = covers.size === 0;
  const cover: Cover = { closed: false };
  covers.set(backdrop, cover);
  if (isFirst) {
    sources = findSources(EDGES);
    observePage();
  }

  popupObserver ??= new MutationObserver((records) => {
    const isDimBar = (node: Node) =>
      node === bars?.top || node === bars?.bottom;
    const changed = records.some(
      (record) =>
        record.type === 'attributes' ||
        [...record.addedNodes, ...record.removedNodes].some(
          (node) => !isDimBar(node),
        ),
    );
    if (changed) {
      start();
    }
  });
  popupObserver.observe(backdrop, { attributes: true });
  if (backdrop.parentElement) {
    popupObserver.observe(backdrop.parentElement, { childList: true });
  }
  start();

  return () => {
    cover.closed = true;
    start();
  };
}

function getSamplePoint(edge: Edge) {
  return {
    x: window.innerWidth / 2,
    y: edge === 'top' ? SAMPLE_INSET : window.innerHeight - SAMPLE_INSET,
  };
}

// Has a background of its own, so not only the one of what it is in.
function isPainted(element: Element) {
  const style = getComputedStyle(element);
  return isVisible(style.backgroundColor) || isPicture(style);
}

// Shows where Safari looks, and is wide enough for it, so not a logo.
function isAtEdge(element: Element, edge: Edge) {
  const { x, y } = getSamplePoint(edge);
  const rect = element.getBoundingClientRect();
  return (
    rect.width >= window.innerWidth * MIN_SIZE &&
    rect.left <= x &&
    rect.right >= x &&
    rect.top <= y &&
    rect.bottom >= y &&
    // Safari has had this since 17.4, long before it colored the bars.
    (element.checkVisibility?.({
      opacityProperty: true,
      visibilityProperty: true,
    }) ??
      true)
  );
}

// Not `body`: Ariakit makes it fixed on iOS to lock the page.
function isFixed(element: Element) {
  let ancestor: Element | null = element;

  while (ancestor && ancestor !== document.body) {
    if (['fixed', 'sticky'].includes(getComputedStyle(ancestor).position)) {
      return true;
    }
    ancestor = ancestor.parentElement;
  }
  return false;
}

// The elements with the colors Safari shows at these edges, if any.
function findSources(edges: Edge[]) {
  const found: Sources = {};
  const missing = new Map<Edge, Element[]>();
  // Look past the popups. One that mounts open is on the page already.
  const portals = [...covers.keys()].map((backdrop) => backdrop.parentElement);

  for (const edge of edges) {
    // The bars of an open sidebar menu. Their color is also right after the
    // menu has closed: they fade to the color of the header.
    const menuBar = document.querySelector(
      `[${MENU_BAR}="${edge}"][data-visible]`,
    );
    if (menuBar) {
      found[edge] = menuBar;
      continue;
    }

    const { x, y } = getSamplePoint(edge);
    const hits = document.elementsFromPoint(x, y);
    const hit = hits.find(
      (element) =>
        isPainted(element) &&
        isAtEdge(element, edge) &&
        !portals.some((portal) => portal?.contains(element)),
    );
    if (hit && isFixed(hit)) {
      found[edge] = hit;
    } else {
      missing.set(edge, hits);
    }
  }

  return missing.size > 0
    ? { ...found, ...findMissed(missing, portals) }
    : found;
}

// The hit test of the page misses a header with `pointer-events: none`, one
// that is inert and one behind a native modal <dialog>. The one of Safari
// does not. `edges` has what the hit test did find.
//
// Most pages have no fixed footer, so this runs almost each time a popup
// opens. It looks at the outer elements first and stops after some, so a page
// with a long table does not take longer: a header is not that deep.
function findMissed(edges: Map<Edge, Element[]>, portals: (Element | null)[]) {
  const found: Sources = {};
  const queue: Element[] = [document.body];

  // The queue grows while the loop runs.
  for (const element of queue) {
    if (portals.includes(element)) {
      continue;
    }

    for (
      let child = element.firstElementChild;
      child && queue.length < MAX_SCAN;
      child = child.nextElementSibling
    ) {
      queue.push(child);
    }

    if (!isPainted(element)) {
      continue;
    }
    for (const [edge, hits] of edges) {
      if (
        isAtEdge(element, edge) &&
        !hits.includes(element) &&
        // Not a layer over or under the whole page.
        element.getBoundingClientRect().height <
          window.innerHeight * MIN_SIZE &&
        isFixed(element)
      ) {
        // The last one is on top.
        found[edge] = element;
      }
    }
  }

  return found;
}

// What can change the colors while the backdrop is still.
function observePage() {
  pageObserver = new MutationObserver(onPageChange);
  for (const edge of EDGES) {
    observeSource(sources[edge]);
  }

  // A sheet and a drawer can get narrower than the screen.
  window.addEventListener('resize', onPageChange);
  // A header can fade or slide away.
  document.addEventListener('transitionend', onPageChange);
}

// A header can get a new color from any element it is in, and be removed or
// replaced with one of them. A theme switch changes `html`.
function observeSource(source: Element | undefined) {
  let element: Element | null = source ?? document.body;

  for (; element; element = element.parentElement) {
    pageObserver?.observe(element, { attributes: true, childList: true });
  }
}

function onPageChange() {
  pageChanged = true;
  start();
}

// Safari would show the page at an edge where the header is gone. The bar of
// a menu that has closed is hidden, but has the color of the header.
const hasSource = (edge: Edge) => {
  const source = sources[edge];
  return (
    source?.isConnected &&
    (source.hasAttribute(MENU_BAR) || isAtEdge(source, edge))
  );
};

// Looks for a new header when the one that was there is gone. Without one,
// the old one stays, as it can come back.
function updateSources() {
  const gone = EDGES.filter((edge) => sources[edge] && !hasSource(edge));
  if (gone.length === 0) {
    return;
  }

  const found = findSources(gone);

  for (const edge of gone) {
    if (found[edge]) {
      sources[edge] = found[edge];
      observeSource(found[edge]);
    }
  }
}

function start() {
  still = 0;
  frame ||= requestAnimationFrame(update);
}

function stop() {
  popupObserver?.disconnect();
  popupObserver = null;
  pageObserver?.disconnect();
  pageObserver = null;
  window.removeEventListener('resize', onPageChange);
  document.removeEventListener('transitionend', onPageChange);

  sources = {};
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

  if (pageChanged) {
    pageChanged = false;
    updateSources();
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
  const running = visible.some((element) =>
    element
      .getAnimations()
      .some(
        (animation) => animation.playState === 'running' || animation.pending,
      ),
  );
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

  if (source && hasSource(edge)) {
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

function getPageColor() {
  const color = [document.documentElement, document.body]
    .map((element) => getComputedStyle(element).backgroundColor)
    .find(isVisible);
  return color ?? 'var(--colors-surface)';
}

/** The popup that this backdrop is for. */
export function getPopup(backdrop: HTMLElement) {
  // Ariakit puts the id of the popup on its backdrop. Both can be in the
  // shadow root of a web component.
  const root = backdrop.getRootNode() as Document | ShadowRoot;
  return root.getElementById(backdrop.dataset.backdrop ?? '');
}

// The color of a popup that covers this edge, like a drawer at the top and
// a sheet at the bottom. Transparent when it does not.
function getPopupColor(edge: Edge, backdrop: HTMLElement) {
  const popup = getPopup(backdrop);
  if (!popup) {
    return 'transparent';
  }
  // A sheet moves when the on-screen keyboard opens and closes.
  popupObserver?.observe(popup, { attributeFilter: ['class', 'style'] });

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
