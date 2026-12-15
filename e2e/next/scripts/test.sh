#!/usr/bin/env bash
# Builds the library, installs it in the test app the way it is published
# (from `pnpm pack`), builds the app with `next build` and runs the
# Playwright tests. Arguments go to `playwright test`.
set -euo pipefail

cd "$(dirname "$0")/../../.."

# The server time zone for the tests (see playwright.config.ts). Static
# pages are rendered by `next build`, so it is set for the build too.
export TZ=Pacific/Kiritimati
export NEXT_TELEMETRY_DISABLED=1

pnpm build

rm -rf e2e/next/.pack
mkdir -p e2e/next/.pack
pnpm pack --out e2e/next/.pack/devmoods-ui.tgz >/dev/null
tar -xzf e2e/next/.pack/devmoods-ui.tgz -C e2e/next/.pack

cd e2e/next
# Not frozen: the lockfile has the dependencies of the library, which change
# with the library. Commit the lockfile if it changes.
pnpm install --no-frozen-lockfile
# Firefox and WebKit also run the Input, Spreadsheet, toast and top layer tests
# (playwright.config.ts).
if [ -n "${CI:-}" ]; then
  pnpm exec playwright install --with-deps --only-shell chromium firefox webkit
else
  pnpm exec playwright install --only-shell chromium firefox webkit
fi
pnpm run build
pnpm exec playwright test "$@"
