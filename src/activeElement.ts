/**
 * The focused element in `node`'s root (`ShadowRoot` or `Document`),
 * falling back to `ownerDocument.activeElement` when focus is outside that
 * shadow root so `null` is not mistaken for "nothing focused".
 */
export function getActiveElement(node: Node | null): Element | null {
  if (!node) {
    return null;
  }
  const root = node.getRootNode();
  if ('activeElement' in root && root.activeElement) {
    return (root as Document | ShadowRoot).activeElement;
  }
  return node.ownerDocument?.activeElement ?? null;
}
