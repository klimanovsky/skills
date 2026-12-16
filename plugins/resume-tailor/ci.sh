#!/usr/bin/env bash
# CI for this plugin. Run by .github/workflows/ci.yml only when files under
# plugins/resume-tailor/ change (or shared CI files change). Runnable locally too.
set -euo pipefail
cd "$(dirname "$0")/skills/resume-tailor/scripts"

npm ci
npm run typecheck
npm test

# dist/ is committed (the skill runs without npm install), so it must match src/
npm run build
git diff --exit-code -- dist src/lib/generated.ts
