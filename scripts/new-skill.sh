#!/usr/bin/env bash
# Scaffold a new skill as its own plugin and register it in the marketplace.
#   scripts/new-skill.sh <kebab-name> "<one-line description>"
set -euo pipefail
cd "$(dirname "$0")/.."

name="${1:-}"
desc="${2:-}"
if [[ ! "$name" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ || -z "$desc" ]]; then
  echo "usage: $0 <kebab-name> \"<one-line description>\"" >&2
  exit 2
fi
dir="plugins/$name"
if [[ -e "$dir" ]]; then
  echo "$dir already exists" >&2
  exit 1
fi

mkdir -p "$dir/.claude-plugin" "$dir/skills/$name"

NAME="$name" DESC="$desc" AUTHOR="$(git config user.name || true)" python3 - <<'EOF'
import json, os
from pathlib import Path

name, desc, author = os.environ["NAME"], os.environ["DESC"], os.environ["AUTHOR"]
plugin = {"name": name, "version": "0.1.0", "description": desc}
if author:
    plugin["author"] = {"name": author}
Path(f"plugins/{name}/.claude-plugin/plugin.json").write_text(json.dumps(plugin, indent=2, ensure_ascii=False) + "\n")

mpath = Path(".claude-plugin/marketplace.json")
market = json.loads(mpath.read_text())
market["plugins"].append({"name": name, "description": desc, "source": f"./plugins/{name}"})
market["plugins"].sort(key=lambda p: p["name"])
mpath.write_text(json.dumps(market, indent=2, ensure_ascii=False) + "\n")
EOF

cat > "$dir/skills/$name/SKILL.md" <<EOF
---
name: $name
description: $desc Use this skill when ... (say when Claude should reach for it).
---

# ${name}

TODO: instructions for Claude.
EOF

cat > "$dir/README.md" <<EOF
# $name

$desc
EOF

cat > "$dir/ci.sh" <<'EOF'
#!/usr/bin/env bash
# CI for this plugin: runs only when plugins/<this plugin>/ changes. Add tests here.
set -euo pipefail
cd "$(dirname "$0")"
echo "no tests yet"
EOF
chmod +x "$dir/ci.sh"

python3 scripts/validate.py "$name"
echo "Created $dir. Try it: claude --plugin-dir $dir"
