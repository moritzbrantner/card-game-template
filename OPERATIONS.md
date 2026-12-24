# Operations

This file captures the operating model for the card-game template.

## Deployment model

- web: one Node server with pages, API routes, accounts, and match updates over WebSocket (`bun run build`, then `bun run start` in `apps/web`), plus the outbox worker
- desktop and mobile: packaged releases that play locally and need no backend

## Release expectations

- shared contracts and engine changes should be validated before platform-specific releases
- gameplay changes should be tested in both local and online execution modes
- schema-affecting backend changes should be rolled out with backward compatibility where possible

## Rollback priorities

1. restore backend compatibility for active matches
2. disable or roll back broken game definitions
3. preserve match integrity and result correctness ahead of non-critical UI fixes

## Operational runbooks still to write

- account login failure handling
- realtime room desynchronization handling
- stuck or abandoned match resolution
- result reconciliation when local state and server state disagree
- game version compatibility during app upgrades

## Monitoring priorities

- authentication success and failure rates
- room join success rate
- move processing latency
- desync or invalid-move rejection rate
- match completion rate
- result write failures
