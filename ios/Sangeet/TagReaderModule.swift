import AVFoundation
import CryptoKit
import Foundation
import ImageIO
import MachO
import UniformTypeIdentifiers
import React

/// Native tag reader and spike helpers (AD-8). The TagReader port in
/// `src/domain/ports` is implemented over this module by `src/adapters/tags`.
@objc(TagReader)
final class TagReaderModule: NSObject {
  private static let audioExtensions: Set<String> = ["mp3", "m4a", "flac"]
  private static let thumbnailPixels = 256

  @objc static func requiresMainQueueSetup() -> Bool { false }

  private var documentsURL: URL {
    FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
  }

  private var artCacheURL: URL {
    let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    return base.appendingPathComponent("art", isDirectory: true)
  }

  @objc(getDocumentsPath:rejecter:)
  func getDocumentsPath(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(documentsURL.path)
  }

  /// Spike helper: recursive walk of Documents, relative NFC paths. Skips
  /// dotfiles and symlinks, stops at `maxDepth` (AD-7 rules 3 and 4; the real
  /// scan belongs to epic 2).
  @objc(listAudioFiles:resolver:rejecter:)
  func listAudioFiles(
    _ maxDepth: NSNumber,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      let root = self.documentsURL
      let keys: [URLResourceKey] = [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey, .contentModificationDateKey]
      guard let walker = FileManager.default.enumerator(
        at: root, includingPropertiesForKeys: keys, options: [.skipsHiddenFiles]
      ) else {
        resolve([])
        return
      }
      var result: [[String: Any]] = []
      for case let url as URL in walker {
        // Relative path comes from the unresolved enumerator URL, so a symlinked
        // Documents location (/var vs /private/var) cannot break the prefix.
        guard url.path.hasPrefix(root.path + "/") else { continue }
        let relative = String(url.path.dropFirst(root.path.count + 1))
        if relative.split(separator: "/").count > maxDepth.intValue {
          walker.skipDescendants()
          continue
        }
        guard let values = try? url.resourceValues(forKeys: Set(keys)) else { continue }
        if values.isSymbolicLink == true {
          walker.skipDescendants()
          continue
        }
        guard values.isRegularFile == true,
          Self.audioExtensions.contains(url.pathExtension.lowercased())
        else { continue }
        result.append([
          "path": relative.precomposedStringWithCanonicalMapping,
          "size": values.fileSize ?? 0,
          "mtimeMs": Int((values.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000),
        ])
      }
      resolve(result)
    }
  }

  /// Resolves a relative folder or file path inside Documents, or nil when it
  /// would escape it. An empty path is the Documents folder itself.
  private func documentsURL(relativePath: String) -> URL? {
    let components = relativePath.split(separator: "/", omittingEmptySubsequences: false)
    guard !relativePath.hasPrefix("/"), !components.contains("..") else { return nil }
    return relativePath.isEmpty ? documentsURL : documentsURL.appendingPathComponent(relativePath)
  }

