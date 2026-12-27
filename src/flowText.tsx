import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

// HTML elements that sit in a line of text.
const INLINE_TAGS = new Set([
  'a',
  'abbr',
  'b',
  'bdi',
  'bdo',
  'br',
  'cite',
  'code',
  'data',
  'dfn',
  'em',
  'i',
  'kbd',
  'mark',
  'q',
  's',
  'samp',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'time',
  'u',
  'var',
  'wbr',
]);

type Item = string | number | ReactElement;

// The children as a flat list, also those inside Fragments. Elements in a
// Fragment get its key in front of theirs, so keys stay unique.
function flatten(children: ReactNode, prefix = ''): Item[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) {
      return [child as string | number];
    }
    const key = `${prefix}${child.key}`;
    return child.type === Fragment
      ? flatten(child.props.children, key)
      : [prefix ? cloneElement(child, { key }) : child];
  });
}

const isText = (item: Item | undefined): item is string | number =>
  typeof item === 'string' || typeof item === 'number';

// Whether an element is part of a line of text. A component, like
// `<RelativeTime />`, is when a space joins it to the text next to it, as
// in `Posted <RelativeTime /> ago`. `{description}<Stack />` is not.
// So in `{error && 'Error: '}<Input />` the Input moves into the text
// block when the error shows, and is made again. Known, and in llms.txt.
function isInline(items: Item[], index: number) {
  const item = items[index];
  if (isText(item)) {
    return true;
  }
  if (typeof item.type === 'string' && INLINE_TAGS.has(item.type)) {
    return true;
  }
  const before = items[index - 1];
  const after = items[index + 1];
  return (
    (isText(before) && /[^\S\n]$/.test(String(before))) ||
    (isText(after) && /^[^\S\n]/.test(String(after)))
  );
}

/**
 * Wraps each run of text, with the inline elements in it, in a div, for a
 * component that puts its children in a flex column. There each text run
 * and inline element is its own item: it gets its own line, and the spaces
 * at its edges are lost. Other children stay items of the column, so they
 * keep the gap of the column, and a flush `ListGroup` in a `Card` still
 * reaches its edges.
 */
export function flowText(children: ReactNode, className?: string) {
  // Always the keyed list, also with no text, so an element keeps its key,
  // and its state, when text next to it comes or goes.
  const items = flatten(children);
  const result: ReactNode[] = [];
  let run: Item[] = [];
  // A text block is keyed by the element before it, not by its place.
  let before = 'start';
  const endRun = () => {
    // `''` shows nothing, so alone it makes no block. Next to an inline
    // element it does, or the element would move into a new block, and lose
    // its state, when the text gets a value.
    if (run.every((item) => item === '')) {
      run = [];
      return;
    }

    if (run.some(isText)) {
      result.push(
        <div key={`text:${before}`} className={className}>
          {run}
        </div>,
      );
    } else {
      result.push(...run);
    }
    run = [];
  };
  items.forEach((item, index) => {
    if (isInline(items, index)) {
      run.push(item);
    } else {
      endRun();
      result.push(item);
      before = String((item as ReactElement).key);
    }
  });
  endRun();
  return result;
}
