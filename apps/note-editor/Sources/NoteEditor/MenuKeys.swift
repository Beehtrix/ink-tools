import SwiftUI

/// The key of every item in the app's own menus, in one table, so that no two items share a key and
/// its modifiers (#658). Each command reads its key here; `MenuKeyTests` fails on a shared one and on
/// a key set anywhere else.
enum MenuKey: CaseIterable {
    case openFromTablet
    case undo, redo, find, findNext, findPrevious
    case addToClipboard, copyAsText, copyNoteAsText, movePageUp, movePageDown
    case pages, headings, keywords
    case continuousScroll, contactSheet
    case actualSize, zoomIn, zoomOut, zoomToFit, zoomToWidth
    case showStyle
    case insertPicture, insertTextBox
    case previousPage, nextPage, firstPage, lastPage
    case rotateLeft, rotateRight, cropImage

    var shortcut: KeyboardShortcut {
        switch self {
        case .openFromTablet: KeyboardShortcut("o", modifiers: [.command, .shift])
        case .undo: KeyboardShortcut("z")
        case .redo: KeyboardShortcut("z", modifiers: [.command, .shift])
        case .find: KeyboardShortcut("f")
        case .findNext: KeyboardShortcut("g")
        case .findPrevious: KeyboardShortcut("g", modifiers: [.command, .shift])
        case .addToClipboard: KeyboardShortcut("c", modifiers: [.command, .shift])
        case .copyAsText: KeyboardShortcut("c", modifiers: [.command, .option])
        case .copyNoteAsText: KeyboardShortcut("c", modifiers: [.command, .option, .shift])
        // Control-Command-Up and Down (owner, D92 A); Option-Command-Arrow is Go's (#330).
        case .movePageUp: KeyboardShortcut(.upArrow, modifiers: [.control, .command])
        case .movePageDown: KeyboardShortcut(.downArrow, modifiers: [.control, .command])
        // Preview's keys for Thumbnails and Table of Contents (#331, #346).
        case .pages: KeyboardShortcut("2", modifiers: [.option, .command])
        case .headings: KeyboardShortcut("3", modifiers: [.option, .command])
        case .keywords: KeyboardShortcut("4", modifiers: [.option, .command])
        case .continuousScroll: KeyboardShortcut("1")
        case .contactSheet: KeyboardShortcut("2")
        // Preview's zoom keys (#319).
        case .actualSize: KeyboardShortcut("0")
        case .zoomIn: KeyboardShortcut("+")
        case .zoomOut: KeyboardShortcut("-")
        case .zoomToFit: KeyboardShortcut("9")
        case .zoomToWidth: KeyboardShortcut("9", modifiers: [.option, .command])
        // Pages' and Keynote's key for their inspector (#658); Option-Command-4 is View › Keywords.
        case .showStyle: KeyboardShortcut("i", modifiers: [.option, .command])
        case .insertPicture: KeyboardShortcut("i", modifiers: [.command, .shift])
        // Preview's key for its Text annotation (#658); Option-Command-T is View › Show Toolbar.
        case .insertTextBox: KeyboardShortcut("t", modifiers: [.control, .command])
        case .previousPage: KeyboardShortcut(.upArrow, modifiers: [.option, .command])
        case .nextPage: KeyboardShortcut(.downArrow, modifiers: [.option, .command])
        case .firstPage: KeyboardShortcut(.home, modifiers: [])
        case .lastPage: KeyboardShortcut(.end, modifiers: [])
        // Preview's keys for its rotations and Crop (#326, #355).
        case .rotateLeft: KeyboardShortcut("l")
        case .rotateRight: KeyboardShortcut("r")
        case .cropImage: KeyboardShortcut("k")
        }
    }

    /// The keys of the system's own items the app's menus keep or a document window may add:
    /// Settings, Hide, Hide Others and Quit; Open, Close, Duplicate, Page Setup and Print; Cut, Copy,
    /// Paste and Select All; Show Toolbar (`ToolbarCommands`), Show Sidebar and Enter Full Screen;
    /// Minimize. No item of the table may take one of them.
    static let system: [KeyboardShortcut] = [
        KeyboardShortcut(","), KeyboardShortcut("h"), KeyboardShortcut("h", modifiers: [.option, .command]),
        KeyboardShortcut("q"), KeyboardShortcut("o"), KeyboardShortcut("w"),
        KeyboardShortcut("s", modifiers: [.command, .shift]), KeyboardShortcut("p", modifiers: [.command, .shift]),
        KeyboardShortcut("p"), KeyboardShortcut("x"),
        KeyboardShortcut("c"), KeyboardShortcut("v"), KeyboardShortcut("a"),
        KeyboardShortcut("t", modifiers: [.option, .command]), KeyboardShortcut("s", modifiers: [.control, .command]),
        KeyboardShortcut("f", modifiers: [.control, .command]), KeyboardShortcut("m"),
    ]
}

extension View {
    /// The item's key from `MenuKey`, the one place the app's menu keys are set (#658).
    func keyboardShortcut(_ key: MenuKey) -> some View {
        keyboardShortcut(key.shortcut)
    }
}
