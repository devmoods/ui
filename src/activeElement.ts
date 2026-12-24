/**
 * The focused element in `node`'s root (`ShadowRoot` or `Document`),
 * so focus checks also work inside Shadow DOM and iframes.
 */
export function getActiveElement(node: Node | null): Element | null {
  if (!node) {
    return null;
  }
  const root = node.getRootNode();
  if ('activeElement' in root) {
    return (root as Document | ShadowRoot).activeElement;
  }
  return node.ownerDocument?.activeElement ?? null;
}
