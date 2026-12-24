# Architecture

This repository is a reusable platform for deterministic turn-based games across web, desktop, and mobile.

It remains a starter template, so the architecture still needs to preserve the thin-template boundary and the extraction path for long-lived shared packages.

## Primary architectural goal

Keep game rules independent from delivery surface so the same game can run:

- entirely on-device for local or offline play
- on a backend service for online multiplayer and validation

## Workspace boundaries

The repository still uses `apps/*`, `packages/*`, and `templates/platform-packages/*` as its top-level layout, but the default workspace graph is intentionally narrower than the directory tree.

## Workspace classes

### Active apps

`apps/web`, `apps/mobile`, and `apps/desktop` are the active apps. They participate in default root commands and CI, and each one is expected to expose `lint`, `check-types`, `test:unit`, `test:integration`, and `test:e2e`.

### App-private modules

`apps/web/packages/*` and `apps/desktop/packages/*` are app-private modules. They should be treated as internal implementation modules owned by their parent app rather than reusable publishable packages.

### `apps/web`

Browser client for account-based play, onboarding, lobbies, match history, and gameplay.

### `apps/mobile`

Mobile client for local play, adapted for touch interactions. The typed client for online matches in `lib/online-game-client.ts` is not connected to a screen or a server address yet.

### `apps/desktop`

Desktop client for local play. `src/renderer.ts` routes between the screens, `src/games` holds the game tables, `src/screens` everything else. The typed client for online matches in `src/platform/online` is not connected to a screen or a server address yet.

#### `apps/web/packages/*`

Internal web-only modules such as app-pack seams and presentation helpers. They are validated like code, but they are not part of the template's publishable package surface.

#### `apps/desktop/packages/*`

Internal Electron platform modules for commands, persistence, documents, preferences, and window state. They are validated through the desktop app rather than promoted into the top-level shared package graph.

### `packages/*`

Shared packages carry the reusable platform logic:

- `game-contracts`: shared types for moves, turns, players, matches, replays, and results
- `game-engine`: deterministic serial turn engine that runs locally or on the server
- `card-kit`: card-specific identities, visibility helpers, stack helpers, and deck utilities layered on top of the generic engine
- `game-uno`, `game-poker`, `game-tcg`, `game-phase-10`, `game-tic-tac-toe`: the rules of one game each, with its adapter, presets, player view, and bots
- `game-session`: local sessions with hotseat and bots, and server-authoritative sessions that rebuild a match from its replay
- `game-catalog`: registration of supported games and their metadata
- `multiplayer-contract`: room, match event, and online API types used by clients and server
- `auth-contract`: account and session types
- `game-server-bridge`: encoding of the external simulation protocol of `game-server`
- `game-fixtures`: recorded matches that the packages and the bridge are checked against
- `ui`: cross-platform presentation primitives where reuse is worth it

In a game package `index.ts` only lists the public names. The rules live in modules such as `match-state.ts`, `moves.ts`, `view.ts`, and `bot.ts`.

### `templates/platform-packages/*`

This scaffold remains the extraction path for packages that outgrow this repository and need to move into a dedicated public package repository.

## Runtime model

### Local mode

- the client hosts the game engine
- moves are validated in-process
- results can be stored locally first and synced later when appropriate

### Online mode

- the server is authoritative for room state and accepted moves
- clients submit intents or moves through a typed transport layer
- the same shared engine validates and applies those moves on the server
- clients render the resulting state and maintain optimistic UI only where safe

## Core invariants

- game rules must be deterministic for the same starting state and move sequence
- shared rule evaluation must not depend on UI framework or platform APIs
- the core engine only accepts one authoritative action at a time from one selected actor at a time
- simultaneous-action engines are out of scope for this platform
- account identity must be stable across platforms
- match results must be attributable to players and games in a normalized way
- adding a new game should mostly mean implementing a new rules package plus metadata, not reworking the platform

## Data flow

1. A player authenticates and enters a local session or online room.
2. A game definition is loaded from the shared game catalog.
3. The shared engine creates the initial match state.
4. Players submit moves through the local runtime or server API.
5. The engine validates and applies the move.
6. State updates are broadcast to connected clients when online.
7. Final results are persisted to player history when the match ends.

## Server-authoritative matches in the web app

`apps/web/src/domain/game-matches` holds everything about a stored match:

- `registry.ts`: the games that can be stored, each with its adapter and player view
- `runtime.ts`: what each game adds for play: move parsing, seats of a preset, and bots
- `match-session.ts`: starts a match and advances it by one move, including the bot turns
- `match-record.ts`: the stored form of a match and its database rows
- `match-dto.ts`: what leaves the server. The snapshot is the only form for running matches and shows one player's view

Rooms (`apps/web/src/domain/game-rooms`), the HTTP routes, and the WebSocket server (`apps/web/scripts/next-websocket-server.ts`) use these modules and build no snapshots of their own.

## App manifest contract

Every deployable app should expose an `app.manifest.ts` file.
