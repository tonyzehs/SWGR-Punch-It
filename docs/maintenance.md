# Maintaining Punch It!

[README](../README.md) · [Build and test](building.md) · [Changelog](../CHANGELOG.md) · [Agent instructions](../AGENTS.md)

## Start here

**Current release.** [v0.1.0](https://github.com/tonyzehs/SWGR-Punch-It/releases/tag/v0.1.0) targets Windows Steam build **27200067**. Both [Nexus Mods](https://www.nexusmods.com/starwarsgalacticracer/mods/99) and GitHub carry the standard package. Use the [download table](../README.md#download) for supported versions and the [changelog](../CHANGELOG.md) for each ZIP, tag and test record.

**Last verification on 2026-12-15.** A clean source export on Node.js 24.21.0 passed 18 tests without the game and 24 with Steam build 27200067. The rebuilt files matched the published ZIP contents. Windows denied junction creation, so that test used its simulated fallback. This check did not launch the game.

**Still untested.** Only the standard variant has been tried in the game. The [two recorded launches](build-27200067.md#startup-tests) took place with the desktop splash already absent. The next useful check is a [clean comparison](#check-the-game-in-person) with the stock splash, title input and removal of the mod.

### Pick up a task

1. Check `git status -sb` and `git log -3 --oneline`. To see what changed since the release, run `git diff --stat v0.1.0 HEAD`. Keep any unrelated local edits intact.
2. Check [open issues](https://github.com/tonyzehs/SWGR-Punch-It/issues) and [Nexus posts](https://www.nexusmods.com/starwarsgalacticracer/mods/99?tab=posts) for a matching report. Record the Steam build ID and mod version separately.
3. [Run the basic tests](building.md#test-without-the-game) before editing. For a build or compatibility change, also [run the full suite](building.md#test-with-the-game) against the matching game files.

If you're in a source archive, Git history is available on [GitHub](https://github.com/tonyzehs/SWGR-Punch-It/commits/main). For a workspace with a separate Git directory, see the [local Git instructions](../AGENTS.md#before-editing).

## Code map

Follow a standard build from the command line to the three files.

| Step | Where to look | What to preserve |
| --- | --- | --- |
| Select a mode and destination | [Build CLI](../tools/build.mjs) and [staging](../src/stage.mjs) | Standard mode selects `intro` and `tools`. Staging checks the destination twice and rejects existing targets, links and paths inside the game. |
| Read the original widgets | [Steam profile and reader](../src/game.mjs), [decoder](../src/decoder.mjs) and [BLAKE3](../src/blake3.mjs) | Match the stock table, decode only the requested blocks, check chunk and widget hashes, and keep package imports in order. |
| Change the startup sequence | [Widget edits](../src/startup.mjs) and [build-specific offsets](build-27200067.md#what-changes) | Check original bytes before patching a copy. Keep the game's save-readiness check and the asynchronous logo delay. Leave the warning widget out of the standard package. |
| Write the three files | [Container writer](../src/container.mjs) | The matching `.pak` contains empty indexes. The `.ucas` holds data and the `.utoc` indexes it. Keep their names, container ID and package IDs consistent. |

The separate [movie trimmer](../tools/trim-movies.mjs) checks its own input and output hashes. Never include its clips in the standard package.

### Tests and project files

| Area | Files to check |
| --- | --- |
| A widget, build profile, output path or mode | [Build tests](../test/build.test.mjs) for original input checks, exact byte differences, imports, output names, hashes and repeatability |
| Container layout or digest code | [Container tests](../test/container.test.mjs) for the PAK, UTOC, directory and package store, plus [BLAKE3 vectors](../test/blake3.test.mjs) |
| Staging or movie handling | [Movie and staging tests](../test/trim-movies.test.mjs) for packet boundaries, missing files, collisions and links |
| Documentation or artwork | [Documentation test](../test/docs.test.mjs) for local links, headings and resources reachable from the README. Check external destinations and the rendered page separately. |
| Tooling, dependencies or versions | [Package settings](../package.json), [npm lockfile](../package-lock.json) and the [decoder digest](../src/decoder.mjs) |
| The contents of a commit | [Ignored files](../.gitignore) and [line endings](../.gitattributes). Inspect `git diff --cached --stat` for game data, archives, local notes and generated files. |

## When Steam updates the game

A new Steam build needs a fresh review even if the intro looks the same. The builder checks the files themselves. The build number in the CLI banner comes from the profile.

1. **Identify the change.** Record the [installed build ID](../README.md#download) and executable version. Compare the stock `pakchunk0-Windows.utoc` size and SHA-256 with [the current profile](../src/game.mjs). Confirm the files are original before treating a mismatch as an update.
2. **Review the inputs.** Check the IoStore version and layout, package-store header index, widget IDs, names, hashes and ordered imports. Recheck the original movies separately if the movie tests fail.
3. **Review the behaviour.** Trace movie setup, save readiness and logo advancement in the new widgets. Serialized offsets and Blueprint jump destinations use different coordinates. The [old build record](build-27200067.md#what-changes) is a reference for that build only.
4. **Update code and evidence together.** Change the profile, byte checks and affected tests only after explaining the differences. Keep the checks strict. A new hash alone cannot establish compatibility. Build twice in fresh folders and compare every output.
5. **Keep the history.** Add a record under `docs/` for the new build with its inputs, hashes, test results and limitations. Link it from the changelog. Update the supported build table, examples and verification summary above when support changes. Preserve earlier results.

## Check the game in person

Automated checks cannot confirm the menu accepts input. For a manual test, record the exact ZIP, Steam build, other mods, splash state and launch flags. With the game closed between steps, use the [player instructions](../README.md#install).

- Establish normal launch behaviour with the original splash, no intro mods and neither `-nosplash` nor `-nostartupmovies`.
- Install the standard ZIP and try a first and repeat launch. Check the warning, intro videos, logo screen, title input and normal exit. If checking campaign behaviour, record the start of a run separately.
- Remove only the three mod files. Check that normal startup returns. Record any missing check as untested.

If a launch fails, [restore normal startup](../README.md#after-a-game-update) before testing another change. Keep personal paths, accounts, game assets and saves out of reports.

## Prepare a release

1. Match the version in [package.json](../package.json) and the [lockfile](../package-lock.json) with the intended tag. Confirm the [supported build](../README.md#download), [changelog](../CHANGELOG.md) and test record agree. Check [licensing and credits](../README.md#licence) for the source, game-derived files and artwork.
2. [Build the standard variant](building.md#build-the-standard-package) in a fresh folder. Zip only its `Griffin` folder. Every file in the archive should be directly under `Griffin/Content/Paks/`. Name the file `PunchIt-v<version>-Steam-<build>.zip`. Exclude source archives, extra parent folders and alternate variants.
3. Extract the candidate to an empty folder. Confirm exactly the [three expected files](../README.md#install), compare each SHA-256 with the build output and run the [manual checks](#check-the-game-in-person). Run `Get-FileHash -Algorithm SHA256 -LiteralPath $zip` with `$zip` set to the archive path. Repacking can change the ZIP digest while leaving the three file hashes unchanged.
4. **Ask the project owner for explicit confirmation before pushing a release.** Provide the commit, proposed tag, target Steam build, archive hash, test coverage, remaining risks and intended destinations.
5. After an approved publication, check the public tag and ZIP against the tested commit and archive. Verify the download and the links between [GitHub](https://github.com/tonyzehs/SWGR-Punch-It) and [Nexus Mods](https://www.nexusmods.com/starwarsgalacticracer/mods/99). Keep the install path, update warning, credits and AI disclosures consistent.

## Leave a handoff

Keep long-term decisions in the linked guides. If work remains, include these four points in the handoff to the owner or the next maintainer.

- **State** — Branch, commit, Steam build, variant and any uncommitted work.
- **Change** — What changed, why, and the files or evidence that explain it.
- **Checks** — Commands and outcomes, which inputs were available, and what still needs a player.
- **Next step** — The first unresolved decision or action, any blocker and whether anything was published.

[Back to the README](../README.md)
