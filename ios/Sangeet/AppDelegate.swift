import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    Self.writeDocumentsReadmeIfNeeded()
    Self.sweepImportTempFiles()
    return true
  }

  /// Removes `.sangeet-import-*.part` files a crash or kill left in Documents,
  /// before the first scan (E02-REQ-41). Only that exact prefix and suffix.
  private static func sweepImportTempFiles() {
    guard let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first,
      let names = try? FileManager.default.contentsOfDirectory(atPath: documents.path)
    else { return }
    for name in names where name.hasPrefix(".sangeet-import-") && name.hasSuffix(".part") {
      try? FileManager.default.removeItem(at: documents.appendingPathComponent(name))
    }
  }

  /// S0.2: an empty Documents folder may not show up in Files. Write a small
  /// readme on first launch so it does. [Verify on device]
  private static func writeDocumentsReadmeIfNeeded() {
    guard let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
    let readme = documents.appendingPathComponent("Sangeet - put your music here.txt")
    guard !FileManager.default.fileExists(atPath: readme.path) else { return }
    let text = "Copy your MP3, M4A and FLAC files into this folder (subfolders are fine).\nSangeet finds them the next time it scans.\n"
    try? text.write(to: readme, atomically: true, encoding: .utf8)
  }
}
