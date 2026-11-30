import Foundation
import Testing

@testable import NoteFormat

/// Every page of public sample notes of `philips/supernote-typescript` (Apache-2.0, the app's
/// NOTICE.md): A5X, A6X and Manta, format versions 11 to 16 and firmware 3.15 and 3.26, with ruler
/// lines, shapes, stars, erasers, Headings and a sticker. Each page's elements must read, so a record
/// the reader does not know fails here before it turns a page of a person's note unselectable
/// (#465, after #459). `Fixtures/corpus` holds 11 of the 29 samples, the smallest of each kind;
/// `NOTE_CORPUS=<folder>` reads every `.note` of another folder instead, such as all 29.
@Suite struct CorpusTests {
    static func samples() throws -> [URL] {
        let folder: URL
        if let given = ProcessInfo.processInfo.environment["NOTE_CORPUS"], !given.isEmpty {
            folder = URL(filePath: given, directoryHint: .isDirectory)
        } else {
            folder = try #require(Bundle.module.url(forResource: "Fixtures/corpus", withExtension: nil))
        }
        return try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "note" }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    @Test func everyPageOfEveryPublicSampleReadsItsElements() throws {
        let samples = try Self.samples()
        #expect(!samples.isEmpty)
        for sample in samples {
            let name = sample.lastPathComponent
            let file = try NoteFile(data: try Data(contentsOf: sample))
            for page in file.pages.indices {
                #expect(throws: Never.self, "\(name) page \(page + 1)") { _ = try file.elements(page: page) }
            }
        }
    }

    /// The firmware 3.15 sample's second page holds a record whose data is not where the reader
    /// looks: it is stepped over and counted, and the page's other elements read (#465).
    @Test func aRecordWithoutItsDataIsSteppedOverNotThePage() throws {
        let url = try #require(
            Bundle.module.url(forResource: "Fixtures/corpus/blank-a6x-3.15.27-two-pages", withExtension: "note"))
        let file = try NoteFile(data: try Data(contentsOf: url))
        let page = try file.readElements(page: 1)
        #expect(!page.skipped.isEmpty)
        #expect(!page.elements.isEmpty)
    }
}
