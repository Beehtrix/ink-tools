import Foundation
import NoteEditorKit
import Testing

/// The one-time move of what a build under the first name kept (#461), on a temporary folder and
/// two throwaway defaults domains. Each domain is named by an absolute path in a temporary folder,
/// so its plist is written there, never in `~/Library/Preferences`, where a removed domain still
/// leaves its empty file (#644).
@Suite struct LegacyNamesTests {
    let support = FileManager.default.temporaryDirectory.appending(path: "legacy-names-\(UUID().uuidString)")
    let domains = FileManager.default.temporaryDirectory.appending(path: "legacy-names-defaults-\(UUID().uuidString)")
    var oldDomain: String { domains.appending(path: "old").path }
    var newDomain: String { domains.appending(path: "new").path }
    let defaults = UserDefaults.standard

    init() throws {
        try FileManager.default.createDirectory(at: support, withIntermediateDirectories: true)
        try FileManager.default.createDirectory(at: domains, withIntermediateDirectories: true)
    }

    func cleanUp() {
        try? FileManager.default.removeItem(at: support)
        defaults.removePersistentDomain(forName: oldDomain)
        defaults.removePersistentDomain(forName: newDomain)
        try? FileManager.default.removeItem(at: domains)
    }

    /// A test that names a defaults domain or suite by a plain name leaves a plist in
    /// `~/Library/Preferences` (#644): every one in the tests is an absolute path.
    @Test func noTestNamesADefaultsDomainOutsideATemporaryFolder() throws {
        let tests = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
        let files = try FileManager.default.contentsOfDirectory(at: tests, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "swift" }
        let named = /UserDefaults\(suiteName:|PersistentDomain\(.*forName: *"|Domain *= *"/
        for file in files {
            for (number, line) in try String(contentsOf: file, encoding: .utf8).split(separator: "\n").enumerated()
            where line.contains(named) && !line.contains("named = ") {
                Issue.record("\(file.lastPathComponent):\(number + 1) names a defaults domain by name: \(line)")
            }
        }
        #expect(oldDomain.hasPrefix("/") && newDomain.hasPrefix("/"))
    }

    func migrate(caches: URL? = nil, trash: @escaping LegacyNames.Trash = { _ in }) -> LegacyNames.Report {
        LegacyNames.migrate(
            support: support, caches: caches, defaults: defaults, newDomain: newDomain, oldDomain: oldDomain,
            trash: trash)
    }

    func write(_ text: String, at path: String) throws {
        let file = support.appending(path: path)
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data(text.utf8).write(to: file)
    }

    func read(_ path: String) -> String? {
        (try? Data(contentsOf: support.appending(path: path))).flatMap { String(bytes: $0, encoding: .utf8) }
    }

    @Test func aFirstLaunchFindsNothingToMove() {
        defer { cleanUp() }
        let report = migrate()
        #expect(
            report == LegacyNames.Report(named: .nothingToMove, identifier: .nothingToMove, defaults: .nothingToMove))
        #expect(!FileManager.default.fileExists(atPath: AppFolders.backups(in: support).path))
    }

    @Test func movesTheBackupsTheCopiesAndTheDefaults() throws {
        defer { cleanUp() }
        try write("backup", at: "Ink Notebook Editor/Backups/Note_a.note/1.note")
        try write("copy", at: "com.martonpaulo.inktools.notebookeditor/From Tablet/Note/a.note")
        defaults.setPersistentDomain(["NSWindow Frame open-from-tablet": "1 2 3 4"], forName: oldDomain)

        let report = migrate()

        #expect(report == LegacyNames.Report(named: .moved, identifier: .moved, defaults: .moved))
        #expect(read("Note Editor/Backups/Note_a.note/1.note") == "backup")
        #expect(read("com.martonpaulo.inktools.noteeditor/From Tablet/Note/a.note") == "copy")
        #expect(
            defaults.persistentDomain(forName: newDomain)?["NSWindow Frame open-from-tablet"] as? String == "1 2 3 4")
        #expect(migrate() == LegacyNames.Report(named: .nothingToMove, identifier: .nothingToMove, defaults: .keptBoth))
    }

    @Test func neverOverwritesWhatTheNewNameAlreadyHolds() throws {
        defer { cleanUp() }
        try write("old", at: "Ink Notebook Editor/Backups/x")
        try write("new", at: "Note Editor/Backups/x")
        defaults.setPersistentDomain(["key": "old"], forName: oldDomain)
        defaults.setPersistentDomain(["key": "new"], forName: newDomain)

        let report = migrate()

        #expect(report.named == .keptBoth && report.defaults == .keptBoth)
        #expect(read("Note Editor/Backups/x") == "new")
        #expect(read("Ink Notebook Editor/Backups/x") == "old")
        #expect(defaults.persistentDomain(forName: newDomain)?["key"] as? String == "new")
    }

    /// A trash of the test's own, so no test puts anything in the user's Trash.
    func trash(into folder: URL) -> LegacyNames.Trash {
        { item in
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try FileManager.default.moveItem(at: item, to: folder.appending(path: item.lastPathComponent))
        }
    }

    @Test func movesTheOldCachesFolderToTheTrashOnce() throws {
        defer { cleanUp() }
        try write("index", at: "Caches/com.martonpaulo.inktools.notebookeditor/Index/a.json")
        try write("new index", at: "Caches/com.martonpaulo.inktools.noteeditor/Index/a.json")
        try write("other", at: "Caches/com.example.other/x")
        let caches = support.appending(path: "Caches")
        let bin = trash(into: support.appending(path: "Trash"))

        let report = migrate(caches: caches, trash: bin)

        #expect(report.caches == .trashed)
        #expect(!FileManager.default.fileExists(atPath: caches.appending(path: LegacyNames.identifier).path))
        #expect(read("Trash/com.martonpaulo.inktools.notebookeditor/Index/a.json") == "index")
        #expect(read("Caches/com.martonpaulo.inktools.noteeditor/Index/a.json") == "new index")
        #expect(read("Caches/com.example.other/x") == "other")
        #expect(migrate(caches: caches, trash: bin).caches == .nothingToMove)
    }

    @Test func aCachesFolderTheTrashRefusesStaysAndSaysWhy() throws {
        defer { cleanUp() }
        try write("index", at: "Caches/com.martonpaulo.inktools.notebookeditor/Index/a.json")
        struct Refused: Error {}

        let report = migrate(caches: support.appending(path: "Caches")) { _ in throw Refused() }

        guard case .failed(let reason) = report.caches else {
            Issue.record("a refused trash is a failure, got \(report.caches)")
            return
        }
        #expect(reason.hasPrefix(LegacyNames.identifier))
        #expect(read("Caches/com.martonpaulo.inktools.notebookeditor/Index/a.json") == "index")
    }
}
