# Development instructions

- Keep the game playable: Syndicate default, Hard, 24 planets, 30 rounds, normal animation speed.
- Player decisions must only be made on the actual player turn after earlier AI turns finish. Never precommit orders. Resolve and display faction actions in strict chronological rotating initiative order.
- Prioritize graphical map controls, clear origin/target selection, contextual actions, and short movement/battle animations; keep event logs collapsed by default.
- Preserve automated resource accounting, loyalty, supply, contested occupations, diplomacy, alternative hubs, balanced distinct factions, randomized combat and competitive AI.
- Preserve save/load, persistent campaign history, event snapshots, and JSON exports so completed games can be inspected for balance and usability. Do not clear saves without explicit permission.
- Edit src/ rather than the generated worker. Run npm test and npm run assemble; test UI changes in a browser where possible.
- Never claim tests or features were verified if they were not. Do not publish or change the original live deployment without permission.
