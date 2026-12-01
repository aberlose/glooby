# Glooby

Mobile app (Expo) + TypeScript API (Hono) to track books and share reading with friends.
Spec: docs/superpowers/specs/2026-11-28-foundation-design.md. Brand: docs/product/brand.md.

## Commands

- `pnpm install` — install (Node version from `.node-version`, enforced)
- `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm deps:check` — the checks CI runs
- `pnpm format` — format everything with Prettier

## Rules

- Everything in the repo is in English: code, comments, docs, commits.
- Name folders and modules by concept, never by tool (`migrations/`, not `drizzle/`).
- Commits follow Conventional Commits.
- Never push to `main`, never merge a PR: the owner approves the spec, the plan and every PR.
- Work on a branch `feat/<issue>-<slug>` or `chore/<issue>-<slug>`; one PR per plan batch, about 400 changed lines at most.
- Update the docs a change affects in the same PR: GLOSSARY.md, docs/adr, docs/architecture, docs/guides, CLAUDE.md files.
- Use GLOSSARY.md terms in code, API and copy. Create ADRs only for decisions that are hard to reverse, surprising without context and the result of a real trade-off.
- Module boundaries are enforced by dependency-cruiser (`.dependency-cruiser.cjs`); fix the design, never the rule.
- TypeScript stays below 6.1 until typescript-eslint supports newer versions.
- The repository is public: never commit secrets. Secrets live in GitHub Environments, EAS and Fly.io.
- `.env*` files are ignored by git and unreadable to the agent. Example environment files are named `env.example` (no leading dot) so they stay readable and committed.

## Workflow and skills

| Task size    | Path                                           |
| ------------ | ---------------------------------------------- |
| Fix          | systematic-debugging → failing test → fix → PR |
| Small change | short design approved in chat → TDD → PR       |
| Feature      | full lifecycle below                           |

Feature lifecycle: brainstorming (+ grilling for large features, + domain-modeling) → spec approved →
writing-plans → plan approved → using-git-worktrees → subagent-driven-development with
test-driven-development (codebase-design for module interfaces) → verification-before-completion →
code-review → pr + finishing-a-development-branch → owner merges.

Use exactly these skills for these roles; do not use the overlapping ones in parentheses:
debugging = superpowers:systematic-debugging (not diagnosing-bugs); TDD = superpowers:test-driven-development
(not mattpocock tdd); final review = mattpocock code-review (not requesting-code-review);
review feedback = superpowers:receiving-code-review; PR body = mattpocock pr; UI prototypes = mattpocock
prototype; official-docs research = mattpocock research; manual owner steps = mattpocock wizard.

## Where things live

- docs/product — brand and product vision · docs/architecture — system map · docs/adr — decisions
- docs/guides — how-tos (start with local-setup.md) · docs/superpowers/{specs,plans} — work artifacts
- packages/config — shared TS/ESLint/Prettier configs and dependency rules
- apps/api — Hono API (rules in apps/api/CLAUDE.md) · packages/contracts — request and response schemas and error codes shared by app and API
