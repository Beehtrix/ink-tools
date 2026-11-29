// A template change on route B (#337): the page of the note that stores the template's background,
// and the Mac's bytes that point the chosen pages at it (`NoteWriter.changeStyle`).
import Foundation
import NoteEditorKit
import NoteFormat

extension NoteEditor {
    /// The page of `note` that stores `template`'s background, besides `pages`, the last one first:
    /// the page a template change points `pages` at; nil when the note stores none.
    nonisolated static func templateSource(in note: NoteFile, pages: [Int], template: String) -> Int? {
        let choice = PageTemplateChoice.of(value: template)
        return note.pages.indices.last { place in
            !pages.contains(place) && note.pages[place].style.map(choice.matches(style:)) == true
        }
    }

    /// The note with `pages` on `template`. With `scratchAdded`, the template's page is the scratch
    /// page the write path added last, which leaves the note; a last page on another template is
    /// refused, so no page takes a background the owner did not pick.
    nonisolated static func templateBytes(_ note: NoteFile, pages: [Int], template: String, scratchAdded: Bool)
        throws -> Data
    {
        let found = templateSource(in: note, pages: pages, template: template)
        guard let source = found, !scratchAdded || source == note.pages.count - 1 else {
            throw NoteFormatError.badPage(scratchAdded ? note.pages.count - 1 : pages.min() ?? 0)
        }
        return Data(try NoteWriter.changeStyle(note, pages: pages, like: source, droppingSource: scratchAdded))
    }
}
