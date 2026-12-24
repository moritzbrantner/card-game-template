# Infrastructure

The web app contains the backend: accounts, API routes, matches, rooms, and the live updates of matches. It needs PostgreSQL. Mail delivery and an S3-compatible store for profile images are optional.

## Environments

- `local`: developer machine running one or more client apps plus optional local backend services
- `test`: automated validation for shared logic, API contracts, and multiplayer flows
- `staging`: pre-production environment for account, matchmaking, and persistence checks
- `production`: live environment for authenticated players and tracked results

## Services

| Component      | Purpose                                                       | Where                                                     |
| -------------- | ------------------------------------------------------------- | --------------------------------------------------------- |
| Web server     | Pages, API routes, and the WebSocket for UNO-style matches    | `apps/web/scripts/next-websocket-server.ts`               |
| Database       | Accounts, profiles, rooms, match records, results, job outbox | PostgreSQL, schema in `apps/web/src/db`                   |
| Outbox worker  | Queued mail and announcements                                 | `bun run jobs:work` in `apps/web`, or the cron endpoint   |
| Mail           | Account lifecycle mail                                        | Written to the console by default, Mailpit in development |
| Object storage | Profile images                                                | Any S3-compatible store, RustFS in development            |

## Data that must persist

- player accounts
- player profiles
- match records
- per-player results
- game metadata
- optional rankings, streaks, or progression summaries

## Environment configuration

- `apps/web/src/config/env.ts` reads and validates the variables of the web app; `apps/web/scripts/server-address.ts` does so for `HOST` and `PORT`
- `apps/web/.env.example` documents the variables for local development, including the host ports of the Docker services; `apps/web/.env.e2e.example` holds the values of the end-to-end tests
- the mobile and desktop apps play locally and take no server address

Secrets of the subtree sync workflows:

- `GH_SUBTREE_SYNC_TOKEN`
- `MONOREPO_SUBTREE_DISPATCH_TOKEN`

## Operational constraints

- local development should work with the shared engine without requiring the full online stack
- online mode should tolerate reconnects and transient client disconnects
- result persistence should happen on the backend in multiplayer mode
- the platform should support adding new games without new infrastructure primitives

## Safety constraints

- never trust client-reported wins in online multiplayer without server validation
- avoid coupling persistent match records to a single client platform
- keep auth and result schemas stable across game additions
- Do not print any of these tokens in workflow logs
