# Mobile app

Expo app with file-based routing in `app/`. Each game has a tab in `app/(tabs)` that plays a local session with the shared game packages. `components/` holds the themed building blocks, `constants/` and `hooks/` the theme.

```bash
bun install      # in the repository root
bun run dev      # Metro on port 4002
bun run android  # or: bun run ios, bun run web
```

`bun run test:unit` runs the source checks and the component tests, `bun run test:e2e` starts the web build of the app and runs Playwright against it.
