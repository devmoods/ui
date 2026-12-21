// Finds the code examples in llms.txt and the components they export.
// Shared by scripts/check-docs.mjs and e2e/next/scripts/gen-docs.mjs, so
// the check and the pages see the same components. The TypeScript parser
// comes from the library's node_modules, also when gen-docs.mjs runs from
// the e2e/next project.

import ts from '@typescript/typescript6';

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
 * The exported function components, and if they take parameters. Read
 * with the TypeScript parser, so parameters on the next line and generics
 * like `<T extends () => void>` do not hide a component.
 */
export function exportedComponents(code) {
  const source = ts.createSourceFile(
    'example.tsx',
    code,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TSX,
  );
  return source.statements
    .filter(
      (statement) =>
        ts.isFunctionDeclaration(statement) &&
        statement.name &&
        /^[A-Z]/.test(statement.name.text) &&
        ts
          .getModifiers(statement)
          ?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
        !ts
          .getModifiers(statement)
          ?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword),
    )
    .map((statement) => ({
      name: statement.name.text,
      hasProps: statement.parameters.length > 0,
    }));
}
