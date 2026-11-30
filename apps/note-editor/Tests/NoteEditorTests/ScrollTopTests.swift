import AppKit
import Foundation
import NoteEditorKit
import SwiftUI
import Testing

@testable import NoteEditor

/// A note opens with its first page's top margin below the toolbar, in the smallest window with the
/// page list hidden as with it shown (#657). The window carries its toolbar, as the renders' does, and
/// is never ordered in.
@MainActor
@Suite struct ScrollTopTests {
    @Test(arguments: [NavigationSplitViewVisibility.detailOnly, .all])
    func theFirstPageOpensBelowTheToolbar(columns: NavigationSplitViewVisibility) async throws {
        let size = CGSize(width: 640, height: 420)
        let pages = PageImages(note: try Fixtures.note("content.note"))
        let viewer = PageViewer(zoom: .fitWidth)
        let window = OffscreenWindow(
            contentRect: NSRect(origin: .zero, size: size),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        defer { window.close() }
        let hosting = NSHostingView(
            rootView: NotebookView(pages: pages, columns: columns, viewer: viewer)
                .frame(width: size.width, height: size.height))
        hosting.sceneBridgingOptions = [.toolbars, .title]
        window.contentView = hosting
        window.setContentSize(size)
        let frame = window.contentView?.superview ?? hosting
        // timing-independent: waits on turns of the main actor until the viewport and the page
        // arrive, as ScrollFitTests does (#654), at least 8 turns and at most 50 turns or 5 s.
        let start = ContinuousClock.now
        var turns = 0
        while turns < 8 || viewer.viewport.width <= 0 || viewer.page.width <= 0,
            turns < 50 || ContinuousClock.now - start < .seconds(5)
        {
            frame.layoutSubtreeIfNeeded()
            try await Task.sleep(for: .milliseconds(20))
            turns += 1
        }
        #expect(viewer.viewport.width > 0, "the viewport never reached the viewer in \(turns) turns")
        let scroll = try #require(
            ScrollFitTests.scrollViews(in: hosting).max {
                ($0.documentView?.frame.height ?? 0) < ($1.documentView?.frame.height ?? 0)
            })
        let document = try #require(scroll.documentView)
        // The toolbar's bottom edge, the scroll's top inset under the full-size content, and the
        // page's top edge, both from the scroll's top, which is the window's.
        let toolbarBottom = scroll.contentInsets.top
        let pageTop = document.convert(NSPoint(x: 0, y: PageView.margin), to: scroll).y
        #expect(toolbarBottom > 0, "no toolbar")
        #expect(
            pageTop - toolbarBottom >= PageView.margin - 0.5,
            "page top \(pageTop), toolbar bottom \(toolbarBottom), insets \(scroll.contentInsets.top), clip \(scroll.contentView.bounds.origin.y)"
        )
    }
}
