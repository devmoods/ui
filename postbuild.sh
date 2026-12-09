#!/usr/bin/env sh
set -e

node scripts/check-use-client.mjs
node scripts/check-tree-shaking.mjs

# The package is ESM only, and the CSS entry points have no types.
node_modules/.bin/attw --pack . --profile esm-only \
  --exclude-entrypoints styles.css global.css
