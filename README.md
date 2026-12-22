# Fractured Galaxy III

A playable browser-based, turn-based galactic strategy game. Four factions, 24 planets, 30 rounds, hard difficulty, and a Syndicate player.

## Develop locally

Requires Node.js 20+ and Git. No npm dependencies.

```sh
npm test
npm run dev
```

Open http://localhost:4173 in a browser. The development server rebuilds the worker on launch; restart it after edits. The game saves locally and can export campaign history as JSON. Cloud history sync requires a configured D1 database; the migration is under `drizzle/`. Existing hosted campaign data is not included in this repository.

## Source layout

- `src/engine.js`: game rules, factions, AI, combat and economy.
- `src/ui.js`: interactive map, actions, event history, animations and persistence.
- `src/index.html`: browser UI layout and styles.
- `src/worker-api.js`: hosted API and static asset routes.
- `scripts/test-engine.mjs`: simulation and rules tests.
- `scripts/assemble.mjs`: regenerates `worker/index.js` from source.

Run `npm run assemble` after changes. The original hosted deployment is independent of this repo. The hosting manifest has a placeholder project ID; configure a new deployment before using the Sites-specific build workflow.
