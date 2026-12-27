// Tells the scroll that the browser makes to show what gets focus with Tab
// from all other scrolls, like one by the user or a list that scrolls itself.

// Frames without a scroll before it is over, for a browser without
// `scrollend`, and when the page can not scroll far enough. Frames, not time,
// so a busy page does not end it early.
const STILL_FRAMES = 10;

interface Scroller {
  element: Element;
  /** Where its events come from. For the page that is the document. */
  target: Node;
  top: number;
}

/** What can scroll up and down around `element`, from the inside out. */
function findScrollers(element: Element) {
  const doc = element.ownerDocument;
  const page = doc.scrollingElement ?? doc.documentElement;
  const found: Scroller[] = [];

  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    if (
      parent === page ||
      /auto|scroll|hidden/.test(getComputedStyle(parent).overflowY)
    ) {
      found.push({
        element: parent,
        target: parent === page ? doc : parent,
        top: parent.scrollTop,
      });
    }
  }
  return found;
}

// jsdom does not know all of these, and gives undefined.
const toPixels = (value: string, size: number) => {
  const number = parseFloat(value) || 0;
  return /%$/.test(value) ? (number * size) / 100 : number;
};

/** Whether `item` shows, with the space over and under it that CSS asks for. */
function isInView(item: Element, { element, target }: Scroller) {
  const height = element.clientHeight;
  const top =
    target === element
      ? element.getBoundingClientRect().top + element.clientTop
      : 0;

  const margin = getComputedStyle(item);
  const padding = getComputedStyle(element);
  const rect = item.getBoundingClientRect();

  return (
    rect.top - toPixels(margin.scrollMarginTop, 0) >=
      top + toPixels(padding.scrollPaddingTop, height) &&
    rect.bottom + toPixels(margin.scrollMarginBottom, 0) <=
      top + height - toPixels(padding.scrollPaddingBottom, height)
  );
}

export function createFocusScroll(container: Element) {
  // Where all was when Tab was pressed.
  let before: Scroller[] = [];
  // What scrolls to the focused element now.
  const scrolling = new Set<EventTarget | null>();
  let framesLeft = 0;
  let frame = 0;

  const end = () => {
    before = [];
    scrolling.clear();
    cancelAnimationFrame(frame);
  };

  const countFrame = () => {
    framesLeft -= 1;
    if (framesLeft > 0) {
      frame = requestAnimationFrame(countFrame);
    } else {
      end();
    }
  };

  return {
    end,

    /** Before the browser moves focus. */
    pressTab: () => {
      before = findScrollers(container);
    },

    /** `element` in the container got focus. */
    focus: (element: Element) => {
      // Chrome can scroll before this event, and Safari does it after.
      const first = before.findIndex(
        (scroller) =>
          scroller.element.scrollTop !== scroller.top ||
          !isInView(element, scroller),
      );
      const needed = first < 0 ? [] : before.slice(first);
      before = [];
      if (needed.length === 0) {
        return;
      }

      // Added, as the scroll of the last Tab can still go on. What is around
      // one that scrolls can have to scroll after it.
      for (const { target } of needed) {
        scrolling.add(target);
      }
      cancelAnimationFrame(frame);
      framesLeft = STILL_FRAMES;
      frame = requestAnimationFrame(countFrame);
    },

    /** Whether this scroll event is a step on the way to the element. */
    isStep: ({ target }: Event) => {
      const isStep = scrolling.has(target);
      if (isStep) {
        framesLeft = STILL_FRAMES;
      }
      return isStep;
    },

    /** For `scrollend`. */
    endOne: ({ target }: Event) => {
      scrolling.delete(target);
    },
  };
}
