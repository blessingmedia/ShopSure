# Workspace resource catalog

These upstream resources are vendored locally for agent reference. Start with the named entry, then follow its upstream documentation. Local copies are reference material, not automatic runtime dependencies.

| Resource | Local entry | Primary use |
| --- | --- | --- |
| [Impeccable](https://github.com/pbakaus/impeccable) | `impeccable/` | Creative direction, design criticism, responsive refinement and removing generic AI design |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `ui-ux-pro-max/` | Typography, colour systems and UX guidance |
| [Anthropic Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | `anthropics/skills/frontend-design/` | Distinctive, intentional frontend compositions |
| [Vercel Agent Skills](https://github.com/vercel-labs/agent-skills) | `vercel-agent-skills/` | React performance and web interface reviews |
| [Marketing Skills](https://github.com/coreyhaines31/marketingskills) | `marketing-skills/` | Conversion optimisation, positioning, copywriting and SEO |
| [Motion](https://github.com/motiondivision/motion) | `motion/` | Lightweight interactive animations |
| [Anime.js](https://github.com/juliangarnier/anime) | `anime/` | Creative SVG and timeline animation references |
| [Lucide](https://github.com/lucide-icons/lucide) | `lucide/` | Consistent professional iconography |
| [Playwright](https://github.com/microsoft/playwright) | `playwright/` | Automated responsive and functional testing |
| [Lighthouse](https://github.com/GoogleChrome/lighthouse) | `lighthouse/` | Performance, accessibility and SEO testing |
| [axe-core](https://github.com/dequelabs/axe-core) | `axe-core/` | Accessibility auditing |

## Working with this bundle

1. Read the upstream README in the relevant local directory.
2. For skill-oriented resources, locate its `SKILL.md` or equivalent instructions before applying examples.
3. Prefer this workspace's established dependencies and scripts. The landing page already has Playwright and axe-core integration packages.
4. Validate visual or quality changes with the smallest relevant build/test command and, for browser behaviour, responsive Playwright coverage.
5. Do not commit upstream vendored resource changes unless intentionally updating the bundle.
