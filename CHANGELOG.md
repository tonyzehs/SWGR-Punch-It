# Changelog

[README](README.md) · [All releases](https://github.com/tonyzehs/SWGR-Punch-It/releases) · [Maintenance guide](docs/maintenance.md)

Each release pairs a Punch It! version with the Steam build it was tested on. Choose the ZIP for your installed build. Earlier downloads stay attached to their original releases.

## [0.1.0](https://github.com/tonyzehs/SWGR-Punch-It/releases/tag/v0.1.0) - 2026-12-12

First standard build for **STAR WARS Galactic Racer** on Windows, Steam build **27200067** (`Auto-399168`). [Source at v0.1.0](https://github.com/tonyzehs/SWGR-Punch-It/tree/v0.1.0) · [Test results](docs/build-27200067.md#startup-tests) · [File hashes](docs/build-27200067.md#standard-file-hashes)

### Player changes

- Skips the intro videos at game launch and keeps the game's save-readiness check. Campaign intros are unchanged.
- Shortens the tools and middleware logo delay from 3 seconds to 0.05 seconds.
- Keeps the photosensitivity warning and leaves the desktop splash image and original videos untouched.
- Runs from three files in `Griffin\Content\Paks` without UE4SS, a DLL loader or special Steam launch options.

### Compatibility

Two manual launches on one PC succeeded, including one with both startup flags removed. The desktop splash image was absent on that PC. Multiplayer, other game builds and alternate variants remain untested in-game.

Remove the three files before updating. If Steam already updated the game, follow the [recovery steps](README.md#after-a-game-update).

### Download

[PunchIt-v0.1.0-Steam-27200067.zip](https://github.com/tonyzehs/SWGR-Punch-It/releases/download/v0.1.0/PunchIt-v0.1.0-Steam-27200067.zip) contains the standard mod. [Drag its Griffin folder into the game directory](README.md#install).

SHA-256 of the ZIP is `95b856affda7c6540485b96421fe52afe27a69bc59211566ea71a2ffab770ff2`.
