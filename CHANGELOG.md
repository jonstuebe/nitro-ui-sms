# Changelog

## 0.1.0 — initial release

- `sendSMSAsync(addresses, message, options?)`: opens the system SMS composer with one or more recipients, a body and `file://` attachments, and resolves with how it closed.
- `isAvailableAsync()`: whether the device can send texts (false on the iOS simulator).
- iOS 16+: `MFMessageComposeViewController`. Reports `sent` or `cancelled`.
- Android 8.0 / API 26+: the messaging app via `ACTION_SENDTO` (`smsto:`), or `ACTION_SEND` / `ACTION_SEND_MULTIPLE` to the default SMS app for attachments, shared through `SMSFileProvider`. Reports `unknown`.
- Typed failures: every rejection is an `SMSError` with a `code` (`UNAVAILABLE`, `INVALID_ATTACHMENT`, `ALREADY_COMPOSING`, `FAILED`).
