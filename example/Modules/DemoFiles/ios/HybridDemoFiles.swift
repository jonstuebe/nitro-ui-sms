internal import Foundation
internal import NitroModules

final class HybridDemoFiles: HybridDemoFilesSpec {
  private var caches: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
  }

  func cacheDirectory() throws -> String {
    caches.absoluteString
  }

  func writeCacheFile(path: String, base64: String) throws -> String {
    guard let data = Data(base64Encoded: base64) else {
      throw RuntimeError("Not base64.")
    }
    let url = caches.appendingPathComponent(path)
    try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try data.write(to: url, options: .atomic)
    return url.absoluteString
  }
}
