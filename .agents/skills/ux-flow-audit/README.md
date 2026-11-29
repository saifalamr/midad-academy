# UX Flow Audit

[中文文档](README.zh-CN.md)

An Agent Skill for auditing and improving information hierarchy, UX copy, control affordance, feedback states, and end-to-end task flow.

A page can be visually polished and still be difficult to use: headings compete with buttons, help controls squeeze primary content, optional choices look required, translated text breaks the layout, or users cannot tell what to do next. This Skill gives coding agents a repeatable workflow for finding and fixing those problems.

## What it reviews

- The page's primary user goal and next action
- Reading order and information priority
- Repeated, premature, or misplaced explanations
- Primary, secondary, and tertiary action hierarchy
- Whether controls look interactive without overpowering nearby content
- UX copy, line length, wrapping, tone, and translated variants
- Loading, empty, error, success, validation, and incomplete states
- Task continuity, recovery paths, navigation, and dead ends
- Actual rendered line count, overflow, neighboring boundaries, and viewport cost

## Audit or fix

The Skill follows the user's requested mode:

- Ask to **review** or **audit**: receive prioritized findings and recommendations without code changes.
- Ask to **fix**, **improve**, or **redesign**: receive focused implementation changes and verification.

It preserves application behavior unless functional changes are explicitly requested.

## Related design skills

This Skill owns information architecture, UX writing, affordance, feedback, and flow continuity. Pair it with:

- A frontend design skill for aesthetic direction, typography, color, and composition
- A UI consistency audit skill for post-redesign drift across related pages and states

## Install

Clone the repository, then copy or link the complete folder into your agent's Skills directory.

### Codex

```bash
git clone https://github.com/Cheerfay/ux-flow-audit.git
cp -R ux-flow-audit ~/.codex/skills/ux-flow-audit
```

### Claude Code

```bash
git clone https://github.com/Cheerfay/ux-flow-audit.git
cp -R ux-flow-audit .claude/skills/ux-flow-audit
```

### Project-local shared Skill

```bash
git clone https://github.com/Cheerfay/ux-flow-audit.git .agents/skills/ux-flow-audit
```

## Use

Review without editing:

```text
Use ux-flow-audit to review this onboarding flow. Report the highest-impact problems without changing code.
```

Audit and improve:

```text
Use ux-flow-audit to simplify this page, clarify the primary action, and fix confusing controls.
```

## Repository structure

```text
.
├── SKILL.md
└── agents/
    └── openai.yaml
```

## Related Skills

- [UI Consistency Audit](https://github.com/Cheerfay/ui-consistency-audit) finds visual and interaction drift after a redesign.
- [useful-agent-skills](https://github.com/Cheerfay/useful-agent-skills) catalogs practical design and engineering Skills, including both original Skills and reviewed third-party entries.

For a redesign, use UX Flow Audit to clarify hierarchy and task flow first, then run UI Consistency Audit to catch cross-page drift.

## License

MIT. You may use, modify, redistribute, and commercially use this Skill while retaining the copyright and license notice.
