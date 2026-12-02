import NoteEditorKit
import SwiftUI

/// The keys of a notebook window's pages that no menu item holds, read by the window's handlers
/// and listed in Help › Keyboard Shortcuts (#521).
enum PageKeys {
    /// The keys that turn pages: the arrows, Page Up and Page Down, Home and End.
    static let moves: [KeyEquivalent: PageMove] = [
        .leftArrow: .previous, .upArrow: .previous, .pageUp: .previous,
        .rightArrow: .next, .downArrow: .next, .pageDown: .next,
        .home: .first, .end: .last,
    ]

    /// Each arrow's direction, for a nudge of the selection; Shift moves ten steps.
    static let nudges: [KeyEquivalent: (dx: Int, dy: Int)] = [
        .leftArrow: (-1, 0), .rightArrow: (1, 0), .upArrow: (0, -1), .downArrow: (0, 1),
    ]

    /// Opens the chosen page of the contact sheet.
    static let openPage = KeyEquivalent.return

    /// Clears the selection, or puts a waiting picture, shape or text box away.
    static let clear = KeyEquivalent.escape

    /// Deletes the selection; the window reads it through `onDeleteCommand`, Edit › Delete's key.
    static let delete = KeyEquivalent.delete
}

/// The groups of Help › Keyboard Shortcuts: the menus in the menu bar's order, the keys of a
/// notebook window's pages that no menu holds, then the Open from Tablet window's own (#521).
enum ShortcutGroup: CaseIterable {
    case file, edit, view, insert, go, tools, pages, openFromTablet

    var title: String {
        switch self {
        case .file: Copy.fileMenu
        case .edit: Copy.editMenu
        case .view: Copy.viewMenu
        case .insert: Copy.insertMenu
        case .go: Copy.goMenu
        case .tools: Copy.toolsMenu
        case .pages: Copy.pages
        case .openFromTablet: Copy.openFromTabletTitle
        }
    }
}

/// One line of the list: what it does and the keys that do it, any one of them.
struct ShortcutEntry: Identifiable, Equatable {
    let title: String
    let keys: [ShortcutKeys]

    var id: String { title }
}

/// A key with its modifiers, as a menu shows it: «⌥⌘2», «⇞».
struct ShortcutKeys: Equatable {
    let key: KeyEquivalent
    let modifiers: EventModifiers

    init(_ key: KeyEquivalent, modifiers: EventModifiers = []) {
        self.key = key
        self.modifiers = modifiers
    }

    init(_ shortcut: KeyboardShortcut) {
        self.init(shortcut.key, modifiers: shortcut.modifiers)
    }

    /// The menus' glyphs, in their order: Control, Option, Shift, Command, then the key.
    private static let modifierGlyphs: [(EventModifiers, String)] = [
        (.control, "⌃"), (.option, "⌥"), (.shift, "⇧"), (.command, "⌘"),
    ]

    private static let keyGlyphs: [KeyEquivalent: String] = [
        .upArrow: "↑", .downArrow: "↓", .leftArrow: "←", .rightArrow: "→",
        .pageUp: "⇞", .pageDown: "⇟", .home: "↖", .end: "↘",
        .return: "↩", .escape: "⎋", .delete: "⌫",
    ]

    var text: String {
        Self.modifierGlyphs.filter { modifiers.contains($0.0) }.map(\.1).joined()
            + (Self.keyGlyphs[key] ?? String(key.character).uppercased())
    }
}

/// Every shortcut of the app, read from the tables the menus and the windows' handlers read:
/// `MenuKey` for the menu items, `PageKeys` for the pages' own keys and `OpenFromTabletView`'s keys
/// for its buttons, never a second list (#521). A key of a mode, such as the text box's or a crop
/// handle's, is named in that mode's own bar.
enum ShortcutList {
    static var groups: [(group: ShortcutGroup, entries: [ShortcutEntry])] {
        ShortcutGroup.allCases.map { group in
            switch group {
            case .pages: (group, pageEntries)
            case .openFromTablet:
                (
                    group,
                    [
                        ShortcutEntry(title: Copy.enclosingFolder, keys: [ShortcutKeys(OpenFromTabletView.upKey)]),
                        ShortcutEntry(title: Copy.refresh, keys: [ShortcutKeys(OpenFromTabletView.refreshKey)]),
                    ]
                )
            default: (group, MenuKey.allCases.filter { $0.menu == group }.map(menuEntry))
            }
        }
    }

