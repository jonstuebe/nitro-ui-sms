# nitro-ui-sms

`package/` is the published npm package; `example/` is a NitroUI app that uses it.

## Layout

- `package/src/SMS.nitro.ts`: the Nitro spec. `package/src/index.ts`: the public API (plain Promises, `SMSError`).
- `package/ios/HybridSMS.swift`: Swift. `package/android/src/main/java/com/margelo/nitro/nitroui/sms/`: Kotlin (`HybridSMS.kt`, `SMSFileProvider.kt`).
- `package/nitrogen/generated/`: generated bindings. Committed and shipped; never edit by hand.
- `package/nitro.json`: cxxNamespace `nitroui::sms`, Swift module `NitroSMS`, Kotlin package `com.margelo.nitro.nitroui.sms`.
- No extra Android dependencies: the Kotlin uses `nitro-ui-renderer`'s `AndroidHost` and AndroidX Core (`FileProvider`) and Lifecycle, which NitroUI already ships.
- The app must declare the `<queries>` entry, the FileProvider (authority `${applicationId}.sms.fileprovider`) and its paths file itself (see README "Native setup"); `example/android` has them. iOS needs no setup.

## Regenerate nitrogen

After changing the spec or `nitro.json`:

```sh
cd package
bun install
bun run specs        # nitrogen . --out nitrogen/generated
bun run typecheck
```

Commit the regenerated `nitrogen/generated/`. Renaming the module renames generated Swift types the implementation uses (for example `Promise___NitroSMS__SMSResponse`).

## Example app

The example depends on `"nitro-ui-sms": "file:../package"`. Bun copies a `file:` dependency, so reinstall after changing the package:

```sh
cd example
rm -rf node_modules/nitro-ui-sms && bun install   # runs nitro-ui prepare
bun run typecheck
bun run nitro-ui ios --build-only
bun run nitro-ui android --build-only
```

`example/Modules/DemoFiles` is an example-only app module that writes a PNG to the cache directory, so the demo can attach it. It is not part of the package.

The iOS simulator has no Messages app: `isAvailableAsync()` is false there and sending fails with `UNAVAILABLE`. Test the composer on a device.

Native builds are large (about 13 GB). Remove `example/.nitro/build`, `example/.nitro/android`, `example/android/app/build`, `example/android/build`, `example/android/.gradle` and `example/ios/build` when done (the CLI builds iOS into `example/.nitro/build`, not DerivedData).

## Checks before a release

- `bun run typecheck` in `package/` and `example/`.
- Both native builds pass.
- `npm pack --dry-run` in `package/` lists the spec, `src/index.ts`, `ios/`, `android/`, `nitrogen/generated/`, `nitro.json`, `Package.swift`, `README.md` and `LICENSE`, and nothing else.
- `package/README.md` is a copy of the root `README.md`.
