import fs from 'node:fs';
import path from 'node:path';

// TypeScript 7 has no compiler API yet. This package has the one from 6.
import ts from '@typescript/typescript6';
import { normalizePath, type Plugin } from 'vite';

const categoriesId = 'virtual:story-categories';
const resolvedCategoriesId = `\0${categoriesId}`;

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
  let root: string;
  const categories: Record<string, string | null> = {};

  return {
    name: 'devmoods:story-source',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      if (id === categoriesId) {
        return resolvedCategoriesId;
      }
    },
    // Even in development the sidebar only needs one request. Use the
    // same root-relative paths as the lazy import.meta.glob in App.tsx.
    load(id) {
      if (id !== resolvedCategoriesId) {
        return;
      }
      for (const file of fs.globSync('src/**/*.stories.tsx', { cwd: root })) {
        const key = `/${normalizePath(file)}`;
        if (!(key in categories)) {
          const code = fs.readFileSync(path.join(root, file), 'utf8');
          categories[key] = getStoryInfo(code, file).category;
        }
      }
      return `export default ${JSON.stringify(categories)};`;
    },
    async hotUpdate({ file, modules, type, read }) {
      const sidebar =
        this.environment.moduleGraph.getModuleById(resolvedCategoriesId);
      if (!sidebar || !file.endsWith('.stories.tsx')) {
        return;
      }
      const key = `/${normalizePath(path.relative(root, file))}`;
      const category =
        type === 'delete'
          ? undefined
          : getStoryInfo(await read(), file).category;
      if (categories[key] === category) {
        return;
      }
      if (category === undefined) {
        delete categories[key];
      } else {
        categories[key] = category;
      }
      return [...modules, sidebar];
    },
    transform(code, id) {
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
