import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DemoFiles'

/** Example-only helper: writes a file to attach to a text message. */
@iOS({ language: 'swift', implementation: { className: 'HybridDemoFiles' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridDemoFiles' } })
export declare class DemoFiles extends HybridObject {
  public constructor()
  /** The app's cache directory as a `file://` URI, ending in `/`. */
  cacheDirectory(): string
  /**
   * Decodes `base64` and writes it to `path` inside the cache directory,
   * creating its folders, and returns its `file://` URI.
   */
  writeCacheFile(path: string, base64: string): string
}
