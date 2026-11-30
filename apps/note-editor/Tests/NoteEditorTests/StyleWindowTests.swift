import AppKit
import Foundation
import SwiftUI
import Testing

@testable import NoteEditor

/// View › Show Style in the smallest window (#653). On macOS 27.0.1 a window held narrower than its
/// page list, pages and inspector need traps in AppKit's layout: one Update Constraints pass after
/// another, until AppKit raises and the process stops with signal 5; macOS 27.2 squeezes the
/// columns instead. The window widens to `NotebookWindow.minimumWithStyle`, which the renders draw
/// on CI's macOS 27.0. The windows are the test's own and never ordered in.
@MainActor
@Suite(.serialized) struct StyleWindowTests {
    /// Show Style widens the smallest window to the Style minimum, and Hide Style puts the inspector
    /// away with the window still drawing: the path a person takes, which runs on CI's macOS 27.0.
    @Test func showStyleWidensTheSmallestWindowAndHideStyleKeepsItWorking() async throws {
        let document = NoteDocument(data: try Fixtures.data("content.note"))
        let viewer = PageViewer()
        let window = KeyedOffscreenWindow(size: NotebookWindow.minimum, dark: false)
        defer { window.close() }
        window.show(NotebookWindow(document: document, viewer: viewer))
        #expect(try await window.until { window.toolbar?.items.isEmpty == false })
        viewer.styleShown = true
        #expect(try await window.until { window.frame.width >= NotebookWindow.minimumWithStyle.width })
        viewer.styleShown = false
        #expect(try await window.until(minimumTurns: 20) { window.toolbar?.items.isEmpty == false })
        #expect(window.frame.width >= NotebookWindow.minimum.width)
    }
}
