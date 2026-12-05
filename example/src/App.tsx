// One screen that calls every function in nitro-ui-sms and shows the
// results: availability, one and several recipients, an image attachment
// written to the cache directory, cancelling, and the typed failures (a
// missing attachment, a second composer while one is open).
import { useEffect, useMemo, useRef, useState } from 'react'
import { DemoFiles } from 'app-demofiles'
import { isAvailableAsync, sendSMSAsync, SMSError, type SMSOptions } from 'nitro-ui-sms'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, useColorScheme, useSafeAreaInsets, View } from 'nitro-ui-renderer'

const files = new DemoFiles()

// Made-up numbers: the composer only fills them in, and nothing is sent
// until the person taps send.
const one = '5550100'
const several = ['5550100', '5550101', '5550102']

// A small blue square, so there's a file:// image to attach.
const image =
  'iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAAH0lEQVR42mPgavlPFcQwatCoQaMGjRo0atCoQQNvEAApmX1uBygd8wAAAABJRU5ErkJggg=='

const describeError = (error: unknown): string =>
  error instanceof SMSError
    ? `${error.code}: ${error.message}${error.uri ? ` (${error.uri})` : ''}`
    : `Unexpected: ${String(error)}`

// UI pieces

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const onPressRef = useRef(onPress)
  onPressRef.current = disabled ? () => {} : onPress
  const gestures = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => onPressRef.current()
    return [gesture]
  }, [])
  return (
    <View
      layout={{ paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' }}
      style={{ cornerRadius: 12, background: 'rgba(120, 120, 128, 0.16)', opacity: disabled ? 0.5 : 1 }}
      gestureRecognizers={gestures}
    >
      <Text fontSize={16} color="#0a84ff">
        {label}
      </Text>
    </View>
  )
}

function Line({ text, dim = false }: { text: string; dim?: boolean }) {
  const colorScheme = useColorScheme()
  return (
    <Text fontSize={15} color={dim ? 0x8e8e93ff : colorScheme === 'dark' ? 'white' : 'black'}>
      {text}
    </Text>
  )
}

function SMSDemo() {
  const insets = useSafeAreaInsets()
  const [available, setAvailable] = useState('Checking availability…')
  const [lines, setLines] = useState<string[]>([])
  const [open, setOpen] = useState(0)

  // The newest lines first, so both outcomes of "Compose twice" stay on screen.
  const log = (line: string) => setLines((current) => [line, ...current].slice(0, 8))

  const check = () => {
    isAvailableAsync().then(
      (yes) => setAvailable(yes ? 'isAvailableAsync: this device can send texts.' : "isAvailableAsync: this device can't send texts."),
      (error) => setAvailable(`isAvailableAsync failed: ${describeError(error)}`)
    )
  }
  useEffect(check, [])

  const send = (label: string, addresses: string | string[], message: string, options?: SMSOptions) => {
    setOpen((count) => count + 1)
    sendSMSAsync(addresses, message, options)
      .then(
        ({ result }) => log(`${label}: ${result}.`),
        (error) => log(`${label} failed. ${describeError(error)}`)
      )
      .finally(() => setOpen((count) => count - 1))
  }

  const withImage = () => {
    let uri: string
    try {
      uri = files.writeCacheFile('SMS/nitro-ui-sms.png', image)
    } catch (error) {
      log(`With an image: couldn't write the file: ${String(error)}`)
      return
    }
    send('With an image', one, 'A blue square, attached.', {
      attachments: { uri, mimeType: 'image/png', filename: 'nitro-ui-sms.png' }
    })
  }

  const withImages = () => {
    let uris: string[]
    try {
      uris = ['SMS/nitro-ui-sms-1.png', 'SMS/nitro-ui-sms-2.png'].map((path) => files.writeCacheFile(path, image))
    } catch (error) {
      log(`With two images: couldn't write the files: ${String(error)}`)
      return
    }
    // The second has no mimeType or filename, so both are worked out from the file.
    send('With two images', several, 'Two blue squares, attached.', {
      attachments: [{ uri: uris[0]!, mimeType: 'image/png', filename: 'first.png' }, { uri: uris[1]! }]
    })
  }

  const busy = open > 0

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20, paddingHorizontal: 20, gap: 10 }}>
        <Text fontSize={28} color={0x0a84ffff}>
          nitro-ui-sms
        </Text>
        <Line
          dim
          text="MFMessageComposeViewController on iOS (not on the simulator, which can't send texts), the messaging app on Android, which doesn't say whether it sent. Outcomes appear below, newest first."
        />
        <Line text={available} />
        {(lines.length === 0 ? ['Nothing sent yet.'] : lines).map((line, index) => (
          <Line key={`${index}-${line}`} text={line} dim={index > 0} />
        ))}
        {busy ? <Line dim text="Composer open…" /> : null}

        <Button label="Check availability" onPress={check} />
        <Button label="Text one recipient" disabled={busy} onPress={() => send('One recipient', one, 'Hello from nitro-ui-sms.')} />
        <Button
          label="Text three recipients"
          disabled={busy}
          onPress={() => send('Three recipients', several, 'Hello to all three of you.')}
        />
        <Button label="Text with an image" disabled={busy} onPress={withImage} />
        <Button label="Text with two images" disabled={busy} onPress={withImages} />
        <Button
          label="Text nobody (empty recipients)"
          disabled={busy}
          onPress={() => send('No recipients', [], 'Pick someone in the composer.')}
        />
        <Button
          label="Open, then cancel"
          disabled={busy}
          onPress={() => send('Cancel it', one, 'Tap Cancel (iOS) or back (Android) instead of sending.')}
        />
        <Button
          label="Attach a missing file (fails)"
          disabled={busy}
          onPress={() =>
            send('Missing file', one, 'This never opens.', {
              attachments: [{ uri: `${files.cacheDirectory()}SMS/missing.png` }]
            })
          }
        />
        <Button
          label="Attach a web URL (fails)"
          disabled={busy}
          onPress={() =>
            send('Web URL', one, 'This never opens.', {
              attachments: { uri: 'https://example.com/image.png', mimeType: 'image/png' }
            })
          }
        />
        <Button
          label="Compose twice (second fails)"
          disabled={busy}
          onPress={() => {
            send('First composer', one, 'The first of two.')
            send('Second composer', one, 'The second of two.')
          }}
        />
      </ScrollViewContent>
    </ScrollView>
  )
}

export function App() {
  return <SMSDemo />
}
