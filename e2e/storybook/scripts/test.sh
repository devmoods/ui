#!/usr/bin/env bash
# Builds the Storybook and runs the Playwright tests on it in Chromium.
# Arguments go to `playwright test`.
set -euo pipefail

cd "$(dirname "$0")/../../.."
# The copied shop is type-checked against a pack of the current build.
pnpm build
pnpm build:storybook

cd e2e/storybook
pnpm install --frozen-lockfile
if [ -n "${CI:-}" ]; then
  pnpm exec playwright install --with-deps --only-shell chromium
else
  pnpm exec playwright install --only-shell chromium
fi
pnpm exec playwright test "$@"
