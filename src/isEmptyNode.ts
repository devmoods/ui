import { type ReactNode } from 'react';

/**
 * Whether a slot has nothing to show. `title={isNew && 'New'}` gives `false`,
 * and must not leave an empty heading or a gap. `0` is shown.
 */
export function isEmptyNode(node: ReactNode) {
  return node == null || typeof node === 'boolean' || node === '';
}
