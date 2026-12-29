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
 * The exported function components, and if they take parameters: function
 * declarations with a body (not overload signatures), and constants set to
 * an arrow function or function expression. Read with the TypeScript
 * parser, so parameters on the next line and generics like
 * `<T extends () => void>` do not hide a component. Names that do not start
 * with a capital letter, like `theme`, are not components.
 */
export function exportedComponents(code) {
  const source = ts.createSourceFile(
    'example.tsx',
    code,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TSX,
  );
  const has = (statement, kind) =>
    ts.getModifiers(statement)?.some((m) => m.kind === kind) ?? false;
  const components = [];
  const add = (name, fn) => {
    if (/^[A-Z]/.test(name)) {
      components.push({ name, hasProps: fn.parameters.length > 0 });
    }
  };

  for (const statement of source.statements) {
    if (
      !has(statement, ts.SyntaxKind.ExportKeyword) ||
      has(statement, ts.SyntaxKind.DefaultKeyword)
    ) {
      continue;
    }
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name &&
      statement.body
    ) {
      add(statement.name.text, statement);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        let value = declaration.initializer;

        while (
          value &&
          (ts.isParenthesizedExpression(value) ||
            ts.isAsExpression(value) ||
            ts.isSatisfiesExpression(value))
        ) {
          value = value.expression;
        }
        if (
          ts.isIdentifier(declaration.name) &&
          value &&
          (ts.isArrowFunction(value) || ts.isFunctionExpression(value))
        ) {
          add(declaration.name.text, value);
        }
      }
    }
  }
  return components;
}
