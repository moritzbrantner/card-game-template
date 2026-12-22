# Decisions

## 2026-04-17

### The repository serves as a turn-based game platform template

- Decision: Position the monorepo as a reusable template for deterministic turn-based games rather than a generic app starter.
- Rationale: The product goal is specific: cross-platform turn-based games with reusable logic, replayability, and multiplayer support.
- Consequence: Root documentation and package boundaries should optimize for a generic turn engine, with card-specific helpers layered on top.

### The game engine must run both locally and on the server

- Decision: Shared game rules should be implemented in a portable package with no platform-specific dependencies.
- Rationale: The same game must support local play and server-authoritative multiplayer without duplicated rule logic.
- Consequence: UI layers can render state, but rule execution and move validation belong in shared domain code.

### Accounts and result tracking are first-class capabilities

- Decision: Player identity and match history are part of the platform baseline.
- Rationale: Multiplayer, progression, and cross-device continuity depend on stable accounts and persisted results.
- Consequence: Backend planning must include authentication, player records, and match result storage from the start.

### Cross-platform parity matters more than platform-specific divergence

- Decision: Web, desktop, and mobile should share the same domain contracts and gameplay behavior.
- Rationale: A template is most useful when a game can be shipped broadly with minimal rule drift between platforms.
- Consequence: Platform-specific code should stay at the shell and UX layers, not in the game model.

## 2026-09-12

### Online card matches target game-server for authority

- Decision: Use `game-server` as the canonical runtime target for server-authoritative online matches. Keep `multiplayer-setup-service` as an optional rendezvous/signaling path for explicitly peer-hosted or casual modes, not as the authority for hidden-information card games.
- Rationale: `multiplayer-setup-service` deliberately stops at connection setup and WebRTC signaling, while card games need one trusted owner for hidden hands, legal-move validation, reconnect state, snapshots, and replay. `game-server` already owns those runtime responsibilities.
- Consequence: Accounts, lobby discovery, match history, and product persistence remain application concerns in this repository. Live-match transport should move behind a dedicated adapter targeting `game-server`; peer-to-peer setup must not silently replace server authority.
- Integration gate: Do not duplicate the TypeScript rules inside the Rust server just to connect the repositories. The integration is complete only when an explicit turn-based simulation/protocol boundary can run the same deterministic fixtures and replay fingerprints, and when `game-server` exposes the per-match transport routing and browser-facing client contract required by the web app.

## 2026-12-22

### A server-authoritative match shows each viewer only their own cards

- Decision: While a match is active, every response and live update carries the viewer's projected `view` and nothing else about the game state. The raw match state, the shuffle seed, other players' hands and legal moves, the draw pile, and the identity of a card somebody drew stay on the server.
- Live updates: The WebSocket builds a snapshot per subscriber from that subscriber's identity, with the same builder as the HTTP routes. Events name the player and the kind of move, never the card.
- Replays: A replay holds every hand and the seed, so it is refused with a conflict while the match is active. Once the match is completed or abandoned, each of its players may load the full replay, including the bird's-eye view.
- Finished matches: The snapshot keeps showing the viewer's own cards; a finished poker hand also shows all hands. Everything else is in the replay.
- History: Match lists and player profiles carry results and counts only, and never cards. Profiles list finished matches only.
- Spectators: There is no spectator access. Snapshots, live updates, and replays answer "not found" to anyone without a seat. If spectating is added, a spectator gets the projection without a viewer, which contains public information only.
- Seeds: The server draws a random seed per match, independent of the match id. The generator behind `createSeededRandom` keeps 128 bits of the seed, because a player could search a 32-bit seed space with the cards in their own hand.
- Consequence: A new online game must hide everything private in its player view and must keep private card names out of its public status text.
