# nitro-ui-sms

Send text messages from NitroUI apps on iOS and Android: the system SMS composer with recipients, a body and attachments.

Modelled on [`expo-sms`](https://docs.expo.dev/versions/latest/sdk/sms/), with a plain Promise API. The person always sees the composer and taps send themselves; nothing is sent silently.

## Platforms

| Platform | Minimum | Built on |
| --- | --- | --- |
| iOS | 16.0 | `MFMessageComposeViewController` (MessageUI) |
| Android | 8.0 (API 26) | The messaging app, opened with `ACTION_SENDTO` (`smsto:`), or `ACTION_SEND` / `ACTION_SEND_MULTIPLE` to the default SMS app for attachments |

Requires NitroUI 0.3 (`nitro-ui-renderer` >= 0.3.0) and `nitro-core` 1.0 alpha.

**The iOS simulator can't send texts.** It has no Messages app, so `isAvailableAsync()` returns `false` there and `sendSMSAsync` rejects with `UNAVAILABLE`. Test on a device.

## Install

```sh
bun add nitro-ui-sms
# or
npm install nitro-ui-sms
```

Then add the native setup below, link the native module and rebuild the app:

```sh
bun run nitro-ui prepare
bun run nitro-ui ios      # or: bun run nitro-ui android
```

`nitro-ui prepare` links every dependency whose `nitro.json` is a bare Nitro module, so nothing else needs registering.

## Native setup

### iOS

None. The composer needs no Info.plist key, entitlement or `LSApplicationQueriesSchemes` entry, and MessageUI links automatically.

### Android

Two entries in `android/app/src/main/AndroidManifest.xml`, and one resource file. The module's Kotlin compiles into the app's runtime library, so its manifest entries aren't merged for you. No permission is needed: the messaging app sends the text, not yours.

1. A `<queries>` entry, inside `<manifest>`, so the module can see messaging apps on Android 11+ (package visibility). Without it, `isAvailableAsync` returns `false` and `sendSMSAsync` rejects with `UNAVAILABLE` on most devices:

   ```xml
   <queries>
     <intent>
       <action android:name="android.intent.action.SENDTO" />
       <data android:scheme="smsto" />
     </intent>
   </queries>
   ```

   If your manifest already has a `<queries>` element, add the `<intent>` to it.

2. The FileProvider that hands attachments to the messaging app, inside `<application>`. The authority must be exactly `${applicationId}.sms.fileprovider`. Only needed if you send attachments:

   ```xml
   <provider
     android:name="com.margelo.nitro.nitroui.sms.SMSFileProvider"
     android:authorities="${applicationId}.sms.fileprovider"
     android:exported="false"
     android:grantUriPermissions="true">
     <meta-data
       android:name="android.support.FILE_PROVIDER_PATHS"
       android:resource="@xml/sms_file_paths" />
   </provider>
   ```

3. The paths that provider serves, in `android/app/src/main/res/xml/sms_file_paths.xml`. The module copies each attachment to `cache/SMS/` before sharing it, so that folder is all it needs:

   ```xml
   <?xml version="1.0" encoding="utf-8"?>
   <paths>
     <cache-path name="sms" path="SMS/" />
   </paths>
   ```

Without the provider, sending an attachment rejects with `INVALID_ATTACHMENT` and a message naming the missing authority.

## Usage

```ts
import { isAvailableAsync, sendSMSAsync, SMSError } from 'nitro-ui-sms'

if (await isAvailableAsync()) {
  try {
    const { result } = await sendSMSAsync(['5550100', '5550101'], 'See you at 8?', {
      attachments: { uri: 'file:///…/Caches/map.png', mimeType: 'image/png', filename: 'map.png' }
    })
    // iOS: 'sent' or 'cancelled'. Android: always 'unknown'.
    console.log(result)
  } catch (error) {
    if (error instanceof SMSError && error.code === 'INVALID_ATTACHMENT') {
      console.warn(`Couldn't attach ${error.uri}: ${error.message}`)
    } else {
      throw error
    }
  }
} else {
  // The iOS simulator, an iPad without Messages, or no messaging app on Android.
}
```

## API

### `isAvailableAsync(): Promise<boolean>`

Whether the device can send texts.

- iOS: `MFMessageComposeViewController.canSendText()`. Always `false` on the simulator, and on iPads and iPods without Messages set up.
- Android: whether any app handles `smsto:` links. Needs the `<queries>` entry above on Android 11+.

Never rejects.

### `sendSMSAsync(addresses, message, options?): Promise<SMSResponse>`

Opens the composer with the recipients and the body filled in, over the frontmost screen, and resolves once it closes. The person can edit everything before sending.

| Parameter | Type | |
| --- | --- | --- |
| `addresses` | `string \| readonly string[]` | Phone numbers or (iOS) Apple IDs. An empty array opens the composer with no recipients. |
| `message` | `string` | The body. |
| `options.attachments` | `SMSAttachment \| SMSAttachment[]` | Files to attach, which makes the message an MMS. |

Resolves with `{ result }`. Rejects with an `SMSError`. One composer opens at a time: a second call while one is open rejects with `ALREADY_COMPOSING`.

### Types

```ts
interface SMSAttachment {
  /** A file:// URI. */
  uri: string
  /** Its MIME type ('image/png'). Defaults to the one its extension implies. */
  mimeType?: string
  /** The name the recipient sees. Defaults to the file's own name. */
  filename?: string
}

