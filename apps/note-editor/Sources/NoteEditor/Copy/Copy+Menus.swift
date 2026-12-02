import Foundation
import NoteEditorKit

/// The menus' words, Help › Keyboard Shortcuts and Undo and Redo.
nonisolated extension Copy {
    // MARK: Menus

    static let openFromTablet = String(localized: "Open from Tablet…")
    static let openFromTabletTitle = String(localized: "Open from Tablet")
    static let goMenu = String(localized: "Go")
    static let previousPage = String(localized: "Previous Page")
    static let nextPage = String(localized: "Next Page")
    static let firstPage = String(localized: "First Page")
    static let lastPage = String(localized: "Last Page")
    static let continuousScroll = String(localized: "Continuous Scroll")
    static let contactSheet = String(localized: "Contact Sheet")
    static let viewLayout = String(localized: "Show Pages As")
    static let actualSize = String(localized: "Actual Size")
    static let zoomIn = String(localized: "Zoom In")
    static let zoomOut = String(localized: "Zoom Out")
    static let zoomToFit = String(localized: "Zoom to Fit")
    static let zoomToWidth = String(localized: "Zoom to Width")
    static let zoom = String(localized: "Zoom")
    static let selectionTool = String(localized: "Selection Tool")
    static let rectangularSelection = String(localized: "Rectangular Selection")
    static let lassoSelection = String(localized: "Lasso Selection")
    static let copyReport = String(localized: "Copy Report")
    static let copyReportHelp = String(localized: "Copies what went wrong, to paste into a bug report")
    static let reportCopied = String(localized: "Report copied")
    static let elementBlockUnreadable = String(localized: "its element block cannot be read")

    // MARK: Help › Keyboard Shortcuts (#521)

    static let keyboardShortcuts = String(localized: "Keyboard Shortcuts")
    static let nudgeSelection = String(localized: "Move Selection")
    static let nudgeSelectionFar = String(localized: "Move Selection Ten Steps")
    static let openPageFromSheet = String(localized: "Open Page from Contact Sheet")
    static let clearSelection = String(localized: "Clear Selection")
    static let deleteSelection = String(localized: "Delete Selection")
    static let arrowsMove = String(localized: "With a selection, the arrows move it; else they turn pages.")
    static let cannotBeDrawn = String(localized: "cannot be drawn")
    static let tryAgain = String(localized: "Try Again")
    static let refresh = String(localized: "Refresh")
    static let enclosingFolder = String(localized: "Enclosing Folder")
    static let open = String(localized: "Open")
    static let cancel = String(localized: "Cancel")
    static let ok = String(localized: "OK")
    static let cancelled = String(localized: "The copy was cancelled.")
    static let folderKind = String(localized: "Folder")
    static let tabletHint = String(localized: "The app opens a copy; the note on the tablet stays as it is.")

    // MARK: Undo and Redo (#328)

    static let undoBare = String(localized: "Undo")
    static let redoBare = String(localized: "Redo")

    /// The Edit menu's Undo item for the newest edit, or the bare item with nothing to undo.
    static func undo(_ edit: NoteEdit?) -> String {
        guard let edit else { return undoBare }
        return String(localized: "Undo \(name(of: edit))")
    }

    static func redo(_ edit: NoteEdit?) -> String {
        guard let edit else { return redoBare }
        return String(localized: "Redo \(name(of: edit))")
    }
}
