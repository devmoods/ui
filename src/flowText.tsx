import { Children, Fragment, isValidElement, type ReactNode } from 'react';

// Text next to other nodes, like `Posted <RelativeTime /> ago`, also
// inside Fragments.
function hasText(children: ReactNode): boolean {
  return Children.toArray(children).some(
    (child) =>
      typeof child === 'string' ||
      typeof child === 'number' ||
      (isValidElement<{ children?: ReactNode }>(child) &&
        child.type === Fragment &&
        hasText(child.props.children)),
  );
}

/**
 * Wraps children with text in a div, for a component that puts its
 * children in a flex column. There each text run and inline element is its
 * own item: it gets its own line, and the spaces at its edges are lost.
 * Children without text stay items of the column, so a flush `ListGroup`
 * in a `Card` still reaches its edges.
 */
export function flowText(children: ReactNode, className?: string) {
  return hasText(children) ? (
    <div className={className}>{children}</div>
  ) : (
    children
  );
}
