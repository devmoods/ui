# AGENTS.md

This repository is `@devmoods/ui`, a React 19 component and hooks library built with Vite and published from `dist/`.

## Scope

- Treat this file as the default operating guide for agents working in this repository.
- Prefer small, targeted changes that preserve the public API unless the task explicitly asks for a breaking change.
- Do not edit generated build output in `dist/`; change source files under `src/` instead.

## Repository Layout

- `src/`: main source tree for components, hooks, styles, stories, tests, and exports.
- `src/forms/`: schema-driven form system, helpers, and widget implementations.
- `src/forms/widgets-ui/`: widgets composed with this UI library.
- `src/forms/widgets-dom/`: DOM-oriented form widgets and tests.
- `src/storybook/`: local Storybook/demo application code.
- `src/Table/`: table package internals.
- `src/format/`: formatting helpers exported separately.
- `src/index.ts`: top-level package export surface.
- `README.md`: package overview.
- `vite.config.ts`: Vite, React Compiler, and Vitest configuration.
- `postbuild.sh`: post-build packaging step.

## Tooling

- Package manager: `pnpm`
- Dev server: `pnpm start`
- Tests: `pnpm test`
- Lint: `pnpm lint`
- Format: `pnpm format`
- Library build: `pnpm build`
- Storybook/demo build: `pnpm build:storybook`

## Implementation Rules

- Keep source-of-truth changes in `src/`.
- Maintain existing TypeScript and React patterns used nearby before introducing new abstractions.
- This repo uses the React Compiler through Vite. Avoid defensive memoization unless there is a demonstrated need or an existing local pattern.
- Most components pair a `*.tsx` file with a `*.module.scss` file. Preserve that structure when extending existing components.
- Story files usually live next to the component as `*.stories.tsx`; update or add stories when behavior or props materially change.
- Tests typically live next to the unit under `*.spec.tsx`/`*.spec.ts` or in the relevant `__tests__` directory. Add or update tests for behavior changes.
- If you add a new public component, hook, or utility, update the relevant export entry points such as `src/index.ts` and any dedicated subpath exports if needed.

## Testing Expectations

- Run targeted tests for the area you changed whenever possible, then run broader checks if the change has cross-cutting impact.
- Vitest runs in `jsdom` with setup from `src/setupTests.ts`.
- Coverage thresholds are configured as `100%`; avoid introducing uncovered branches or files without corresponding tests.

## Working Guidelines

- Check for uncommitted user changes before editing and avoid reverting work you did not make.
- Prefer `rg` for searching.
- Use `oxfmt` and `oxlint` conventions already present in the repo instead of reformatting files by hand.
- Preserve CSS module naming and existing file organization.
- When changing exported behavior, verify whether consumers may also rely on `forms`, `forms/widgets`, `format`, `styles.css`, or `global.css` package subpaths.

## Common Tasks

### Add or update a component

- Edit the component and its `*.module.scss` file if styling changes are needed.
- Update or add the colocated story.
- Update or add colocated specs.
- Confirm the component remains exported from the correct entry point.

### Change forms behavior

- Check both `src/forms/` core logic and the matching widget implementations under `widgets-ui` and `widgets-dom`.
- Update the targeted test suites in `src/forms/__tests__/` or the widget-specific `__tests__/` directories.

### Change package exports or build behavior

- Review `src/index.ts`, `src/forms/index.ts`, `src/format/index.ts`, `package.json`, and `postbuild.sh` together.
- Validate with `pnpm build`.

## Avoid

- Do not hand-edit `dist/`.
- Do not introduce unrelated refactors while addressing a focused task.
- Do not assume Storybook-only code is part of the published surface without checking exports.