    /// A menu item's line; a Go item also shows the page keys that make the same move.
    private static func menuEntry(_ key: MenuKey) -> ShortcutEntry {
        let move = PageMove.allCases.first { goItem($0) == key }
        let pageKeys = move.map { move in pageKeys(for: move).filter { $0 != ShortcutKeys(key.shortcut) } } ?? []
        return ShortcutEntry(title: key.title, keys: [ShortcutKeys(key.shortcut)] + pageKeys)
    }

    private static func pageKeys(for move: PageMove) -> [ShortcutKeys] {
        PageKeys.moves.filter { $0.value == move }.keys.sorted(by: Self.order).map { ShortcutKeys($0) }
    }

    /// The keys of a notebook window's pages that no Go item shows: the selection's and the
    /// contact sheet's.
    static var pageEntries: [ShortcutEntry] {
        let nudges = PageKeys.nudges.keys.sorted(by: Self.order).map { ShortcutKeys($0) }
        return [
            ShortcutEntry(title: Copy.nudgeSelection, keys: nudges),
            ShortcutEntry(title: Copy.nudgeSelectionFar, keys: nudges.map { ShortcutKeys($0.key, modifiers: .shift) }),
            ShortcutEntry(title: Copy.openPageFromSheet, keys: [ShortcutKeys(PageKeys.openPage)]),
            ShortcutEntry(title: Copy.clearSelection, keys: [ShortcutKeys(PageKeys.clear)]),
            ShortcutEntry(title: Copy.deleteSelection, keys: [ShortcutKeys(PageKeys.delete)]),
        ]
    }

    /// The Go menu's item for the same move, whose name the page key takes.
    private static func goItem(_ move: PageMove) -> MenuKey {
        switch move {
        case .previous: .previousPage
        case .next: .nextPage
        case .first: .firstPage
        case .last: .lastPage
        }
    }

    /// Arrows first, left, up, right, down, then Page Up and Page Down, Home and End.
    private static let keyOrder: [KeyEquivalent] = [
        .leftArrow, .upArrow, .rightArrow, .downArrow, .pageUp, .pageDown, .home, .end,
    ]

    private static func order(_ one: KeyEquivalent, _ other: KeyEquivalent) -> Bool {
        (keyOrder.firstIndex(of: one) ?? keyOrder.count) < (keyOrder.firstIndex(of: other) ?? keyOrder.count)
    }
}

/// Help › Keyboard Shortcuts: every shortcut in one window, grouped as the menus are (#521), in a
/// grouped form as System Settings › Keyboard lists its shortcuts.
struct KeyboardShortcutsView: View {
    static let windowID = "keyboard-shortcuts"
    /// The first size shows the File and Edit groups; the smallest still shows a group's lines.
    static let defaultSize = CGSize(width: 440, height: 560)
    static let minimumSize = CGSize(width: 360, height: 280)

    var body: some View {
        Form {
            ForEach(ShortcutList.groups, id: \.group) { group, entries in
                Section {
                    ForEach(entries) { entry in
                        LabeledContent(entry.title) {
                            // The keys are this window's content, so they take the primary colour,
                            // which the secondary one under them fails in light (3.9:1).
                            Text(entry.keys.map(\.text).joined(separator: "  "))
                                .monospacedDigit()
                                .foregroundStyle(.primary)
                        }
                        .accessibilityElement(children: .combine)
                    }
                } header: {
                    Text(group.title)
                } footer: {
                    // The arrows do two things: the footer says which, where they are listed.
                    if group == .pages { Text(Copy.arrowsMove) }
                }
            }
        }
        .formStyle(.grouped)
        .frame(minWidth: Self.minimumSize.width, minHeight: Self.minimumSize.height)
    }
}

/// Help › Keyboard Shortcuts, before Report an Issue.
struct KeyboardShortcutsCommand: View {
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button(Copy.keyboardShortcuts) { openWindow(id: KeyboardShortcutsView.windowID) }
    }
}
