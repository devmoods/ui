// TypeScript 7 has no compiler API yet. This package has the one from 6.
import ts from '@typescript/typescript6';
import { type Plugin } from 'vite';

/**
 * Finds the sidebar category and the source of each exported story function.
 * The source starts at the JSDoc comment, if the story has one.
 */
export function getStoryInfo(code: string, fileName = 'file.tsx') {
  const sourceFile = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  const sources: Record<string, string> = {};
  let category: string | null = null;

  for (const statement of sourceFile.statements) {
    if (!isExported(statement)) {
      continue;
    }

    const source = code
      .slice(statement.getStart(sourceFile, true), statement.end)
      .trim();

    // export function Basic() {}
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      sources[statement.name.text] = source;
    }

    // export const Basic = () => {}
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const { name, initializer } = declaration;
        if (!ts.isIdentifier(name) || !initializer) {
          continue;
        }
        if (name.text === 'category' && ts.isStringLiteral(initializer)) {
          category = initializer.text;
        } else if (
          ts.isArrowFunction(initializer) ||
          ts.isFunctionExpression(initializer)
        ) {
          sources[name.text] = source;
        }
      }
    }
  }

  return { sources, category };
}

function isExported(statement: ts.Statement) {
  return (
    ts.canHaveModifiers(statement) &&
    (ts.getModifiers(statement) ?? []).some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    )
  );
}

/**
 * Adds `export const storySources = { Basic: '...' }` to each stories file,
 * so the storybook can show the source of every story. It runs before the
 * other plugins, so it sees the code as it is written.
 */
export function storySourcePlugin(): Plugin {
  return {
    name: 'devmoods:story-source',
    enforce: 'pre',
    transform(code, id) {
      // The sidebar needs the categories without importing the actual stories.
      if (id.endsWith('.stories.tsx?story-category')) {
        const { category } = getStoryInfo(code, id);
        return {
          code: `export default ${JSON.stringify(category)};`,
          map: null,
        };
      }

      if (!id.endsWith('.stories.tsx')) {
        return null;
      }

      const { sources } = getStoryInfo(code, id);

      // Added at the end, so line numbers in the file stay the same.
      return {
        code: `${code}\nexport const storySources = ${JSON.stringify(sources)};\n`,
        map: null,
      };
    },
  };
}
