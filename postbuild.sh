#!/usr/bin/env sh

node scripts/check-use-client.mjs || exit 1

node_modules/.bin/attw --pack .
exit 0
