# Working on Punch It!

Start with the [README](README.md) for player-facing behaviour and supported builds. The [maintenance guide](docs/maintenance.md) maps the code, tests and release process. The [changelog](CHANGELOG.md) links each shipped version to its evidence.

## Before editing

- Check the current branch, recent commits and working tree. Preserve unrelated work. Check the [build record](docs/build-27200067.md) before interpreting a result for Steam 27200067.
- Use normal Git commands in a clone. In a workspace with `SWGR-Punch-It.git` instead of `.git`, run `git --git-dir=SWGR-Punch-It.git status -sb` from the project root and use that prefix for other Git commands. A source ZIP has no history.
- Treat ignored handoff notes, archives and installed files as local snapshots. Follow the tracked guides for the current packaging layout. Never commit game assets, generated packages or private notes.

## While working

- Keep the standard mod to three files under `Griffin/Content/Paks`. Preserve the photosensitivity warning, save-readiness checks and original game files. Follow the [compatibility review](docs/maintenance.md#when-steam-updates-the-game) for unfamiliar builds.
- Stage outside the game. Automated tests do not install or launch it. Change the owner's installation or launch the game only when requested.
- Keep new reader resources reachable from the README. Link a new guide from the page where someone would look for it, and include a way back.

## Before handing over

- Use [the appropriate checks](docs/building.md). Run `node --test test/docs.test.mjs` for documentation changes. Report basic tests, tests with game files and manual launches separately.
- Review the diff. Periodically clean up your own obsolete temporary files. Preserve the owner's work, reference files and release archives.
- [Leave a short handoff](docs/maintenance.md#leave-a-handoff) with any remaining work. **Always ask the owner for confirmation and permission before pushing a release.**
