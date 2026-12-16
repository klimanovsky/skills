# skills

My Claude skills in one repo. Each skill is its own **Claude Code plugin** under
`plugins/<name>/`, and the repo root is a **plugin marketplace**
(`.claude-plugin/marketplace.json`), so skills are installed, enabled and versioned
one at a time.

```
.claude-plugin/marketplace.json   catalog: one entry per plugin
.github/workflows/ci.yml          validates everything, tests only changed plugins
scripts/
  new-skill.sh                    scaffold a new skill + register it
  validate.py                     check manifests and SKILL.md frontmatter
  changed-plugins.sh              which plugins changed between two commits
plugins/
  resume-tailor/
    .claude-plugin/plugin.json    name, version, description
    skills/resume-tailor/SKILL.md the skill itself (+ references, scripts, assets)
    ci.sh                         this plugin's tests (optional)
```

| Plugin | What it does |
|---|---|
| [resume-tailor](plugins/resume-tailor) | Tailors a resume to a job description: one-page DOCX + PDF, keyword map, gap analysis |

## Use the skills

Add the marketplace once per machine (private repo: your git credentials are used):

```bash
claude plugin marketplace add klimanovsky/skills
```

Then install only what a given project needs, so other skills stay out of its context:

```bash
cd ~/Projects/some-project
claude plugin install resume-tailor@klimanovsky-skills --scope project
```

`--scope project` writes `enabledPlugins` into that project's `.claude/settings.json`
(commit it to share with the repo). Use `--scope user` for skills you want everywhere,
`--scope local` for "this project, just me". Pull new versions with
`claude plugin marketplace update klimanovsky-skills`.

## Work on one skill

A full clone is small (text files), but you can check out just one plugin:

```bash
git clone --filter=blob:none --sparse git@github.com:klimanovsky/skills.git
cd skills && git sparse-checkout set plugins/resume-tailor
```

Root files (`scripts/`, `.github/`, marketplace) always come along. Add more plugins
later with `git sparse-checkout add plugins/<other>`.

Try your working copy without installing it (this session only):

```bash
claude --plugin-dir plugins/resume-tailor
```

Before pushing:

```bash
scripts/validate.py resume-tailor
plugins/resume-tailor/ci.sh
```

## Add a skill

```bash
scripts/new-skill.sh my-skill "One line on what it does."
```

This creates `plugins/my-skill/` (plugin.json, SKILL.md, README, ci.sh) and adds it to
the marketplace. Then write the SKILL.md, open a PR.

## CI

`.github/workflows/ci.yml` on every PR and push to `main`:

1. **validate** (all plugins, takes seconds): marketplace ↔ folders match, every
   `plugin.json` is valid, every `SKILL.md` has `name` = folder name and a
   `description` of at most 1024 chars.
2. **test**: one job per *changed* plugin, running its `ci.sh` (Node 22 is set up;
   install anything else inside `ci.sh`). Changes to `scripts/` or `.github/` test all
   plugins. Run manually (Actions → ci → Run workflow) to test everything.

## Versions

Bump `version` in the plugin's `plugin.json`, merge, then tag the release:

```bash
claude plugin tag plugins/resume-tailor --push   # creates resume-tailor--v2.0.1
```