interface SMSOptions {
  attachments?: SMSAttachment | SMSAttachment[]
}

type SMSResult = 'sent' | 'cancelled' | 'unknown'

interface SMSResponse {
  result: SMSResult
}
```

### `SMSError`

Every rejection from `sendSMSAsync` is an `SMSError` (a subclass of `Error`) with:

- `code: SMSErrorCode`
- `message`: the native reason, for a person to read
- `uri?: string`: the attachment, with `INVALID_ATTACHMENT`

| `code` | When |
| --- | --- |
| `UNAVAILABLE` | The device can't send texts (the iOS simulator, a device without Messages, no messaging app on Android), can't send attachments (iOS: `canSendAttachments()` is false), or (Android) there's no default SMS app to send attachments with. |
| `INVALID_ATTACHMENT` | An attachment isn't a `file://` URI, isn't there or can't be read, its type can't be told from `mimeType` or its extension, Messages refuses it (iOS), or the FileProvider isn't declared (Android). |
| `ALREADY_COMPOSING` | A composer is already open. |
| `FAILED` | Anything else: iOS reported the send failed, or there's no screen to show the composer over. |

Attachments are checked before availability, so a bad attachment is reported as `INVALID_ATTACHMENT` even on a device that can't send texts.

## Platform differences and known limitations

- **Android doesn't report the outcome.** Messaging apps don't return a result, so `result` is always `'unknown'` on Android. The promise resolves when your Activity resumes after the messaging app covered it, which is also what happens if the person switches back to your app without sending. iOS reports `'sent'` or `'cancelled'`.
- **The iOS simulator can't send texts.** Use a device to test the composer.
- **Android attachments are copied.** Each attachment is copied to `cache/SMS/<filename>` (overwriting a file of that name) and shared through `SMSFileProvider` as a `content://` URI with a read grant. Attachments go to the default SMS app (`Telephony.Sms.getDefaultSmsPackage`), not a share sheet. With several attachments of different MIME types the intent's type is `*/*`, which some messaging apps handle poorly.
- **Android recipients and body are hints.** Recipients go in the `smsto:` URI (or the `address` extra with attachments) and the body in `sms_body`. Most messaging apps honour them; a few ignore the body when attachments are present. The `exit_on_sent` extra, which asks the app to return after sending, is only honoured by some.
- **iOS attachment types.** The composer takes a UTI, which is derived from `mimeType` or the file extension. A carrier without MMS, or a type Messages doesn't accept, rejects with `INVALID_ATTACHMENT`.
- **The composer is presented over the frontmost view controller** of the foreground window scene on iOS, and over the NitroUI Activity on Android. Calls must come from the JS thread NitroUI runs on (the main thread), as they do from components.
- Recipients aren't validated; the messaging app decides what it accepts.

## Expo equivalent

This is the NitroUI counterpart of [`expo-sms`](https://docs.expo.dev/versions/latest/sdk/sms/). `isAvailableAsync` and `sendSMSAsync(addresses, message, { attachments })` keep Expo's names, arguments and `{ result }` response. Differences: attachment `mimeType` and `filename` are optional; failures reject with a typed `SMSError` instead of a generic error; a second composer while one is open rejects with `ALREADY_COMPOSING`; and Android needs the manifest entries above instead of a config plugin.

## License

MIT © 2026 Jon Stuebe
