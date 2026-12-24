# Turn-based game template

## Tests and validation

New behaviour ships with automated tests for the expected result and the edge cases that matter. While working, run the focused tests for what changed; before finishing, run the suite for the affected workspaces and the lint and type checks.

If a check cannot run here, say which command you tried, what stopped it, and the command to run instead.

## Workspace boundaries

- Keep the boundary between apps and packages explicit, and the dependency graph free of cycles.
- Put cross-platform business logic and typed contracts in shared packages, and platform adapters in the app that needs them.
- When an interface changes, update the shared contract or type before the platform implementations.
- Game rules, move and state formats, seeds and replays are persisted and shared with the server: changing them breaks stored matches.
- While a match is active, a response or live update may only contain `buildMatchSnapshotDto` output from `apps/web/src/domain/game-matches`; the raw state holds every hand and the seed.
- `apps/web` started as a copy of `next-template`. Admin reports, profile, authorization, notifications, site configuration, settings and `apps/web/packages` other than `card-games` are maintained there; do not restructure them here.
- `bun run lint` in `apps/web` formats the files, then fails on an uncommitted change in `game-session-frame.tsx` or `phase10-page-client.test.tsx`.

## Commands

- `bun run test:unit`: unit tests (Node test runner for the packages and scripts, Vitest for web and mobile components)
- `bun run test:integration`: integration tests; needs Docker
- `bun run test:e2e`: Playwright end-to-end tests
- `bun run test`: all three, in that order
- `bun run lint`
- `bun run typecheck`
- `bun run build`

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
