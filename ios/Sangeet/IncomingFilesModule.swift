import Foundation
import React

/// Files received by Open in or AirDrop (E02-REQ-29, 42, 43). The scene delegate
/// hands every URL to `IncomingFilesStore`; JavaScript gets them as an event, or
/// by `takePending` after a cold start. The original `URL` objects are kept so
/// security-scoped access works on them.
final class IncomingFilesStore {
  static let shared = IncomingFilesStore()
  static let didReceive = Notification.Name("SangeetIncomingFiles")

  private let lock = NSLock()
  private var urls: [String: URL] = [:]
  private var scoped: Set<String> = []
  private var pending: [String] = []

  func add(_ incoming: [URL]) {
    let files = incoming.filter { $0.isFileURL }
    guard !files.isEmpty else { return }
    lock.lock()
    for url in files {
      let id = UUID().uuidString
      urls[id] = url
      pending.append(id)
    }
    lock.unlock()
    NotificationCenter.default.post(name: Self.didReceive, object: nil)
  }

  /// Returns and forgets the files not yet delivered to JavaScript.
  func drainPending() -> [[String: Any]] {
    lock.lock()
    defer { lock.unlock() }
    let ids = pending
    pending = []
    return ids.compactMap { id in
      guard let url = urls[id] else { return nil }
      let size = (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0
      return [
        "id": id,
        "name": url.lastPathComponent.precomposedStringWithCanonicalMapping,
        "sizeBytes": size,
      ]
    }
  }

  func url(for id: String) -> URL? {
    lock.lock()
    defer { lock.unlock() }
    return urls[id]
  }

  /// False when access was refused and the file is not readable anyway. A URL
  /// that needs no scope (inside the app container) still works (E02-REQ-43).
  func startAccess(_ id: String) -> Bool {
    lock.lock()
    defer { lock.unlock() }
    guard let url = urls[id] else { return false }
    if url.startAccessingSecurityScopedResource() {
      scoped.insert(id)
      return true
    }
    return FileManager.default.isReadableFile(atPath: url.path)
  }

  func stopAccess(_ id: String) {
    lock.lock()
    defer { lock.unlock() }
    if scoped.remove(id) != nil, let url = urls[id] {
      url.stopAccessingSecurityScopedResource()
    }
  }

  /// True only for `Documents/Inbox/<file>`, where iOS puts received copies. A
  /// user's own `Documents/Music/Inbox/x.mp3` opened in place is never matched.
  static func isInboxCopy(_ url: URL) -> Bool {
    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let inbox = documents.appendingPathComponent("Inbox", isDirectory: true).resolvingSymlinksInPath().path
    return url.deletingLastPathComponent().resolvingSymlinksInPath().path == inbox
  }

  /// Forgets a file. A copy iOS made in Documents/Inbox is deleted, so it
  /// cannot show up as a library song after Cancel or after the import.
  func release(_ id: String) {
    stopAccess(id)
    lock.lock()
    let url = urls.removeValue(forKey: id)
    pending.removeAll { $0 == id }
    lock.unlock()
    if let url = url, Self.isInboxCopy(url) {
      try? FileManager.default.removeItem(at: url)
    }
  }
}

@objc(IncomingFiles)
final class IncomingFilesModule: RCTEventEmitter {
  private static let chunkBytes = 1 << 20
  private var listening = false

  override static func requiresMainQueueSetup() -> Bool { false }
  override func supportedEvents() -> [String]! { ["incomingFiles"] }

