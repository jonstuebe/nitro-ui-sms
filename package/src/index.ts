// The system SMS composer for NitroUI apps: `MFMessageComposeViewController`
// on iOS, the default messaging app opened with an intent on Android.
// Modelled on expo-sms, with a plain Promise API.
import { SMS as NativeSMS, type SMSResponse as NativeResponse } from './SMS.nitro'

// Types

/** A file to attach, as expo-sms's `SMSAttachment`. */
export interface SMSAttachment {
  /** A `file://` URI. */
  uri: string
  /** Its MIME type (`image/png`). Defaults to the one its extension implies. */
  mimeType?: string
  /** The name the recipient sees. Defaults to the file's own name. */
  filename?: string
}

/** What to send besides the recipients and the body. */
export interface SMSOptions {
  /** One file or several. Sending attachments makes the message an MMS. */
  attachments?: SMSAttachment | SMSAttachment[]
}

/**
 * How the composer closed. Only iOS tells `sent` and `cancelled` apart.
 * Android's messaging apps don't report anything, so it's always `unknown`
 * there.
 */
export type SMSResult = 'sent' | 'cancelled' | 'unknown'

/** How `sendSMSAsync` ended, as expo-sms's `SMSResponse`. */
export interface SMSResponse {
  result: SMSResult
}

// Errors

/**
 * - `UNAVAILABLE`: the device can't send texts (the iOS simulator, an iPad
 *   or iPod without Messages, no messaging app on Android), or can't send
 *   attachments.
 * - `INVALID_ATTACHMENT`: an attachment isn't a readable `file://` URI, its
 *   type can't be told, or Messages won't take it. `uri` names it.
 * - `ALREADY_COMPOSING`: a composer is already open; one at a time.
 * - `FAILED`: anything else, such as iOS failing to send, or no screen to
 *   show the composer over.
 */
export type SMSErrorCode = 'UNAVAILABLE' | 'INVALID_ATTACHMENT' | 'ALREADY_COMPOSING' | 'FAILED'

/** Every failure from `sendSMSAsync`. `message` is the native reason. */
export class SMSError extends Error {
  readonly code: SMSErrorCode
  /** The attachment's URI, with `INVALID_ATTACHMENT`. */
  readonly uri: string | undefined

  constructor(code: SMSErrorCode, message: string, uri?: string) {
    super(message)
    this.name = 'SMSError'
    this.code = code
    this.uri = uri
  }
}

// Native

let native: NativeSMS | undefined
const getNative = (): NativeSMS => (native ??= new NativeSMS())

const codes = {
  unavailable: 'UNAVAILABLE',
  badAttachment: 'INVALID_ATTACHMENT',
  alreadyComposing: 'ALREADY_COMPOSING',
  failed: 'FAILED'
} as const satisfies Record<NonNullable<NativeResponse['error']>, SMSErrorCode>

/**
 * Nitro prefixes a thrown native message with the method on iOS, and on
 * Android it's the exception's whole description, class name and stack
 * trace included. Keep the reason.
 */
const nativeReason = (error: unknown): string =>
  ((error instanceof Error ? error.message : String(error)).split('\n')[0] ?? '')
    .replace(/^SMS\.\w+\(\.\.\.\):\s*/, '')
    .replace(/^[\w.$]+(Exception|Error):\s*/, '')

// API

/**
 * Whether the device can send texts.
 *
 * - iOS: `MFMessageComposeViewController.canSendText()`. Always false on the
 *   simulator, which has no Messages app; test on a device.
 * - Android: whether any app handles `smsto:` links. Needs the `<queries>`
 *   entry from the README on Android 11+, or it's always false.
 */
export async function isAvailableAsync(): Promise<boolean> {
  return getNative().isAvailable()
}

/**
 * Opens the composer with `addresses` and `message` filled in, over the
 * frontmost screen, and resolves once it closes. Nothing is sent until the
 * person taps send. Rejects with an `SMSError`.
 */
export async function sendSMSAsync(
  addresses: string | readonly string[],
  message: string,
  options: SMSOptions = {}
): Promise<SMSResponse> {
  const attachments = options.attachments === undefined
    ? []
    : Array.isArray(options.attachments) ? options.attachments : [options.attachments]
  let response: NativeResponse
  try {
    response = await getNative().sendSMS(
      typeof addresses === 'string' ? [addresses] : [...addresses],
      message,
      attachments.map(({ uri, mimeType, filename }) => ({ uri, mimeType, filename }))
    )
  } catch (error) {
    throw new SMSError('FAILED', nativeReason(error))
  }
  if (response.error !== undefined) {
    throw new SMSError(codes[response.error], response.message ?? "Couldn't send the message.", response.uri)
  }
  return { result: response.outcome ?? 'unknown' }
}
