#!/usr/bin/env bash
# Wrapper — pełny deploy przez scripts/deploy-staging.mjs (wzorzec Fleet Manager).
set -euo pipefail
VERSION="${1:-}"
cd "$(dirname "$0")/.."
if [[ -n "$VERSION" ]]; then
  node scripts/deploy-staging.mjs "$VERSION"
else
  node scripts/deploy-staging.mjs
fi
