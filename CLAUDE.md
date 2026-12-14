# CLAUDE.md

@AGENTS.md

## Claude Code specifics

Plugins a contributor needs installed locally (not stored in this repo):

- `superpowers` plugin: brainstorming, writing-plans, test-driven-development, verification-before-completion.
- `code-review` plugin: review before merging.
- `chrome-devtools-mcp` plugin: manual check of the unpacked extension in a browser.
- `typescript-lsp` plugin: types and navigation.

Vendored in this repo:

- `.claude/skills/ponytail/SKILL.md`: copy of the Ponytail skill (MIT, see its frontmatter). Use the `ponytail` name
  to activate it.

Shared project settings live in `.claude/settings.json` and are committed. Personal overrides belong in
`.claude/settings.local.json`, which is git-ignored.
