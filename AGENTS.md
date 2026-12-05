<!-- BEGIN:reui-agent-rules -->
## ReUI design rules (every UI edit, follow-ups included)

This project uses an existing design system: ReUI on shadcn/ui. Keep its look. Generic frontend advice (vary fonts or themes, gradients, page-load or staggered reveals, "2-3 intentional motions", Framer Motion) does not apply here, and other design skills lose where they disagree.

1. Use installed components first (`components/ui`, `components/reui`): tables `data-grid`, filtering `filters`, boards `kanban`, modals `Dialog` or `AlertDialog`, toasts `sonner`. Never set height, radius, padding, shadow or motion on them; use `size`, `variant`, `spacing`.
2. Color: semantic tokens. State: `<Badge variant="success-light">` from `@/components/reui/badge` at default size, or Alert variants. Raw palette only for categorical identity, with its `dark:` pair.
3. Spacing: `gap-*` on the parent: `gap-1` to `gap-2` in a row, `gap-3` to `gap-4` between groups, `gap-6` to `gap-8` between sections. Type: `text-sm` body, `text-xs` meta, nothing smaller; never resize FrameTitle or CardTitle.
4. Motion: installed parts already animate; never retime them. Yours: hover `transition-colors`; reveal `duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]`; transform and opacity only; never `transition-all`, bounce, or a stagger on table rows or lists of 20+; at most 1 entrance per view; `MotionConfig reducedMotion="user"` plus `motion-reduce:`.
5. Every data region: empty state with an action, `Skeleton` loading, inline error with Retry.
6. Before UI code, write the plan from `.agents/skills/reui/SKILL.md` in your reply. Before you finish, run its self-check on the files you changed and fix every hit (2 rounds at most). Full rules: `.agents/skills/reui/SKILL.md`. If that folder is missing, call the `reui` MCP tool `get_agent_skill`.

Managed by the ReUI installer. Edits between the markers are replaced on the next run.
<!-- END:reui-agent-rules -->

## ShopSure integration boundaries

ShopSure is an existing React 18/Vite/Tailwind 3 prototype. ReUI is additive: reuse
the installed primitives for new work, and keep the established commerce,
SmartHandoff, Collect, authorization and native-dialog contracts intact. The
user explicitly requested visual improvements without overriding product rules.
Do not migrate frameworks or replace working workflows to satisfy a style rule.
Customer authentication is demo-only until a real identity backend is configured;
never describe a local demo login or an unconnected Google button as real OAuth.
Never invent signup, churn, payment or revenue records for the dashboard.

## Progress backup

For every ShopSure coding task, read and apply
`.agents/skills/github-checkpoint/SKILL.md`. The user authorizes regular scoped
commits and pushes to this repository's GitHub remote. Push coherent feature
checkpoints during implementation; verify and push the completed work before
handoff. Preserve unrelated changes and exclude secrets/runtime state.

## Engineering continuation

For ShopSure delivery and acceptance, follow `docs/engineering-loop.md` and resume the active packet in `docs/staff-live-continuation.md`.
