<h1>
  <picture>
    <source media="(max-width: 640px)" srcset="docs/images/punch-it-splash.png">
    <img src="docs/images/punch-it-header.png" alt="Punch It! — Skip Intro Videos">
  </picture>
</h1>

Punch It! skips the intro videos when you launch **STAR WARS Galactic Racer** on Windows. Campaign intros and other in-game cutscenes still play as usual.

The standard build keeps the photosensitivity warning and cuts the startup logo delay from 3 seconds to 0.05 seconds, making the logos imperceptible in practice.

You only need three files to play. No UE4SS, DLL loader, background process or Steam launch options are required.

[Download](#download) · [Install](#install) · [Game updates](#after-a-game-update) · [Uninstall or troubleshoot](#remove-or-troubleshoot) · [Build from source](docs/building.md) · [Maintenance guide](docs/maintenance.md)

## Download

**Check your Steam build first.** Right-click **STAR WARS Galactic Racer** in Steam and choose **Manage → Browse local files**. Go up two levels from the game folder to `steamapps`. Open `appmanifest_4078430.acf` in Notepad and look for `"buildid"`. Leave the file unchanged.

| Windows Steam build | Mod version | Download |
| --- | --- | --- |
| 27200067 | [v0.1.0](CHANGELOG.md) | [Nexus Mods](https://www.nexusmods.com/starwarsgalacticracer/mods/99) · [GitHub ZIP](https://github.com/tonyzehs/SWGR-Punch-It/releases/download/v0.1.0/PunchIt-v0.1.0-Steam-27200067.zip) |

On [GitHub Releases](https://github.com/tonyzehs/SWGR-Punch-It/releases), choose **PunchIt-v0.1.0-Steam-27200067.zip** under **Assets**. The automatic *Source code* downloads are for developers. If your build is missing from the table, leave the mod out until a compatible version is available.

> [!IMPORTANT]
> **Before a game update**, move the [three mod files](#install) out of the game folder. Punch It! can't disable itself when Steam updates the game.
>
> **Already updated?** Follow the [recovery steps](#after-a-game-update) before launching.

### Scope and permissions

The standard mod passed [two startup checks on one PC](docs/build-27200067.md#startup-tests), including one without launch flags. Multiplayer, mod managers and other game builds are untested.

This is an unofficial mod. The [game's Steam licence](https://store.steampowered.com/eula/4078430_eula_0) restricts modifications, changes to attribution notices and user-generated content. The ZIP includes modified copies of game widgets. No permission to redistribute them is implied.

## Install

1. **Close the game.** Remove any earlier intro skip. Check `Griffin\Content\Paks` and its `~mods` subfolder for old `zzz_PunchIt_P` or `zzz_No-Intro_P` files.
2. In Steam, choose **Manage → Browse local files** for the game. You should see `SWGR.exe` and a folder named `Griffin`.
3. **Drag the ZIP's `Griffin` folder into the window containing `SWGR.exe`.** Drop it beside the existing `Griffin` folder. Allow Windows to merge folders. If asked to replace files, cancel and check for an earlier installation.

The merge places these files in `Griffin\Content\Paks` automatically. Keep one matching set.

| File | Standard build size |
| --- | ---: |
| `zzz_PunchIt_P.pak` | 339 bytes |
| `zzz_PunchIt_P.ucas` | 48,944 bytes |
| `zzz_PunchIt_P.utoc` | 601 bytes |

Launch from Steam. The intro videos should be gone. The desktop splash and photosensitivity warning remain unchanged. Shader compilation, loading saves and account prompts can still take time.

## After a game update

1. Close the game. Move any remaining `zzz_PunchIt_P.pak`, `zzz_PunchIt_P.ucas` and `zzz_PunchIt_P.utoc` out of `Griffin\Content\Paks`. Check `~mods` too if you used it.
2. Try starting the game without the mod. If it still has trouble, close the game and back up any changes to original files. In Steam, choose **Properties → Installed Files → [Verify integrity of game files](https://help.steampowered.com/en/faqs/view/0C48-FCBD-DA71-93EB)**. Steam can restore original files and leave added mods in place.
3. Once the game starts normally, close it. [Check the new build ID](#download) and [install](#install) only a version that supports it.

## Remove or troubleshoot

**To uninstall**, close the game and remove only the [three files above](#install). The standard mod leaves the original videos and game packages in place.

| What you see | What to check |
| --- | --- |
| Intro videos still play when launching the game | Check the [build ID](#download), folder and [file hashes](docs/build-27200067.md#standard-file-hashes). Look for an extra `Griffin\Griffin` folder or a second copy in `~mods`. |
| A video plays at the start of a campaign run | This is expected. Punch It! only changes startup before the main menu. |
| The desktop splash image still appears | This image is separate from the intro videos. Punch It! leaves it alone. |
| Startup stalls or crashes | Remove the three files, check for other startup mods and try the [recovery steps](#after-a-game-update). |

An older mod may have replaced `Griffin\Content\Splash\Splash.png` with a four-byte placeholder. Deleting it won't restore the original. Back up other changes before using Steam verification.

Still stuck? [Open a GitHub issue](https://github.com/tonyzehs/SWGR-Punch-It/issues) or [post on Nexus Mods](https://www.nexusmods.com/starwarsgalacticracer/mods/99?tab=posts). Include your Steam build ID, mod version or variant, folder relative to `SWGR.exe`, launch options and the last screen you saw. Leave out account details, personal paths, game files and saves.

## Build the standard mod

[Build from source](docs/building.md) with Node.js 22 or newer, the pinned decoder and a supported Steam installation. The guide covers [common errors](docs/building.md#common-errors) and [tests you can run without the game](docs/building.md#test-without-the-game).

## Other builds and development

| Task | Start here |
| --- | --- |
| Take over maintenance or review a change | [Handoff and code map](docs/maintenance.md) · [Agent instructions](AGENTS.md) |
| Check a game update or prepare a release | [Compatibility review](docs/maintenance.md#when-steam-updates-the-game) · [Release checklist](docs/maintenance.md#prepare-a-release) |
| See what shipped and what was tested | [Changelog](CHANGELOG.md) · [Steam 27200067 build record](docs/build-27200067.md) |
| Compare alternate builds | [Experimental variants](docs/build-27200067.md#experimental-variants) |

## Licence

The [MIT licence](LICENSE) covers the project's original source code, tests and documentation. It grants no rights to the game's content, including the modified widgets in the runtime ZIP. Third-party software retains its own licence. The GPL-licensed decoder is installed separately for local builds and is absent from the runtime ZIP.

## Credits

[Gametism's No-Intro-Splash](https://www.nexusmods.com/starwarsgalacticracer/mods/15) inspired the project. The builder only reads your installed game and its pinned decoder. It does not use the earlier mod as an input.

- [ooz-wasm](https://github.com/SnosMe/ooz-wasm) 2.0.0 supplies the build-time decoder (GPL-3.0-or-later).
- [ReToc](https://github.com/trumank/retoc) was a reference for the Unreal container formats.
- The hash tests use the [official BLAKE3 test vectors](https://github.com/BLAKE3-team/BLAKE3/blob/master/test_vectors/test_vectors.json).

The [header](docs/images/punch-it-header.png) and [splash artwork](docs/images/punch-it-splash.png) were created with ChatGPT.

OpenAI Codex generated code, tests and documentation for this project. A player tested the standard build in Steam. Punch It! is unaffiliated with the game's developer and publisher.
