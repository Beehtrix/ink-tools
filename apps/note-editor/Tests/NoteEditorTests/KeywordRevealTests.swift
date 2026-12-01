import AppKit
import Foundation
import NoteEditorKit
import NoteFormat
import SwiftUI
import Testing

@testable import NoteEditor

/// A lassoed keyword chosen in the Keywords sidebar shows its box on a zoomed page, not only its page
/// (#346). The window is never ordered in.
@MainActor
@Suite struct KeywordRevealTests {
    /// A box near the bottom right of a page, in page pixels.
    static let corner = CGRect(x: 1200, y: 1700, width: 120, height: 80)

    func zoomedNote() async throws -> (KeyedOffscreenWindow, PageViewer) {
        let viewer = PageViewer(zoom: .fitWidth)
        let window = KeyedOffscreenWindow(size: CGSize(width: 640, height: 420), dark: false)
        let pages = PageImages(note: try Fixtures.note("content.note"))
        window.show(NotebookView(pages: pages, columns: .detailOnly, viewer: viewer))
        #expect(
            try await window.until(within: .seconds(120)) {
                viewer.viewport.width > 0 && viewer.page.width > 0 && viewer.content.height > 0
            })
        viewer.show(.magnification(2))
        #expect(
            try await window.until { viewer.content.width > viewer.visible.width + 1 }, "the zoom made no page wider")
        return (window, viewer)
    }

    @Test func aBoxOnThePageInViewScrollsIntoView() async throws {
        let (window, viewer) = try await zoomedNote()
        defer { window.close() }
        let before = viewer.offset
        viewer.reveal(Self.corner, on: 0, from: 0)
        #expect(!viewer.revealTurnsPage)
        #expect(
            try await window.until { viewer.offset.x > before.x + 1 && viewer.offset.y > before.y + 1 },
            "stayed at \(viewer.offset) from \(before): \(window.lastWait)")
    }

    @Test func aBoxOnAnotherPageBringsThatPageAndTheBox() async throws {
        let (window, viewer) = try await zoomedNote()
        defer { window.close() }
        viewer.reveal(Self.corner, on: 2, from: 0)
        #expect(viewer.revealTurnsPage)
        // The page scroll leaves the turn to the reveal, once.
        #expect(!viewer.revealTakesTurn(to: 1))
        #expect(viewer.revealTakesTurn(to: 2) && !viewer.revealTakesTurn(to: 2))
        // A page scroll alone never moves sideways: the box's own move does.
        #expect(
            try await window.until { viewer.pagesInView.contains(2) && viewer.offset.x > 1 },
            "pages \(viewer.pagesInView), offset \(viewer.offset): \(window.lastWait)")
    }

    @Test func theGridShowsWholePagesAndRevealsNothing() {
        let viewer = PageViewer(layout: .grid)
        viewer.reveal(Self.corner, on: 1, from: 0)
        #expect(viewer.reveal == nil && !viewer.revealTurnsPage)
    }

    @Test func aChosenKeywordKeepsItsLassoedBox() {
        let lassoed = Keyword(page: 1, text: "plan", box: PageRect(x: 10, y: 20, width: 30, height: 40))
        let typed = Keyword(page: 1, text: "todo", box: nil)
        let places = KeywordPlace.places(of: [lassoed, typed].map { ShownKeyword(keyword: $0, onItsWay: false) })
        #expect(places.map(\.box) == [PageRect(x: 10, y: 20, width: 30, height: 40), nil])
        let points = KeywordReveal.points(CGRect(x: 100, y: 200, width: 10, height: 20), scale: 0.5)
        #expect(points == CGRect(x: 50, y: 100, width: 5, height: 10))
    }
}
