// The keys of `export const props = { … }` in e2e/next/docs-props.tsx,
// which the pages made by e2e/next/scripts/gen-docs.mjs read as
// `props.<Name>`.

import ts from '@typescript/typescript6';

export function propsKeys(text, file = 'docs-props.tsx') {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  for (const statement of source.statements) {
    const exported = ts
      .getModifiers(statement)
      ?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!ts.isVariableStatement(statement) || !exported) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(source) !== 'props') {
        continue;
      }
      let object = declaration.initializer;

      while (
        object &&
        (ts.isSatisfiesExpression(object) ||
          ts.isAsExpression(object) ||
          ts.isParenthesizedExpression(object))
      ) {
        object = object.expression;
      }
      if (!object || !ts.isObjectLiteralExpression(object)) {
        break;
      }
      if (object.properties.some(ts.isSpreadAssignment)) {
        throw new Error(
          `${file}: name each example in \`props\`, not with a spread, so check:docs can read them.`,
        );
      }
      // `.text` has no quotes: `'Todos':` is the key Todos.
      return new Set(
        object.properties.map((p) =>
          ts.isIdentifier(p.name) ||
          ts.isStringLiteral(p.name) ||
          ts.isNumericLiteral(p.name)
            ? p.name.text
            : p.name.getText(source),
        ),
      );
    }
  }
  throw new Error(`${file} has no \`export const props = { … }\`.`);
}