  override func startObserving() {
    listening = true
    NotificationCenter.default.addObserver(
      self, selector: #selector(deliver), name: IncomingFilesStore.didReceive, object: nil)
  }

  override func stopObserving() {
    listening = false
    NotificationCenter.default.removeObserver(self)
  }

  @objc private func deliver() {
    guard listening else { return }
    let files = IncomingFilesStore.shared.drainPending()
    if !files.isEmpty { sendEvent(withName: "incomingFiles", body: files) }
  }

  private var documentsURL: URL {
    FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
  }

  /// Resolves a relative Documents path, or nil when it would escape it.
  private func target(_ relativePath: String) -> URL? {
    let parts = relativePath.split(separator: "/", omittingEmptySubsequences: false)
    guard !relativePath.isEmpty, !relativePath.hasPrefix("/"), !parts.contains(".."), !parts.contains(".")
    else { return nil }
    return documentsURL.appendingPathComponent(relativePath)
  }

  @objc(takePending:rejecter:)
  func takePending(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(IncomingFilesStore.shared.drainPending())
  }

  @objc(startAccess:resolver:rejecter:)
  func startAccess(_ id: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    if IncomingFilesStore.shared.startAccess(id) {
      resolve(nil)
    } else {
      reject("AccessDenied", "Access to the file was refused", nil)
    }
  }

  @objc(stopAccess:resolver:rejecter:)
  func stopAccess(_ id: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    IncomingFilesStore.shared.stopAccess(id)
    resolve(nil)
  }

  @objc(release:resolver:rejecter:)
  func release(_ ids: [String], resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    ids.forEach { IncomingFilesStore.shared.release($0) }
    resolve(nil)
  }

  /// Copies the received file to a temp path in Documents in 1 MB chunks. On any
  /// failure the partial file is deleted; a full disk rejects with `StorageFull`.
  @objc(copyIn:tempPath:resolver:rejecter:)
  func copyIn(
    _ id: String, tempPath: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      guard let source = IncomingFilesStore.shared.url(for: id), let destination = self.target(tempPath) else {
        reject("ImportFailed", "Unknown file or path", nil)
        return
      }
      let manager = FileManager.default
      var created = false
      do {
        try? manager.removeItem(at: destination)
        guard manager.createFile(atPath: destination.path, contents: nil) else {
          throw CocoaError(.fileWriteUnknown)
        }
        created = true
        let input = try FileHandle(forReadingFrom: source)
        let output: FileHandle
        do {
          output = try FileHandle(forWritingTo: destination)
        } catch {
          try? input.close()
          throw error
        }
        do {
          while true {
            let more: Bool = try autoreleasepool {
              guard let chunk = try input.read(upToCount: Self.chunkBytes), !chunk.isEmpty else { return false }
              try output.write(contentsOf: chunk)
              return true
            }
            if !more { break }
          }
        } catch {
          try? input.close()
          try? output.close()
          throw error
        }
        // Close first, then resolve: a close error (flush failure) is a copy failure.
        try input.close()
        try output.close()
        resolve(nil)
      } catch {
        if created { try? manager.removeItem(at: destination) }
        let ns = error as NSError
        let full = ns.code == NSFileWriteOutOfSpaceError || ns.code == Int(ENOSPC)
          || (ns.userInfo[NSUnderlyingErrorKey] as? NSError)?.code == Int(ENOSPC)
        reject(full ? "StorageFull" : "ImportFailed", error.localizedDescription, error)
      }
    }
  }

  /// Moves the temp copy to its final name. Without `replace` an existing file is
  /// never touched (E02-REQ-36); with it the old file is swapped atomically.
  @objc(moveInto:destPath:replace:resolver:rejecter:)
  func moveInto(
    _ tempPath: String, destPath: String, replace: Bool,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      guard let temp = self.target(tempPath), let destination = self.target(destPath) else {
        reject("ImportFailed", "Path is outside Documents", nil)
        return
      }
      let manager = FileManager.default
      do {
        if manager.fileExists(atPath: destination.path) {
          guard replace else {
            reject("Exists", "File exists: \(destPath)", nil)
            return
          }
          _ = try manager.replaceItemAt(destination, withItemAt: temp)
        } else {
          try manager.moveItem(at: temp, to: destination)
        }
        resolve(nil)
      } catch {
        reject("ImportFailed", error.localizedDescription, error)
      }
    }
  }

  /// Deletes a file the import created (a partial temp copy).
  @objc(removeFile:resolver:rejecter:)
  func removeFile(_ relativePath: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    if let url = target(relativePath) { try? FileManager.default.removeItem(at: url) }
    resolve(nil)
  }
}