  /// One folder level of Documents for the scan service (E02-REQ-05, 06, 15).
  /// Hidden names are included so the scan can apply its own rule. Symbolic
  /// links report the kind and identity (device:inode) of their target, so a
  /// link back to a parent folder is seen as the same folder. A file that lives
  /// in iCloud and is not on the device is flagged `notDownloaded` (INV-4).
  @objc(listDirectory:resolver:rejecter:)
  func listDirectory(
    _ relativePath: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      guard let folder = self.documentsURL(relativePath: relativePath) else {
        reject("UnplayableFile", "Path is outside Documents: \(relativePath)", nil)
        return
      }
      var folderStat = stat()
      guard let names = try? FileManager.default.contentsOfDirectory(atPath: folder.path),
        stat(folder.path, &folderStat) == 0
      else {
        reject("ListFailed", "Folder could not be listed: \(relativePath)", nil)
        return
      }
      var entries: [[String: Any]] = []
      for rawName in names {
        // iCloud leaves ".Song.mp3.icloud" where the file is not downloaded;
        // report it under its real name as not downloaded (INV-4, E02-REQ-15).
        var name = rawName
        var placeholder = false
        if rawName.hasPrefix("."), rawName.hasSuffix(".icloud"), rawName.count > 8 {
          name = String(rawName.dropFirst().dropLast(7))
          placeholder = true
        }
        let url = folder.appendingPathComponent(rawName)
        var info = stat()
        if stat(url.path, &info) != 0 {
          let statError = errno
          // A broken link or a file removed just now is fine to skip. Any other
          // failure means the folder is not reliably readable: reject it so the
          // scan keeps its songs instead of treating them as deleted (INV-5).
          var linkInfo = stat()
          if lstat(url.path, &linkInfo) == 0, (linkInfo.st_mode & S_IFMT) == S_IFLNK { continue }
          if statError == ENOENT { continue }
          reject("ListFailed", "Folder could not be read: \(relativePath)", nil)
          return
        }
        let kind: String
        switch info.st_mode & S_IFMT {
        case S_IFDIR: kind = "dir"
        case S_IFREG: kind = "file"
        default: kind = "other"
        }
        var notDownloaded = placeholder
        if !placeholder, kind == "file", Self.audioExtensions.contains(url.pathExtension.lowercased()),
          let values = try? url.resourceValues(forKeys: [.isUbiquitousItemKey, .ubiquitousItemDownloadingStatusKey]),
          values.isUbiquitousItem == true,
          values.ubiquitousItemDownloadingStatus == URLUbiquitousItemDownloadingStatus.notDownloaded
        {
          // Only "not downloaded" is unavailable; "downloaded" and "current" are local.
          notDownloaded = true
        }
        entries.append([
          "name": name.precomposedStringWithCanonicalMapping,
          "kind": kind,
          "sizeBytes": Int(info.st_size),
          "mtimeMs": Int(info.st_mtimespec.tv_sec) * 1000 + Int(info.st_mtimespec.tv_nsec) / 1_000_000,
          "id": "\(info.st_dev):\(info.st_ino)",
          "notDownloaded": notDownloaded,
        ])
      }
      resolve(["id": "\(folderStat.st_dev):\(folderStat.st_ino)", "entries": entries])
    }
  }

  /// Size and modified date of one file, or null when it is gone (E02-REQ-07).
  @objc(statFile:resolver:rejecter:)
  func statFile(
    _ relativePath: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      guard let url = self.documentsURL(relativePath: relativePath), !relativePath.isEmpty else {
        reject("UnplayableFile", "Path is outside Documents: \(relativePath)", nil)
        return
      }
      var info = stat()
      guard stat(url.path, &info) == 0 else {
        resolve(NSNull())
        return
      }
      resolve([
        "sizeBytes": Int(info.st_size),
        "mtimeMs": Int(info.st_mtimespec.tv_sec) * 1000 + Int(info.st_mtimespec.tv_nsec) / 1_000_000,
      ])
    }
  }

  @objc(readTags:resolver:rejecter:)
  func readTags(
    _ relativePath: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      let components = relativePath.split(separator: "/", omittingEmptySubsequences: false)
      let url = self.documentsURL.appendingPathComponent(relativePath).standardizedFileURL
      guard !relativePath.isEmpty, !relativePath.hasPrefix("/"), !components.contains(".."),
        url.path.hasPrefix(self.documentsURL.standardizedFileURL.path + "/")
      else {
        reject("UnplayableFile", "Path is outside Documents: \(relativePath)", nil)
        return
      }
      guard FileManager.default.fileExists(atPath: url.path) else {
        reject("FileMissing", "File is missing: \(relativePath)", nil)
        return
      }
      var tags: [String: Any]
      do {
        tags = try TagLibWrapper.readTags(atPath: url.path)
      } catch {
        reject("UnplayableFile", error.localizedDescription, error)
        return
      }
      // Real audio duration from AVFoundation, to catch tag/audio mismatch.
      let seconds = CMTimeGetSeconds(AVURLAsset(url: url).duration)
      if seconds.isFinite, seconds > 0 {
        tags["durationMs"] = Int((seconds * 1000).rounded())
      } else {
        tags["durationMs"] = tags["tagDurationMs"] ?? 0
      }
      if let art = tags.removeValue(forKey: "art") as? Data {
        tags["artPath"] = self.cacheThumbnail(from: art)
      }
      resolve(tags)
    }
  }

  /// Decodes at thumbnail size only (never the full image) and stores a JPEG
  /// named by the hash of the source bytes (AD-8). Corrupt art yields nil.
  private func cacheThumbnail(from data: Data) -> String? {
    let name = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() + ".jpg"
    let target = artCacheURL.appendingPathComponent(name)
    if FileManager.default.fileExists(atPath: target.path) { return target.path }
    guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: Self.thumbnailPixels,
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
    try? FileManager.default.createDirectory(at: artCacheURL, withIntermediateDirectories: true)
    // Write to a temp file, then move into place, so a crash or failure never
    // leaves a half-written cache entry under the final name.
    let temp = artCacheURL.appendingPathComponent(UUID().uuidString + ".tmp")
    guard let destination = CGImageDestinationCreateWithURL(temp as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
    else { return nil }
    CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: 0.8] as CFDictionary)
    guard CGImageDestinationFinalize(destination) else {
      try? FileManager.default.removeItem(at: temp)
      return nil
    }
    do {
      if FileManager.default.fileExists(atPath: target.path) {
        try? FileManager.default.removeItem(at: temp)
      } else {
        try FileManager.default.moveItem(at: temp, to: target)
      }
      return target.path
    } catch {
      try? FileManager.default.removeItem(at: temp)
      return nil
    }
  }

  /// Spike-only: deletes the thumbnail cache so the next scan is a cold art run (E01-REQ-14).
  @objc(clearArtCache:rejecter:)
  func clearArtCache(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    do {
      if FileManager.default.fileExists(atPath: artCacheURL.path) {
        try FileManager.default.removeItem(at: artCacheURL)
      }
      resolve(nil)
    } catch {
      reject("CacheClearFailed", error.localizedDescription, error)
    }
  }

  /// Physical memory footprint of this process, for the S0.4 memory capture.
  @objc(memoryFootprintBytes:rejecter:)
  func memoryFootprintBytes(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    var info = task_vm_info_data_t()
    var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
    let status = withUnsafeMutablePointer(to: &info) {
      $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
        task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
      }
    }
    if status == KERN_SUCCESS {
      resolve(Int(info.phys_footprint))
    } else {
      reject("MemoryUnavailable", "task_info failed", nil)
    }
  }
}
