#!/usr/bin/env sh
set -e

node scripts/check-use-client.mjs
node scripts/check-tree-shaking.mjs
node scripts/check-package-types.mjs

# The package is ESM only.
node_modules/.bin/attw --pack . --profile esm-only
