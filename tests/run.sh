#!/usr/bin/env bash
# Run all Node-native tests under tests/*.test.mjs
set -e
cd "$(dirname "$0")/.."
node --test "tests/limits.test.mjs" "$@"
