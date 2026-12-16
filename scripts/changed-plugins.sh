#!/usr/bin/env bash
# Print a JSON array of plugins changed between two commits, e.g. ["resume-tailor"].
#   scripts/changed-plugins.sh <base> [head]
# All plugins are returned when <base> is empty or unknown (new branch, first push,
# manual run) or when shared CI files (scripts/, .github/) changed.
set -euo pipefail
cd "$(dirname "$0")/.."

base="${1:-}"
head="${2:-HEAD}"

all_plugins() { find plugins -mindepth 1 -maxdepth 1 -type d -exec basename {} \; | sort; }

to_json() { python3 -c 'import json,sys; print(json.dumps([l for l in sys.stdin.read().split() if l]))'; }

if [[ -z "$base" || "$base" =~ ^0+$ ]] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  all_plugins | to_json
  exit 0
fi

changed=$(git diff --name-only "$base" "$head")

if grep -qE '^(scripts|\.github)/' <<<"$changed"; then
  all_plugins | to_json
  exit 0
fi

# plugins/<name>/... -> <name>, keeping only plugins that still exist
grep -oE '^plugins/[^/]+/' <<<"$changed" | cut -d/ -f2 | sort -u |
  while read -r p; do [[ -d "plugins/$p" ]] && echo "$p"; done | to_json
