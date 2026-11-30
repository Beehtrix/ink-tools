import Foundation
import NoteEditorKit
import SwiftUI
import Testing

@testable import NoteEditor

// The Style inspector's renders (#510), beside RenderTests.swift to keep that file under
// SwiftLint's length; `make renders` reads the groups of every RenderTests*.swift file.
extension RenderTests {
    /// A window with the inspector open is never narrower than `NotebookWindow.minimumWithStyle`
    /// (#653): the smallest render is that window, not the smallest one without the inspector.
    static let styleSizes: [(name: String, size: CGSize)] =
        [("small", NotebookWindow.minimumWithStyle)] + sizes.dropFirst()

    /// The Style inspector (#510): an empty selection, a single stroke, a mixed selection of
    /// strokes and other elements, and a width change drawn at once while on its way.
    @Test func styleStates() async throws {
        let (live, editor, drawn) = try await tabletNote("Styled", pullWaits: true, fixture: "elements-tablet.note")
        await drawn.loadPage(0)
        await drawn.loadElements(0)
        let items = drawn.selectable(0) ?? []
        let strokes = items.filter { !$0.isArea }
        // The panel alone with nothing selected, as the inspector column draws it.
        let empty = PageViewer()
        try await render("style-panel-empty", Self.settingsSizes) {
            StyleInspector(viewer: empty, pages: drawn, editor: editor)
        }
        let viewer = PageViewer()
        viewer.styleShown = true
        try await render("style-empty", Self.styleSizes) {
            NotebookView(pages: drawn, viewer: viewer, live: live, editor: editor)
        }
        let one = try #require(strokes.first)
        viewer.selection.selectAll([one.id], page: 0)
        try await render("style-single", Self.styleSizes) {
            NotebookView(pages: drawn, viewer: viewer, live: live, editor: editor)
        }
        // One stroke made wider on its way, so the strokes' widths differ: Width shows «Mixed».
        let first = editor.styledStrokes(records: [one.record], page: 0).strokes
        #expect(editor.restyle(first, page: 0, .width(1500)))
        viewer.selection.selectAll(Set(items.map(\.id)), page: 0)
        try await render("style-mixed", Self.styleSizes) {
            NotebookView(pages: drawn, viewer: viewer, live: live, editor: editor)
        }
        let styled = editor.styledStrokes(records: Set(strokes.map(\.record)), page: 0).strokes
        #expect(editor.restyle(styled, page: 0, .width(800)))
        for _ in 0..<6000 where editor.deletions(on: 0).isEmpty {
            // timing-independent: a poll on the lifted ink with a deadline; the render is checked by eye.
            try? await Task.sleep(for: .milliseconds(10))
        }
        try await render("style-sending", Self.styleSizes) {
            NotebookView(pages: drawn, viewer: viewer, live: live, editor: editor)
        }
        // The panel alone, as the window's inspector column draws it, the width on its way shown.
        try await render("style-panel", Self.settingsSizes) {
            StyleInspector(viewer: viewer, pages: drawn, editor: editor)
        }
    }
}
