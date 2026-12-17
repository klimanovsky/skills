#!/usr/bin/env python3
"""Validate the marketplace and plugin manifests and every SKILL.md frontmatter.

Usage: scripts/validate.py [plugin ...]   (no args = all plugins)
Stdlib only, so it runs anywhere (CI, macOS) without installing anything.
"""
from __future__ import annotations  # macOS /usr/bin/python3 is 3.9

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLUGINS = ROOT / "plugins"
KEBAB = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
SEMVER = re.compile(r"^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$")

errors: list[str] = []


def err(where: Path | str, msg: str) -> None:
    where = where.relative_to(ROOT) if isinstance(where, Path) else where
    errors.append(f"{where}: {msg}")


def load_json(path: Path):
    try:
        return json.loads(path.read_text())
    except FileNotFoundError:
        err(path, "missing")
    except json.JSONDecodeError as e:
        err(path, f"invalid JSON: {e}")
    return None


def frontmatter(path: Path) -> dict[str, str] | None:
    """Minimal YAML frontmatter reader: `key: value` plus `key: >`/`|` blocks."""
    lines = path.read_text().splitlines()
    if not lines or lines[0].strip() != "---":
        err(path, "must start with a --- frontmatter block")
        return None
    try:
        end = lines.index("---", 1)
    except ValueError:
        err(path, "frontmatter block is not closed with ---")
        return None
    data: dict[str, str] = {}
    key = None
    for line in lines[1:end]:
        if key and (line.startswith((" ", "\t")) or not line.strip()):
            data[key] = (data[key] + " " + line.strip()).strip()
            continue
        m = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if not m:
            continue
        key, value = m.group(1), m.group(2).strip()
        if value in (">", "|", ">-", "|-"):
            value = ""
        data[key] = value.strip("\"'")
    return data


def check_plugin(name: str, listed: dict) -> None:
    pdir = PLUGINS / name
    manifest = load_json(pdir / ".claude-plugin" / "plugin.json")
    if manifest is not None:
        mpath = pdir / ".claude-plugin" / "plugin.json"
        if manifest.get("name") != name:
            err(mpath, f"name {manifest.get('name')!r} must equal folder name {name!r}")
        if not manifest.get("description"):
            err(mpath, "description is required")
        version = manifest.get("version")
        if version is not None and not SEMVER.match(str(version)):
            err(mpath, f"version {version!r} is not semver")
    if name not in listed:
        err(pdir, "not listed in .claude-plugin/marketplace.json")

    ci = pdir / "ci.sh"
    if ci.exists() and not ci.stat().st_mode & 0o111:
        err(ci, "must be executable (chmod +x)")

    skills = sorted((pdir / "skills").glob("*/SKILL.md"))
    if not skills:
        err(pdir, "has no skills/<name>/SKILL.md")
    for skill in skills:
        fm = frontmatter(skill)
        if fm is None:
            continue
        sname, desc = fm.get("name", ""), fm.get("description", "")
        if sname != skill.parent.name:
            err(skill, f"name {sname!r} must equal folder name {skill.parent.name!r}")
        if not KEBAB.match(sname) or len(sname) > 64:
            err(skill, "name must be kebab-case, at most 64 chars")
        if not desc:
            err(skill, "description is required")
        elif len(desc) > 1024:
            err(skill, f"description is {len(desc)} chars, max 1024")


def main(argv: list[str]) -> int:
    mpath = ROOT / ".claude-plugin" / "marketplace.json"
    market = load_json(mpath) or {}
    listed: dict[str, dict] = {}
    if market:
        if not KEBAB.match(market.get("name", "")):
            err(mpath, "name must be kebab-case")
        if not (market.get("owner") or {}).get("name"):
            err(mpath, "owner.name is required")
        for entry in market.get("plugins", []):
            name = entry.get("name", "")
            if name in listed:
                err(mpath, f"plugin {name!r} listed twice")
            listed[name] = entry
            if entry.get("source") != f"./plugins/{name}":
                err(mpath, f"plugin {name!r}: source must be './plugins/{name}'")
            if not (PLUGINS / name).is_dir():
                err(mpath, f"plugin {name!r}: folder plugins/{name} does not exist")

    on_disk = sorted(p.name for p in PLUGINS.iterdir() if p.is_dir()) if PLUGINS.is_dir() else []
    targets = argv or on_disk
    for name in targets:
        if name not in on_disk:
            err(f"plugins/{name}", "no such plugin")
            continue
        check_plugin(name, listed)

    if errors:
        print("\n".join(f"✗ {e}" for e in errors))
        return 1
    print(f"✓ marketplace + {len(targets)} plugin(s) OK: {', '.join(targets)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
