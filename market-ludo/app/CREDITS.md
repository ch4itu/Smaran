# Market Ludo: where the parts come from

- **The 3D table, tokens, dice, sounds, music player, Look screen and menus** were created with Google's Playground,
  as a game called "Gilded Ludo" (the files in `src/` that came from it keep their names: `App.tsx`, `Game.tsx`,
  `BoardAndEnvironment.tsx`, `PieceModels.tsx`, `DiceAndVfx.tsx`, `StudioPreviews.tsx`, `BespokeChrome.tsx`,
  `themeCatalog.ts`, `constants.ts`, `ludoLogic.ts`, `utils/`). Its 12 music tracks come from Google's
  Playground music library, described there as royalty-free for commercial use, and are embedded in the page (30 seconds each).
- **Ludo Freeflow's own parts:** the no-turns rules and bots (`src/freeflow.ts`), online play on MagicBlock with
  VRF dice and the leaderboard (`src/online.ts`, program in `programs/`), Smaran sign-in and profiles
  (`src/OnlinePanels.tsx`, shared scripts from `login/build.py`), and the changes to the scene and screens.
- Open-source libraries and their licences: `src/THIRD_PARTY_NOTICES.md`.

Build: `node build.mjs` writes `../index.html` (one file).
