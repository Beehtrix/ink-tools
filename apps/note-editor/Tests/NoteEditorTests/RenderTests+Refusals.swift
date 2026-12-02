import Foundation
import NoteEditorKit
import SwiftUI
import Testing

@testable import NoteEditor

// The refusal bar's renders, beside RenderTests.swift to keep that file under SwiftLint's length;
// `make renders` reads the groups of every RenderTests*.swift file.
extension RenderTests {
    /// A refused edit's bar (#313, #317, #470, #475, #512). A refused edit is taken back, so each
    /// state draws an editor with nothing on its way: never «Edits on their way to the tablet: 1»
    /// beside the bar (#470). Nothing reaches a tablet: the watch never starts.
    @Test func refusalStates() async throws {
        let (live, refused, _) = try await tabletNote("Garden")
        #expect(refused.sending == 0)
        let unmoved = await Self.drawn(refused.shown, page: 2)
        refused.refusal = WriteFailure.openOnTablet.message
        try await render("edit-refused", Self.sizes) {
            NotebookView(pages: unmoved, page: 2, live: live, editor: refused)
        }
        // An edit the tablet's newer note could not take goes to a conflict note beside it (#317).
        // Its bar opens that note (#475); any other refusal's bar holds Dismiss only.
        let conflict = "Note/Garden conflict 2026-11-27 08.30.00.note"
        refused.refuse(WriteFailure.conflict(conflict).message, conflict: conflict)
        try await render("edit-conflict", Self.sizes) {
            NotebookView(pages: unmoved, page: 2, live: live, editor: refused)
        }
        refused.refuse(WriteFailure.restoreConflict(conflict).message, conflict: conflict)
        try await render("edit-conflict-restore", Self.sizes) {
            NotebookView(pages: unmoved, page: 2, live: live, editor: refused)
        }
        // A send stopped because the tablet changed a page the edit does not touch names both (#512).
        refused.refuse(WriteFailure.untouchedPagesChanged([12], edit: .insertPage(template: "style_white")).message)
        try await render("edit-stopped", Self.sizes) {
            NotebookView(pages: unmoved, page: 2, live: live, editor: refused)
        }
        // A refusal after the tablet wrote part of the request names what it kept (#470).
        let partly = InkctlFailure.failed(
            "tablet-refused: operation 4 (insertElements): insert: code 802; operations 1 to 3 were written")
        refused.refuse(WriteFailure.partlyWritten(partly, edit: .insertElements([]), readBack: true).message)
        try await render("edit-partly-written", Self.sizes) {
            NotebookView(pages: unmoved, page: 2, live: live, editor: refused)
        }
        // The copy could not be read again after a refusal, so the page may not be the tablet's.
        refused.refuse(WriteFailure.copyUnreadable)
        try await render("edit-copy-unreadable", Self.sizes) {
            NotebookView(pages: unmoved, page: 2, live: live, editor: refused)
        }
    }
}
