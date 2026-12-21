// Finds the code examples in llms.txt and the components they export.
// Shared by scripts/check-docs.mjs and e2e/next/scripts/gen-docs.mjs, so
// the check and the pages see the same components. No dependencies, as
// gen-docs.mjs runs from the e2e/next project.

/** The code of every ```tsx block. */
export function exampleBlocks(text) {
  return [...text.matchAll(/```tsx\n([\s\S]*?)```/g)].map(([, code]) => code);
}

/** A root layout renders <html>, and gets no page of its own. */
export function isRootLayout(code) {
  return /<html[\s>]/.test(code);
}

/** A block with a default export is a page itself, rendered as it is. */
export function hasDefaultExport(code) {
  return /^export default /m.test(code);
}

/**
 * The exported function components, and if they take parameters. The
 * parameters can start on the next line, and the function can be generic.
 */
export function exportedComponents(code) {
  return [
    ...code.matchAll(/^export function ([A-Z]\w*)\s*(?:<[^(]*>)?\(\s*(\S)/gm),
  ].map(([, name, next]) => ({ name, hasProps: next !== ')' }));
}
