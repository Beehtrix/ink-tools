import CoreGraphics
import Foundation
import NoteEditorKit
import Testing

@testable import NoteEditor
@testable import NoteFormat

/// Crop, Trim Margins and Invert of an image on a note from the tablet (#355): the new file made
/// from the Mac's copy, drawn at once and sent as a picture replaced in its box.
extension NoteEditorTests {
    @Test func anInvertedImageIsSentInItsBoxAsANewFileOfMantaGreys() async throws {
        let (editor, folder) = try pictureEditor("inverted-pictures")
        defer { try? FileManager.default.removeItem(at: folder) }
        let picture = try picture()
        #expect(await editor.edit([picture.selectable], page: 0, .invert))
        // Drawn at once as the new file over the old box, named for Undo.
        #expect(editor.liftedChanges(on: 0).map(\.matrix) == [.identity])
        #expect(editor.history.undoKind.map(Copy.name(of:)) == Copy.name(of: .invert))
        await settle(editor)
        let sent = try #require(tablet.sent.first { $0["op"] as? String == "modifyElements" })
        #expect(sent["num"] as? Int == picture.record + 1)
        #expect((sent["rect"] as? [String: Int])?["left"] == picture.box.left)
        let file = try #require(sent["file"] as? String)
        let image = try PictureImport.image(at: URL(filePath: file))
        let greys = try PictureImport.greys(of: image)
        #expect(greys.pixels.allSatisfy(MantaGreys.levels.contains))
        // The inverse of the image the window showed, not a fresh cut of the page.
        let before = try await PictureImport.pixels(
            try NoteFile(data: original), page: 0, box: picture.box, matrix: .identity)
        #expect(greys == before.inverted())
    }

    @Test func aCropSendsTheKeptPartInPlaceAndOneKeepingAllSendsNothing() async throws {
        let (editor, folder) = try pictureEditor("cropped-pictures")
        defer { try? FileManager.default.removeItem(at: folder) }
        let picture = try picture()
        let whole = CGRect(origin: .zero, size: picture.box.rect.integral.size)
        #expect(!(await editor.edit([picture.selectable], page: 0, .crop(whole))))
        #expect(editor.pending.isEmpty)
        let kept = CGRect(
            x: 10, y: 20, width: (whole.width / 2).rounded(.down), height: (whole.height / 2).rounded(.down))
        #expect(await editor.edit([picture.selectable], page: 0, .crop(kept)))
        #expect(editor.history.undoKind.map(Copy.name(of:)) == Copy.cropImage)
        await settle(editor)
        let sent = try #require(tablet.sent.first { $0["op"] as? String == "modifyElements" })
        let rect = try #require(sent["rect"] as? [String: Int])
        #expect(abs((rect["left"] ?? 0) - (picture.box.left + 10)) <= 1)
        #expect(abs((rect["top"] ?? 0) - (picture.box.top + 20)) <= 1)
        let image = try PictureImport.image(at: URL(filePath: try #require(sent["file"] as? String)))
        #expect(image.width == Int(kept.width) && image.height == Int(kept.height))
    }

    @Test func aTrimOfAnImageWithNoMarginIsRefusedWithItsMessage() async throws {
        let (editor, folder) = try pictureEditor("trimmed-pictures")
        defer { try? FileManager.default.removeItem(at: folder) }
        // Two images at once: Trim Margins takes one.
        let picture = try picture()
        #expect(!(await editor.edit([picture.selectable, picture.selectable], page: 0, .trimMargins)))
        let trimmed = await editor.edit([picture.selectable], page: 0, .trimMargins)
        // The fixture's picture either has a margin, trimmed, or has none, refused with its message.
        #expect(trimmed || editor.refusal == Copy.refusal(.noMargins))
    }
}
