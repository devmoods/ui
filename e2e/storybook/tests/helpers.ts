import fs from 'node:fs';
import path from 'node:path';

import { type Page } from '@playwright/test';

import { guideList } from '../../../src/storybook/guides/list';

const root = path.join(import.meta.dirname, '../../..');

/** The pages of the Storybook: one per `*.stories.tsx` file. */
export const storyPages = fs
  .globSync('src/**/*.stories.tsx', { cwd: root })
  .filter((file) => !file.startsWith('src/storybook/'))
  .map((file) => path.basename(file, '.stories.tsx'))
  .sort();

/** The guides of the Storybook. Their names are unlike the story pages. */
export const guidePages = guideList.map(({ slug, title }) => ({
  title,
  path: `/guides/${slug}`,
}));

interface CanaryTheme {
  name: string;
  /** Sets the theme before navigation and returns the expected system mode. */
  use: (page: Page) => Promise<'light' | 'dark'>;
}

// The Storybook keeps the theme in localStorage.
export const storybookTheme =
  (theme: string, colorScheme: 'light' | 'dark') => async (page: Page) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.addInitScript((key) => {
      localStorage.setItem('theme', JSON.stringify(key));
    }, theme);
    return colorScheme;
  };

/** The themes to check in, from "Styling and theming" in AGENTS.md. */
export const canaryThemes: CanaryTheme[] = [
  { name: 'default', use: storybookTheme('default', 'light') },
  // Light, with a gray surface and bevels.
  { name: 'retro-os', use: storybookTheme('retro-os', 'light') },
  { name: 'tron-legacy', use: storybookTheme('tron-legacy', 'light') },
  // Dark, dense and monospace.
  { name: 'wall-street', use: storybookTheme('wall-street', 'light') },
  // A light theme that turns dark by itself, as the system is dark.
  { name: 'default in dark mode', use: storybookTheme('default', 'dark') },
];

/** The number of problems per axe rule, and `horizontal-overflow`. */
export type Problems = Record<string, number>;

const knownFile = path.join(import.meta.dirname, '../known-problems.json');
// Each test saves its problems here, and the teardown puts them together.
export const savedDir = path.join(import.meta.dirname, '../.known-problems');

/** Problems by "<project> <theme> <story>". */
export const knownProblems: Record<string, Problems> = fs.existsSync(knownFile)
  ? JSON.parse(fs.readFileSync(knownFile, 'utf8'))
  : {};

export function saveProblems(key: string, problems: Problems) {
  fs.mkdirSync(savedDir, { recursive: true });
  fs.writeFileSync(
    path.join(savedDir, `${encodeURIComponent(key)}.json`),
    JSON.stringify({ key, problems }),
  );
}

/**
 * Writes the saved problems to known-problems.json. Only pages that ran
 * are changed, so a run of some tests keeps the rest of the list.
 */
export function writeKnownProblems() {
  if (!fs.existsSync(savedDir)) {
    return;
  }
  const all = { ...knownProblems };

  for (const file of fs.readdirSync(savedDir)) {
    const { key, problems } = JSON.parse(
      fs.readFileSync(path.join(savedDir, file), 'utf8'),
    );
    delete all[key];
    if (Object.keys(problems).length > 0) {
      all[key] = problems;
    }
  }
  const sorted = Object.fromEntries(
    Object.entries(all).sort(([a], [b]) => a.localeCompare(b)),
  );
  fs.writeFileSync(knownFile, `${JSON.stringify(sorted, null, 2)}\n`);
  fs.rmSync(savedDir, { recursive: true, force: true });
}
