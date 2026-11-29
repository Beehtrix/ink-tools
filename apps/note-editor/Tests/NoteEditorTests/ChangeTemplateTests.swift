import Foundation
import NoteEditorKit
import Testing

@testable import NoteEditor
@testable import NoteFormat

/// Edit › Change Template… (#337): the pages already on the template are left out, a change that
/// hides content waits on the confirmation, and the confirmation names the pages.
extension NoteEditorTests {
    @Test func aTemplateChangeLeavesOutThePagesAlreadyOnItAndSendsNothingWhenNoneIsLeft() throws {
        let editor = try editor()
        // Page 2 of the fixture is on the 5 mm grid (#451).
        #expect(!editor.askTemplateChange(pages: [1], template: "style_5mm_grid"))
        #expect(editor.pending.isEmpty)
        #expect(editor.askTemplateChange(pages: [1, 0], template: "style_5mm_grid"))
        #expect(editor.templateChangeAsked == nil)
        #expect(editor.pending.map(\.edit) == [.changeTemplate(pages: [0], template: "style_5mm_grid")])
    }

    @Test func aTemplateChangeThatHidesContentAsksFirstAndSendsOnlyOnceConfirmed() throws {
        let editor = try editor()
        // A template that gives a smaller page, which the Manta's list does not hold today.
        editor.templateSize = { _, size in (width: size.width / 4, height: size.height / 4) }
        let pages = Array(0..<editor.pageCount)
        let expected = editor.hiddenPages(pages, template: "style_10mm_grid")
        #expect(!expected.isEmpty)
        #expect(editor.askTemplateChange(pages: pages, template: "style_10mm_grid"))
        #expect(editor.pending.isEmpty)
        let warning = try #require(editor.templateChangeAsked)
        #expect(warning.hidden == expected && warning.pdf.isEmpty)
        #expect(editor.changeTemplate(warning))
        #expect(editor.pending.map(\.edit) == [.changeTemplate(pages: warning.pages, template: "style_10mm_grid")])
    }

    @Test func aTemplateOfThePagesOwnSizeHidesNothing() throws {
        let editor = try editor()
        #expect(editor.hiddenPages(Array(0..<editor.pageCount), template: "style_10mm_grid") == [])
    }

    @Test func theConfirmationNamesThePagesItHidesAndThoseThatLoseAPDFBackground() {
        #expect(
            Copy.changeTemplateWarning(hidden: [2], pdf: [])
                == "Some content of page 3 falls outside the new template and is hidden. Edit › Undo puts the old template back."
        )
        #expect(
            Copy.changeTemplateWarning(hidden: [0, 2], pdf: [4]).hasPrefix(
                "Some content of pages 1 and 3 falls outside the new template and is hidden. Page 5 loses its PDF background"
            ))
        #expect(Copy.changeTemplateAskTitle([1]) == "Change the template of page 2?")
        #expect(Copy.changeTemplateAskTitle([0, 1, 2]) == "Change the template of 3 pages?")
    }
}
