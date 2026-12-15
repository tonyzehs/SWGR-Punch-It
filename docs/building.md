# Build and test Punch It!

[Player guide](../README.md) · [Maintenance guide](maintenance.md) · [Build record](build-27200067.md)

These commands use PowerShell in the folder containing [package.json](../package.json). The builder reads your local game and writes a separate folder. It never installs the mod or launches the game.

| Task | What you need |
| --- | --- |
| [Check the docs and code](#test-without-the-game) | [Node.js](https://nodejs.org/) 22 or newer |
| [Build the standard package](#build-the-standard-package) | Node.js, the [decoder](#set-up-the-decoder) and the [supported Windows Steam build](../README.md#download) |
| [Run every test](#test-with-the-game) | The build requirements plus both original intro movies |

## Test without the game

Clone [the repository](https://github.com/tonyzehs/SWGR-Punch-It) or extract a GitHub source archive. Use `main` for development or [the v0.1.0 source](https://github.com/tonyzehs/SWGR-Punch-It/tree/v0.1.0) to reproduce the release. Open PowerShell in the extracted project or clone.

```powershell
node --version
Remove-Item Env:\SWGR_GAME_ROOT -ErrorAction SilentlyContinue
node --test
```

Clearing `SWGR_GAME_ROOT` affects this shell only. No npm install is needed. For a documentation-only edit, run `node --test test/docs.test.mjs` to check local links and reachability. That test was added after v0.1.0.

## Set up the decoder

For a normal build, use npm from the repository root.

```powershell
npm ci --ignore-scripts
```

This installs `ooz-wasm` 2.0.0 from the [lockfile](../package-lock.json). The [decoder loader](../src/decoder.mjs) reads the WebAssembly payload embedded in the package and checks its SHA-256 before use. Players do not need this dependency.

**Offline alternative.** If you already have the unmodified WebAssembly payload from that version, you can skip npm. Replace the example path with the path to the raw `.wasm` file.

```powershell
$env:PUNCH_IT_DECODER = (Resolve-Path -LiteralPath 'C:\path\to\decoder.wasm').Path
Get-FileHash -LiteralPath $env:PUNCH_IT_DECODER -Algorithm SHA256
```

Expected SHA-256 is `be3ceea0fc7b4a9ea24715781ea55de9645964a8f2347a1b06c0c859a2eb4bcd`. The environment variable takes precedence over npm. To switch back, run `Remove-Item Env:\PUNCH_IT_DECODER -ErrorAction SilentlyContinue`.

## Build the standard package

1. In Steam, open **Manage → Browse local files**. Copy the path to the folder containing `SWGR.exe` and `Griffin`.
2. Set `$game` below to that path. Choose a fresh output directory outside the game. This example creates a unique name in your temporary folder on each run.

```powershell
$game = 'C:\Program Files (x86)\Steam\steamapps\common\STAR WARS Galactic Racer'
$stage = Join-Path $env:TEMP ('PunchIt-' + [guid]::NewGuid().ToString('N'))
node tools/build.mjs "$game" "$stage"
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$paks = Join-Path $stage 'Griffin\Content\Paks'
Get-ChildItem -LiteralPath $paks -File | Get-FileHash -Algorithm SHA256 | Format-List Path, Hash
```

Expect `Punch It! | Steam 27200067 | standard` and three staged paths. Compare all three [filenames and hashes](build-27200067.md#standard-file-hashes). If you want to play, use the `Griffin` folder inside `$stage` in place of the ZIP's folder in the [installation steps](../README.md#install).

The standard build keeps the photosensitivity warning. [Experimental variants](build-27200067.md#experimental-variants) reuse the filenames, so give each its own directory. The [movie trimmer](build-27200067.md#separate-movie-experiment) is a separate experiment.

## Test with the game

Set `$game` as in the [build example](#build-the-standard-package). You can skip the manual build. The tests read the original packages and movies, build temporary copies and remove their own output.

```powershell
if (-not $game -or -not (Test-Path -LiteralPath (Join-Path $game 'SWGR.exe'))) {
    throw 'Set $game to the folder containing SWGR.exe'
}
$env:SWGR_GAME_ROOT = $game
node --test
if ($LASTEXITCODE -ne 0) { throw 'Tests failed' }
```

The full run adds six tests. Look for **rebuild and independently inspect standard** and **CLI stages two 1.1 s clips** in the output. Without `SWGR_GAME_ROOT`, Node never registers those tests. The basic run can therefore report zero skipped tests.

The checks cover all four build modes, repeated builds, exact widget edits, package imports, file hashes and the separate movie experiment. A junction simulation is reported if Windows denies link creation. Only a [manual launch](maintenance.md#check-the-game-in-person) can confirm the experience on screen.

## Common errors

| Symptom | Next step |
| --- | --- |
| Missing `pakchunk0-Windows.utoc` | Point `$game` at the folder containing `SWGR.exe`. The builder adds `Griffin\Content\Paks` itself. |
| Unexpected table size, unknown table, widget or instruction | Check the [Steam build ID](../README.md#download) and stock files. For a new build, start a [compatibility review](maintenance.md#when-steam-updates-the-game). |
| Missing decoder or unexpected decoder hash | Check `PUNCH_IT_DECODER` first. Clear a stale override and repeat [decoder setup](#set-up-the-decoder). |
| Refusing to overwrite, staging inside the game, or a junction error | Pick a fresh real folder outside the installation. Use the temporary path above if the checkout drive cannot be resolved. |
| Movie test reports an unexpected original size or hash | Check whether an older mod replaced a `.bk2` file. Back up changes before [restoring original files](../README.md#after-a-game-update). |
| Tests pass but the game stalls | Remove the mod and confirm normal startup. Record the last visible screen and [report the issue](../README.md#remove-or-troubleshoot). |

[Back to the README](../README.md)
