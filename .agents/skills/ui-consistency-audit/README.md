# UI Consistency Audit

[中文文档](README.zh-CN.md)

An Agent Skill for finding visual and interaction drift after a frontend redesign.

Rebrands and theme changes rarely stop at the homepage. Old button colors remain in dialogs, focus rings keep the previous accent, translated layouts wrap differently, and secondary pages quietly fall out of sync. This Skill gives coding agents a repeatable audit workflow and a deterministic scanner for finding those leftovers.

## What it catches

- Legacy and competing color utilities
- Hard-coded colors, borders, shadows, and focus states
- Buttons, tags, badges, and alerts that no longer match their roles
- Duplicate arrows and unclear back navigation
- Low-contrast metadata, dates, placeholders, and inactive controls
- Typography and spacing drift across related pages
- Responsive and translated variants missed during a redesign

The scanner reports candidates. The Skill then requires the agent to inspect each result in context, preserve semantic success/error colors, fix confirmed inconsistencies, and verify the build.

## Install

Clone the repository, then copy or link the complete folder into your agent's Skills directory.

### Codex

```bash
git clone https://github.com/Cheerfay/ui-consistency-audit.git
cp -R ui-consistency-audit ~/.codex/skills/ui-consistency-audit
```

### Claude Code

```bash
git clone https://github.com/Cheerfay/ui-consistency-audit.git
cp -R ui-consistency-audit .claude/skills/ui-consistency-audit
```

### Project-local shared Skill

```bash
git clone https://github.com/Cheerfay/ui-consistency-audit.git .agents/skills/ui-consistency-audit
```

Keep `SKILL.md`, `agents/`, and `scripts/` together. The Skill calls `scripts/scan-ui-drift.sh` during its workflow.

## Use

Ask your coding agent to run a consistency pass after a redesign, for example:

```text
Use ui-consistency-audit to find and fix anything that still looks like the old theme.
```

Run the scanner directly from a project root:

```bash
~/.codex/skills/ui-consistency-audit/scripts/scan-ui-drift.sh
```

Or limit it to affected surfaces:

```bash
~/.codex/skills/ui-consistency-audit/scripts/scan-ui-drift.sh \
  src/routes/settings src/components
```

Example report sections:

```text
# UI consistency candidates

## Legacy or competing color utilities
src/components/auth-dialog.tsx:73: bg-sky-100 text-sky-700

## Direction cues in copy or icons
src/routes/index.tsx:211: Start checking → <ArrowRight />

## Low-contrast text candidates
src/routes/history.tsx:295: text-black/25
```

## Requirements

- `rg` (ripgrep)
- A Git repository for the changed-file report
- A coding agent that supports the Agent Skills `SKILL.md` format

The workflow is framework-independent. The bundled scanner searches common TypeScript, TSX, CSS, JSON, and MDX frontend files.

## Repository structure

```text
.
├── SKILL.md
├── agents/
│   └── openai.yaml
└── scripts/
    └── scan-ui-drift.sh
```

## Related Skills

- [UX Flow Audit](https://github.com/Cheerfay/ux-flow-audit) improves information hierarchy, UX copy, control affordance, feedback, and end-to-end task flow.
- [useful-agent-skills](https://github.com/Cheerfay/useful-agent-skills) catalogs practical design and engineering Skills, including both original Skills and reviewed third-party entries.

For a redesign, use UX Flow Audit to clarify hierarchy and task flow first, then run UI Consistency Audit to catch cross-page drift.

## License

MIT. You may use, modify, redistribute, and commercially use this Skill while retaining the copyright and license notice.
