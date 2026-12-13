# Punch It!

Skip the opening movies in **STAR WARS Galactic Racer** on Windows. The standard build also shortens the middleware logos and keeps the photosensitivity warning.

Punch It! runs as three Unreal content files. You only need Node.js to build them. The game needs no UE4SS, DLL loader, background process or Steam launch options.

**Tested on Steam build 27200067 (Auto-399168).** Two manual launches on one PC skipped the opening sequence and exited cleanly. The second run used neither `-nosplash` nor `-nostartupmovies`. [See the test record and limitations](docs/build-27200067.md#startup-tests).

> [!IMPORTANT]
> **Before a game update**, move the [three Punch It! files](#install) out of the game folder. The mod can't disable itself when Steam updates the game.
>
> **Already updated?** You can [verify the game files in Steam](#after-a-game-update) and reinstall Punch It! once your new build is supported.

### Scope and permissions

This is an unofficial development project. The [game's Steam licence](https://store.steampowered.com/eula/4078430_eula_0) restricts modifications, changes to attribution notices and user-generated content. The output contains modified copies of game widgets. No permission to redistribute those files is implied. Multiplayer compatibility has not been tested.

## Build the standard mod

This repository contains the builder, tests and documentation. You supply the game files from your Steam installation.

1. Install [Node.js](https://nodejs.org/) 22 or newer, including npm.
2. Find the game's installation folder in Steam. The correct folder contains `Griffin` and `SWGR.exe`.
3. Open PowerShell in this repository. Adjust `$game` if your Steam library is on another drive.

```powershell
$game = 'C:\Program Files (x86)\Steam\steamapps\common\STAR WARS Galactic Racer'
npm ci --ignore-scripts
node tools/build.mjs "$game" ".\build\standard"
```

The builder reads your installation and writes to `build\standard\Griffin\Content\Paks` inside this project. It refuses to write into the game folder or overwrite a previous build. If you rebuild, choose a fresh output folder.

## Install

Close the game. Remove any earlier startup override, including the older `zzz_No-Intro_P` files, before installing Punch It! Check both `Paks` and any `~mods` subfolder for duplicates.

Copy these three files together from the build folder into **`Griffin\Content\Paks` directly under the game folder**. Stop if a destination file already exists.

| File | Standard build size |
| --- | ---: |
| `zzz_PunchIt_P.pak` | 339 bytes |
| `zzz_PunchIt_P.ucas` | 48,944 bytes |
| `zzz_PunchIt_P.utoc` | 601 bytes |

Launch from Steam. The opening movies should be skipped. Shader compilation, loading saves, account prompts and agreements can still take time. The desktop splash image is separate and Punch It! leaves it alone.

## After a game update

Close the game before you start.

1. **Verify game files (optional).** Back up any changes to original game files you want to keep. In your Steam Library, right-click **STAR WARS Galactic Racer** and choose **Properties → Installed Files → [Verify integrity of game files](https://help.steampowered.com/en/faqs/view/0C48-FCBD-DA71-93EB)**. Wait for Steam to finish.
2. **Check for leftover files.** Steam can repair original game files but may leave added mods in place. Before launching, move any remaining `zzz_PunchIt_P.pak`, `zzz_PunchIt_P.ucas` and `zzz_PunchIt_P.utoc` out of `Griffin\Content\Paks`. Check `~mods` too if you used it.
3. **Reapply when compatible.** Confirm the game starts without Punch It!, then close it. [Install](#install) a version confirmed for your new Steam build. If none is available, leave the mod out for now.

## Remove or troubleshoot

**To uninstall**, close the game and remove only the three `zzz_PunchIt_P` files listed above. The standard mod leaves the original videos and startup packages in place.

| Symptom | What to check |
| --- | --- |
| The builder rejects the game data | Check your Steam build and confirm the stock packages are intact. A new game build needs a compatibility review. |
| An output file already exists | Pass a fresh output directory to the builder. |
| The intro still plays | Check the destination and filenames. Compare all three [file hashes](docs/build-27200067.md#standard-file-hashes) and keep one matching set installed. |
| Startup stalls or crashes | Remove the three files and check normal startup first. Look for other startup mods or changes left by an older install. |
| A desktop image still appears | The desktop splash and the in-game opening movies are separate. This mod changes the in-game startup sequence. |

An older mod may have replaced `Griffin\Content\Splash\Splash.png` with a four-byte placeholder. Deleting the placeholder will not restore the original. If you need to recover stock files, back up other modifications before using Steam's file verification.

## Other builds and development

The standard build is the only variant tested in-game. For package details, experimental variants, offline builds and update checks, see the [build notes](docs/build-27200067.md).

Run the tests from the project root. The second command group adds checks against your installed game using the `$game` path from the build step.

```powershell
node --test

$env:SWGR_GAME_ROOT = $game
node --test
```

The tests build into temporary directories. They do not install the mod or launch the game.

When reporting a problem, include the Steam build ID, variant, install path relative to the game folder, launch options and the last screen you saw. Redact personal paths and account details. Keep game assets and saves out of reports.

## Credits

[Gametism's No-Intro-Splash](https://www.nexusmods.com/starwarsgalacticracer/mods/15) inspired the project. The builder only reads your installed game and its pinned decoder. It does not use the earlier mod as an input.

- [ooz-wasm](https://github.com/SnosMe/ooz-wasm) 2.0.0 supplies the build-time decoder (GPL-3.0-or-later).
- [ReToc](https://github.com/trumank/retoc) was a reference for the Unreal container formats.
- The hash tests use the [official BLAKE3 test vectors](https://github.com/BLAKE3-team/BLAKE3/blob/master/test_vectors/test_vectors.json).

OpenAI Codex generated code, tests and documentation for this project. A player tested the standard build in Steam. Punch It! is unaffiliated with the game's developer and publisher.
